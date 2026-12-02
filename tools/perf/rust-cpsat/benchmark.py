#!/usr/bin/env python3
"""Replay a saved front request; compare Python/Rust against the SAME native CP-SAT.

No engine source edits, HTTP calls, GPU use, or production configuration changes.
Outputs include private model/input information: keep --output outside the repository.
"""
import argparse
from contextlib import ExitStack
from functools import wraps
import hashlib
import importlib.metadata
import json
import os
from pathlib import Path
import platform
import statistics
import struct
import subprocess
import sys
import time
from unittest.mock import patch


def read_json(path):
    return json.loads(Path(path).read_text())


def digest(path):
    return hashlib.sha256(Path(path).read_bytes()).hexdigest()


def rust_call(binary, args, library=None):
    env = os.environ.copy()
    if library:
        env["ORTOOLS_LIB_PATH"] = str(library)
    start = time.perf_counter()
    result = subprocess.run([str(binary), *map(str, args)], env=env, check=True,
                            capture_output=True, text=True)
    return {**json.loads(result.stdout), "process_seconds": time.perf_counter()-start}


def summary(samples):
    return {"median_s": statistics.median(samples), "min_s": min(samples),
            "max_s": max(samples), "samples_s": samples}


def replay(request, out):
    from berth_sim import cpsat_model, plan_run
    from berth_sim.api import service
    from berth_sim.params import P
    from ortools.sat.python import cp_model
    timings, rows, models = {}, [], []

    def timer(name, func):
        @wraps(func)
        def call(*args, **kwargs):
            start = time.perf_counter()
            try:
                return func(*args, **kwargs)
            finally:
                timings.setdefault(name, []).append(time.perf_counter()-start)
        return call

    original_segments = cpsat_model.segments

    def capture_segments(slots, etu, fee, tol=None):
        tol = P().solver.fee_tol_cents if tol is None else tol
        rows.append((list(slots), dict(etu), dict(fee), tol))
        return original_segments(slots, etu, fee, tol)

    original_raw = cpsat_model.BerthModel._solve_raw

    def capture_model(model, *args, **kwargs):
        path = out / f"model-{len(models)}.bin"
        start = time.perf_counter()
        if not model.m.export_to_file(str(path)):
            raise RuntimeError("model export failed")
        timings.setdefault("model_export", []).append(time.perf_counter()-start)
        models.append(path)
        return original_raw(model, *args, **kwargs)

    with ExitStack() as stack:
        for obj, attr, name in [(service, "load_context", "prepare_total"),
                                (service, "dataset_from_request", "request_conversion"),
                                (plan_run, "build_table", "feasibility_table"),
                                (plan_run, "build_costs", "cost_table"),
                                (cpsat_model.BerthModel, "__init__", "model_build"),
                                (cp_model.CpSolver, "solve", "native_solve_with_callbacks")]:
            stack.enter_context(patch.object(obj, attr, timer(name, getattr(obj, attr))))
        stack.enter_context(patch.object(cpsat_model, "segments", capture_segments))
        stack.enter_context(patch.object(cpsat_model.BerthModel, "_solve_raw", capture_model))
        start = time.perf_counter()
        status, response = service.solve(request)
        elapsed = time.perf_counter()-start
    if status != 200:
        raise RuntimeError(f"engine HTTP {status}: {response}")
    (out / "baseline-response.json").write_text(json.dumps(response, ensure_ascii=False))
    if not models or not rows:
        raise RuntimeError("replay produced no CP-SAT model/segments")
    return {"elapsed_s": elapsed, "phase_s": {k: sum(v) for k, v in timings.items()},
            "solve_calls": len(timings["native_solve_with_callbacks"]),
            "models": len(models), "response_path": str(out / "baseline-response.json")}, models[-1], rows


