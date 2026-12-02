#!/usr/bin/env python3
"""Synthetic parity checks without private project datasets."""
import argparse
from pathlib import Path
import random
import sys
import tempfile

from benchmark import core_compare, segment_compare


def main():
    ap = argparse.ArgumentParser(description=__doc__)
    ap.add_argument("--engine", type=Path, required=True)
    ap.add_argument("--binary", type=Path, default=Path(__file__).resolve().parents[4] /
                    "output/rust-cpsat-benchmark/target/release/dmin-rust-cpsat-bench")
    args = ap.parse_args()
    sys.path.insert(0, str(args.engine.resolve()))
    import ortools
    from ortools.sat.python import cp_model
    libraries = [*(Path(ortools.__file__).parent / ".libs").glob("libortools*.dylib"),
                 *(Path(ortools.__file__).parent / ".libs").glob("libortools.so*")]
    if len(libraries) != 1:
        raise RuntimeError("expected one shared OR-Tools library")
    rng = random.Random(42)
    rows = [([], {}, {}, 0)]
    # Includes gaps, constant ETU, jumps, non-linear fees and exact-tolerance ties.
    for _ in range(1000):
        slots, etu, fee = [], {}, {}
        s = e = f = slope = 0
        for _ in range(rng.randint(1, 100)):
            s += rng.choice([1, 1, 1, 2])
            e += rng.choice([0, 1, 1, 10])
            slope += rng.choice([-2, -1, 0, 1, 2])
            f += slope
            slots.append(s)
            etu[s], fee[s] = e, f
        rows.append((slots, etu, fee, rng.choice([0, 1, 3, 10])))
    with tempfile.TemporaryDirectory() as temp:
        out = Path(temp)
        result = segment_compare(rows, out, args.binary.resolve())
        assert result["all_outputs_equal"]
        model = cp_model.CpModel()
        x, y = model.new_int_var(0, 9, "x"), model.new_int_var(0, 9, "y")
        model.add(x+y >= 7)
        model.minimize(3*x+4*y)
        model_path = out / "toy.bin"
        assert model.export_to_file(str(model_path))
        result = core_compare(model_path, out, args.binary.resolve(), libraries[0], 2, "deterministic")
        assert all(r["status"] == "OPTIMAL" and r["objective"] == 21
                   for r in result["python_results"] + result["rust_results"])
    print("PASS: 1001 segmentation rows match; C ABI model matches Python's proven optimum (21).")


if __name__ == "__main__":
    main()
