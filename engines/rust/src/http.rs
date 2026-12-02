//! Optional local API. One native Rust child per job permits immediate cancellation.
use crate::{
    input::{params, Request},
    service::{engine_info, problem, Options},
    Result,
};
use serde_json::{json, Value};
use sha2::{Digest, Sha256};
use std::{
    collections::BTreeMap,
    io::{Read, Write},
    process::{Child, Command, Stdio},
    sync::{
        mpsc::{self, SyncSender},
        Arc, Mutex,
    },
    thread,
    time::{Duration, Instant},
};
use tiny_http::{Header, Request as HttpRequest, Response, Server, StatusCode};

struct Job {
    value: Value,
    created: Instant,
    child: Option<Arc<Mutex<Child>>>,
}
#[derive(Default)]
struct State {
    jobs: BTreeMap<String, Job>,
    idem: BTreeMap<String, (String, String)>,
    counter: u64,
}
type Shared = Arc<Mutex<State>>;
type Queue = SyncSender<(String, String)>;
fn now() -> String {
    chrono::Utc::now().to_rfc3339_opts(chrono::SecondsFormat::Millis, true)
}
fn send(r: HttpRequest, status: u16, value: Value) {
    let response = Response::from_string(value.to_string())
        .with_status_code(StatusCode(status))
        .with_header(
            Header::from_bytes("Content-Type", "application/json; charset=utf-8").unwrap(),
        );
    let _ = r.respond(response);
}
fn error(r: HttpRequest, status: u16, code: &str, text: &str) {
    send(r, status, problem(status as i64, code, text.into()))
}
fn body(r: &mut HttpRequest) -> Result<String> {
    let mut bytes = Vec::new();
    r.as_reader()
        .take(32 * 1024 * 1024 + 1)
        .read_to_end(&mut bytes)
        .map_err(|e| e.to_string())?;
    if bytes.len() > 32 * 1024 * 1024 {
        return Err("request exceeds 32 MiB".into());
    }
    String::from_utf8(bytes).map_err(|e| e.to_string())
}
fn submit(
    state: &Shared,
    queue: &Queue,
    text: String,
    key: Option<String>,
) -> std::result::Result<Value, (u16, Value)> {
    let value: Value = serde_json::from_str(&text)
        .map_err(|e| (400, problem(400, "ERR_VALIDATION", e.to_string())))?;
    let errors = crate::input::schema_errors(&value);
    if !errors.is_empty() {
        let mut p = problem(400, "ERR_VALIDATION", "요청 형식이 잘못되었습니다".into());
        p["errors"] = json!(errors);
        return Err((400, p));
    }
    let req: Request = serde_json::from_value(value)
        .map_err(|e| (400, problem(400, "ERR_VALIDATION", e.to_string())))?;
    req.validate()
        .and_then(|_| params(&req.params).map(|_| ()))
        .map_err(|e| (400, problem(400, "ERR_VALIDATION", e)))?;
    let hash = format!("{:x}", Sha256::digest(text.as_bytes()));
    let mut s = state.lock().unwrap();
    let expired = s
        .jobs
        .iter()
        .filter(|(_, j)| {
            j.created.elapsed() > Duration::from_secs(3600)
                && j.value["status"] != "RUNNING"
                && j.value["status"] != "QUEUED"
        })
        .map(|(k, _)| k.clone())
        .collect::<Vec<_>>();
    for id in expired {
        s.jobs.remove(&id);
        s.idem.retain(|_, (_, i)| *i != id);
    }
    if let Some(k) = &key {
        if let Some((old, id)) = s.idem.get(k) {
            if *old != hash {
                return Err((
                    409,
                    problem(
                        409,
                        "ERR_CONFLICT",
                        "Idempotency-Key already has a different request".into(),
                    ),
                ));
            }
            if let Some(j) = s.jobs.get(id) {
                return Ok(j.value.clone());
            }
        }
    }
    s.counter += 1;
    let id = format!(
        "rust-{}-{}",
        chrono::Utc::now().timestamp_micros(),
        s.counter
    );
    let value = json!({"job_id":id,"status":"QUEUED","created_at":now(),"finished_at":null,"result":null,"error":null});
    s.jobs.insert(
        id.clone(),
        Job {
            value: value.clone(),
            created: Instant::now(),
            child: None,
        },
    );
    if let Some(k) = key {
        s.idem.insert(k, (hash, id.clone()));
    }
    if queue.try_send((id.clone(), text)).is_err() {
        s.jobs.remove(&id);
        s.idem.retain(|_, (_, i)| *i != id);
        return Err((
            429,
            problem(
                429,
                "ERR_BUSY",
                "계산 1건과 대기 10건이 모두 찼습니다".into(),
            ),
        ));
    }
    Ok(value)
}
fn worker(state: Shared, rx: mpsc::Receiver<(String, String)>, opts: Options) {
    for (id, text) in rx {
        if !state.lock().unwrap().jobs.contains_key(&id) {
            continue;
        }
        let run = (|| -> Result<Value> {
            let mut cmd = Command::new(std::env::current_exe().map_err(|e| e.to_string())?);
            cmd.arg("solve")
                .stdin(Stdio::piped())
                .stdout(Stdio::piped())
                .stderr(Stdio::piped());
            if let Some(seed) = opts.seed {
                cmd.args(["--seed", &seed.to_string()]);
            }
            if let Some(dt) = opts.deterministic_time {
                cmd.args(["--deterministic-time", &dt.to_string()]);
            }
            if opts.disable_fee_callback {
                cmd.arg("--disable-fee-callback");
            }
            let mut child = cmd.spawn().map_err(|e| e.to_string())?;
            let stdin = child.stdin.take().ok_or("child stdin missing")?;
            let stdout = child.stdout.take().ok_or("child stdout missing")?;
            let stderr = child.stderr.take().ok_or("child stderr missing")?;
            let child = Arc::new(Mutex::new(child));
            {
                let mut s = state.lock().unwrap();
                if let Some(j) = s.jobs.get_mut(&id) {
                    j.value["status"] = json!("RUNNING");
                    j.child = Some(child.clone());
                } else {
                    let mut c = child.lock().unwrap();
                    let _ = c.kill();
                    let _ = c.wait();
                    return Err("cancelled".into());
                }
            }
            let out = thread::spawn(move || {
                let mut bytes = Vec::new();
                let mut r = stdout;
                let _ = r.read_to_end(&mut bytes);
                bytes
            });
            let err = thread::spawn(move || {
                let mut bytes = Vec::new();
                let mut r = stderr;
                let _ = r.read_to_end(&mut bytes);
                bytes
            });
            let write = thread::spawn(move || {
                let mut w = stdin;
                w.write_all(text.as_bytes())
            });
            let status = loop {
                match child.lock().unwrap().try_wait() {
                    Ok(Some(status)) => break Ok(status),
                    Ok(None) => {}
                    Err(e) => break Err(e.to_string()),
                }
                thread::sleep(Duration::from_millis(25));
            };
            let _ = write.join();
            let bytes = out.join().map_err(|_| "response reader panicked")?;
            let errors = err.join().map_err(|_| "error reader panicked")?;
            let status = status?;
            if !status.success() {
                return Err(format!(
                    "Rust worker exited: {status}: {}",
                    String::from_utf8_lossy(&errors)
                ));
            }
            serde_json::from_slice(&bytes).map_err(|e| format!("Rust response: {e}"))
        })();
        let mut s = state.lock().unwrap();
        if let Some(j) = s.jobs.get_mut(&id) {
            j.child = None;
            j.value["finished_at"] = json!(now());
            match run {
                Ok(result) if result.get("code").is_none() => {
                    j.value["status"] = json!("SUCCEEDED");
                    j.value["result"] = result;
                }
                Ok(problem) => {
                    j.value["status"] = json!("FAILED");
                    j.value["error"] = problem;
                }
                Err(e) => {
                    j.value["status"] = json!("FAILED");
                    j.value["error"] = problem(500, "ERR_INTERNAL", e);
                }
            }
        }
    }
}
pub fn serve(bind: &str, opts: Options) -> Result<()> {
    let server = Server::http(bind).map_err(|e| e.to_string())?;
    let state: Shared = Arc::new(Mutex::new(State::default()));
    let (tx, rx) = mpsc::sync_channel(10);
    let work = state.clone();
    thread::spawn(move || worker(work, rx, opts));
    eprintln!("Rust engine listening on http://{bind}");
    for mut r in server.incoming_requests() {
        let method = r.method().as_str().to_owned();
        let path = r.url().split('?').next().unwrap_or("").to_owned();
        match (method.as_str(), path.as_str()) {
            ("GET", "/health") => {
                let p = params(&json!({}))?;
                let s = state.lock().unwrap();
                let busy = s
                    .jobs
                    .values()
                    .filter(|j| j.value["status"] == "RUNNING")
                    .count();
                let queued = s
                    .jobs
                    .values()
                    .filter(|j| j.value["status"] == "QUEUED")
                    .count();
                send(
                    r,
                    200,
                    json!({"status":"OK","engine":engine_info(&p),"workers":1,"busy":busy,"queued":queued}),
                );
            }
            ("GET", "/params") => {
                let p = params(&json!({}))?;
                let fields: Value = serde_json::from_str(crate::request_schema::PARAMETER_FIELDS)
                    .expect("embedded parameter metadata");
                send(
                    r,
                    200,
                    json!({"engine":engine_info(&p),"defaults":p.0,"fields":fields}),
                );
            }
            ("POST", "/params/validate") => {
                let text = match body(&mut r) {
                    Ok(s) => s,
                    Err(e) => {
                        error(r, 400, "ERR_VALIDATION", &e);
                        continue;
                    }
                };
                let v = serde_json::from_str::<Value>(&text).unwrap_or(Value::Null);
                if v.as_object()
                    .is_none_or(|m| m.keys().any(|k| k != "params"))
                {
                    error(r, 400, "ERR_VALIDATION", "params 객체만 보낼 수 있습니다");
                    continue;
                }
                match params(v.get("params").unwrap_or(&json!({}))) {
                    Ok(p) => {
                        let defaults = crate::defaults::defaults();
                        let mut changed = Vec::new();
                        for (g, values) in p.0.as_object().unwrap() {
                            for (k, v) in values.as_object().unwrap() {
                                if *v != defaults[g][k] {
                                    changed.push(format!("{g}.{k}"))
                                }
                            }
                        }
                        changed.sort();
                        send(r, 200, json!({"params":p.0,"changed":changed}));
                    }
                    Err(e) => error(r, 400, "ERR_VALIDATION", &e),
                }
            }
            ("POST", "/plan-jobs") | ("POST", "/plans") => {
                let key = r
                    .headers()
                    .iter()
                    .find(|h| h.field.equiv("Idempotency-Key"))
                    .map(|h| h.value.as_str().to_owned());
                let text = match body(&mut r) {
                    Ok(s) => s,
                    Err(e) => {
                        error(r, 413, "ERR_PAYLOAD_TOO_LARGE", &e);
                        continue;
                    }
                };
                match submit(&state, &tx, text, key) {
                    Ok(job) => {
                        if path == "/plan-jobs" {
                            send(r, 202, job);
                        } else {
                            let state = state.clone();
                            let id = job["job_id"].as_str().unwrap().to_owned();
                            thread::spawn(move || loop {
                                let job =
                                    state.lock().unwrap().jobs.get(&id).map(|j| j.value.clone());
                                match job {
                                    Some(j) if j["status"] == "SUCCEEDED" => {
                                        send(r, 200, j["result"].clone());
                                        break;
                                    }
                                    Some(j) if j["status"] == "FAILED" => {
                                        send(
                                            r,
                                            j["error"]["status"].as_u64().unwrap_or(500) as u16,
                                            j["error"].clone(),
                                        );
                                        break;
                                    }
                                    None => {
                                        error(r, 409, "ERR_CONFLICT", "cancelled");
                                        break;
                                    }
                                    _ => thread::sleep(Duration::from_millis(25)),
                                }
                            });
                        }
                    }
                    Err((status, value)) => send(r, status, value),
                }
            }
            ("GET", _) if path.starts_with("/plan-jobs/") => {
                let id = path.trim_start_matches("/plan-jobs/");
                let job = state.lock().unwrap().jobs.get(id).map(|j| j.value.clone());
                if let Some(j) = job {
                    send(r, 200, j)
                } else {
                    error(r, 404, "ERR_NOT_FOUND", "job not found")
                }
            }
            ("DELETE", _) if path.starts_with("/plan-jobs/") => {
                let id = path.trim_start_matches("/plan-jobs/");
                let job = {
                    let mut s = state.lock().unwrap();
                    s.idem.retain(|_, (_, i)| i != id);
                    s.jobs.remove(id)
                };
                if let Some(j) = job {
                    if let Some(child) = j.child {
                        let mut child = child.lock().unwrap();
                        let _ = child.kill();
                    }
                    let _ = r.respond(Response::empty(StatusCode(204)));
                } else {
                    error(r, 404, "ERR_NOT_FOUND", "job not found")
                }
            }
            _ => error(r, 404, "ERR_NOT_FOUND", "route not found"),
        }
    }
    Ok(())
}