def core_compare(model_path, out, binary, library, repeats, mode):
    from google.protobuf import text_format
    from ortools.sat import cp_model_pb2, sat_parameters_pb2
    from ortools.sat.python import cp_model
    proto = cp_model_pb2.CpModelProto.FromString(model_path.read_bytes())
    model = cp_model.CpModel()
    if not model.proto.parse_text_format(str(proto)):
        raise RuntimeError("model import failed")
    if text_format.Parse(str(model.proto), cp_model_pb2.CpModelProto()) != proto:
        raise AssertionError("Python model import changed the exported model")
    # Single worker + deterministic work cap allows exact assignment comparison.
    # The 2-worker case instead mimics deployment worker count with a wall cap.
    params = sat_parameters_pb2.SatParameters(num_workers=1 if mode == "deterministic" else 2,
        random_seed=42, max_time_in_seconds=30 if mode == "deterministic" else 5,
        max_deterministic_time=15 if mode == "deterministic" else float("inf"),
        stop_after_first_solution=mode == "deterministic")
    params_path = out / f"params-{mode}.bin"
    params_path.write_bytes(params.SerializeToString())
    py_times, py_responses = [], []
    for i in range(repeats):
        solver = cp_model.CpSolver()
        if not solver.parameters.parse_text_format(str(params)):
            raise RuntimeError("solver parameter import failed")
        start = time.perf_counter()
        solver.solve(model)
        py_times.append(time.perf_counter()-start)
        response = text_format.Parse(str(solver.response_proto), cp_model_pb2.CpSolverResponse())
        py_responses.append(response)
        (out / f"python-{mode}-{i}.bin").write_bytes(response.SerializeToString())
    rs = rust_call(binary, ["solve", model_path, params_path, out / f"rust-{mode}", repeats], library)
    rs_responses = [cp_model_pb2.CpSolverResponse.FromString((out / f"rust-{mode}-{i}.bin").read_bytes())
                    for i in range(repeats)]

    def describe(response):
        values = list(response.solution)
        feasible = response.status in (cp_model_pb2.FEASIBLE, cp_model_pb2.OPTIMAL)
        if feasible:
            if len(values) != len(proto.variables):
                raise AssertionError("solution length mismatch")
            for v, value in zip(proto.variables, values):
                if not any(lo <= value <= hi for lo, hi in zip(v.domain[::2], v.domain[1::2])):
                    raise AssertionError("solution outside variable domain")
        return {"status": cp_model_pb2.CpSolverStatus.Name(response.status),
                "objective": response.objective_value if feasible else None,
                "best_bound": response.best_objective_bound, "deterministic_s": response.deterministic_time,
                "solution_sha256": hashlib.sha256(response.solution.__repr__().encode()).hexdigest() if feasible else None}

    py_desc, rs_desc = list(map(describe, py_responses)), list(map(describe, rs_responses))
    exact = [a.status in (cp_model_pb2.FEASIBLE, cp_model_pb2.OPTIMAL) and
             list(a.solution) == list(b.solution) and a.status == b.status and
             a.objective_value == b.objective_value for a, b in zip(py_responses, rs_responses)]
    if mode == "deterministic" and not all(exact):
        raise AssertionError(f"deterministic Python/Rust mismatch: {py_desc} vs {rs_desc}")
    if not any(r.status in (cp_model_pb2.FEASIBLE, cp_model_pb2.OPTIMAL) for r in py_responses + rs_responses):
        raise RuntimeError("no feasible solution; increase the core benchmark budget")
    return {"parameters": str(params), "variables": len(proto.variables), "constraints": len(proto.constraints),
            "python": summary(py_times), "rust": summary(rs["seconds"]),
            "rust_process_s": rs["process_seconds"], "paired_exact_solutions": exact,
            "python_results": py_desc, "rust_results": rs_desc,
            "rust_speedup": statistics.median(py_times)/statistics.median(rs["seconds"])}


def segment_compare(rows, out, binary):
    from berth_sim.cpsat_model import segments
    inp, dest = out / "segments-input.bin", out / "segments-output.bin"
    data = bytearray(struct.pack("<q", len(rows)))
    for slots, etu, fee, tol in rows:
        data += struct.pack("<qq", tol, len(slots))
        for s in slots:
            data += struct.pack("<qqq", s, etu[s], fee[s])
    inp.write_bytes(data)
    py_times = []
    for _ in range(7):
        start = time.perf_counter()
        expected = [segments(slots, etu, fee, tol) for slots, etu, fee, tol in rows]
        py_times.append(time.perf_counter()-start)
    rs = rust_call(binary, ["segments", inp, dest, 7])
    words = iter(struct.unpack(f"<{dest.stat().st_size//8}q", dest.read_bytes()))
    actual = [[tuple(next(words) for _ in range(6)) for _ in range(next(words))] for _ in range(next(words))]
    if actual != expected:
        raise AssertionError("Rust segmentation differs from original Python")
    if next(words, None) is not None:
        raise AssertionError("unexpected segment output")
    return {"rows": len(rows), "slot_points": sum(len(r[0]) for r in rows),
            "segments": sum(len(r) for r in expected), "all_outputs_equal": True,
            "python": summary(py_times), "rust": summary(rs["seconds"]),
            "rust_batch_process_s": rs["process_seconds"],
            "rust_speedup": statistics.median(py_times)/statistics.median(rs["seconds"])}


def main():
    ap = argparse.ArgumentParser(description=__doc__)
    ap.add_argument("--engine", type=Path, required=True)
    ap.add_argument("--snapshot", type=Path, action="append", required=True)
    ap.add_argument("--output", type=Path, required=True)
    ap.add_argument("--binary", type=Path, default=Path(__file__).resolve().parents[4] /
                    "output/rust-cpsat-benchmark/target/release/dmin-rust-cpsat-bench")
    ap.add_argument("--core-repeats", type=int, default=3)
    ap.add_argument("--baseline-seconds", type=float, default=5)
    args = ap.parse_args()
    if args.core_repeats < 1 or args.baseline_seconds <= 0:
        ap.error("repeats and seconds must be positive")
    sys.path.insert(0, str(args.engine.resolve()))
    import ortools
    library_dir = Path(ortools.__file__).parent / ".libs"
    libraries = [*library_dir.glob("libortools*.dylib"), *library_dir.glob("libortools.so*")]
    if len(libraries) != 1:
        raise RuntimeError(f"expected one shared OR-Tools library: {libraries}")
    library = libraries[0].resolve()
    args.output.mkdir(parents=True, exist_ok=True)
    report = {"environment": {"platform": platform.platform(), "cpu": platform.processor(),
        "logical_cpus": os.cpu_count(), "python": sys.version, "ortools": importlib.metadata.version("ortools"),
        "library": str(library), "library_sha256": digest(library),
        "engine_commit": subprocess.check_output(["git", "-C", str(args.engine), "rev-parse", "HEAD"], text=True).strip()},
        "scope": {"baseline": "saved candidate A request; solver budget overridden; existing callbacks retained",
            "core": "last raw model; SAME native library; NO callbacks for either wrapper; no CPU quota",
            "segments": "isolated batched kernel; not a full Rust service"}, "cases": []}
    for i, path in enumerate(args.snapshot):
        out = args.output / f"case-{i}"
        out.mkdir(exist_ok=True)
        snapshot = read_json(path)
        request = snapshot["candidates"][0]["request"] if "candidates" in snapshot else snapshot
        request.setdefault("params", {}).setdefault("solver", {}).update(
            time_limit_s=args.baseline_seconds, workers=2, max_gap_rounds=2, max_tank_gap_rounds=1)
        (out / "request.json").write_text(json.dumps(request, ensure_ascii=False))
        print(f"Replaying {path.name} ({request.get('start')})", flush=True)
        baseline, model, rows = replay(request, out)
        case = {"snapshot": str(path.resolve()), "snapshot_sha256": digest(path), "start": request.get("start"),
                "request_sha256": digest(out / "request.json"), "baseline": baseline,
                "segments": segment_compare(rows, out, args.binary.resolve()), "core": {}}
        report["cases"].append(case)
        (args.output / "report.json").write_text(json.dumps(report, ensure_ascii=False, indent=2))
        for mode in ("deterministic", "two_workers"):
            print(f"Comparing {mode}: {model.name}", flush=True)
            case["core"][mode] = core_compare(model, out, args.binary.resolve(), library, args.core_repeats, mode)
        (args.output / "report.json").write_text(json.dumps(report, ensure_ascii=False, indent=2))
        print(json.dumps(case, ensure_ascii=False, indent=2), flush=True)
    print(f"Report: {args.output / 'report.json'}", flush=True)


if __name__ == "__main__":
    main()
