use crate::{
    costs::{after, done, After},
    input::*,
    model::{total, Model, Solution},
    native::Native,
    prepare::{prepare, Context},
    tanks,
    time::*,
    Result,
};
use serde_json::{json, Value};
use sha2::{Digest, Sha256};
use std::{collections::BTreeMap, time::Instant};
#[derive(Clone, Default)]
pub struct Options {
    pub deterministic_time: Option<f64>,
    pub seed: Option<i32>,
    pub disable_fee_callback: bool,
}
pub fn configure(m: &mut Model, opts: &Options) {
    m.deterministic = opts.deterministic_time;
    m.seed = opts.seed;
    m.disable_fee_callback = opts.disable_fee_callback;
}
pub fn commas(n: i64) -> String {
    let raw = n.unsigned_abs().to_string();
    let mut out = String::new();
    if n < 0 {
        out.push('-')
    }
    for (i, c) in raw.chars().enumerate() {
        if i > 0 && (raw.len() - i).is_multiple_of(3) {
            out.push(',')
        }
        out.push(c)
    }
    out
}
fn money(c: i64) -> Value {
    json!({"amount":c as f64/100.0,"currency":"USD"})
}
pub fn engine_info(p: &Params) -> Value {
    let sources = [
        include_str!("input.rs"),
        include_str!("costs.rs"),
        include_str!("prepare.rs"),
        include_str!("model.rs"),
        include_str!("tanks.rs"),
        include_str!("time.rs"),
        include_str!("service.rs"),
        include_str!("../native/bridge.cc"),
    ];
    let mut hasher = Sha256::new();
    for s in sources {
        hasher.update(s.as_bytes())
    }
    let version = format!("{:x}", hasher.finalize());
    json!({"version":&version[..12],"params_sha256":format!("{:x}",Sha256::digest(canonical(&p.0).as_bytes())),"implementation":"rust"})
}
fn canonical(v: &Value) -> String {
    match v {
        Value::Object(m) => {
            let mut keys = m.keys().collect::<Vec<_>>();
            keys.sort();
            format!(
                "{{{}}}",
                keys.into_iter()
                    .map(|k| format!(
                        "{}: {}",
                        serde_json::to_string(k).unwrap(),
                        canonical(&m[k])
                    ))
                    .collect::<Vec<_>>()
                    .join(", ")
            )
        }
        Value::Array(v) => format!(
            "[{}]",
            v.iter().map(canonical).collect::<Vec<_>>().join(", ")
        ),
        _ => v.to_string(),
    }
}
pub fn problem(status: i64, code: &str, detail: String) -> Value {
    let title = match status {
        400 => "Bad Request",
        401 => "Unauthorized",
        404 => "Not Found",
        409 => "Conflict",
        413 => "Content Too Large",
        429 => "Too Many Requests",
        _ => "Internal Server Error",
    };
    json!({"type":"about:blank","title":title,"status":status,"detail":detail,"code":code,"errors":[]})
}
pub fn solve(body: Value, opts: &Options) -> (u16, Value) {
    let t = Instant::now();
    let errors = schema_errors(&body);
    if !errors.is_empty() {
        let mut p = problem(400, "ERR_VALIDATION", "요청 형식이 잘못되었습니다".into());
        p["errors"] = json!(errors);
        return (400, p);
    }
    let req = match serde_json::from_value::<Request>(body) {
        Ok(r) => r,
        Err(e) => return (400, problem(400, "ERR_VALIDATION", e.to_string())),
    };
    if let Err(e) = req.validate() {
        return (400, problem(400, "ERR_VALIDATION", e));
    }
    if let Err(e) = params(&req.params) {
        return (400, problem(400, "ERR_VALIDATION", e));
    }
    let c = match prepare(req) {
        Ok(c) => c,
        Err(e) => return (400, problem(400, "ERR_ENGINE_INPUT", e)),
    };
    match run(&c, opts) {
        Ok((s, notes)) => match response(&c, s.as_ref(), notes, t.elapsed().as_secs_f64()) {
            Ok(v) => (200, v),
            Err(e) => (500, problem(500, "ERR_INTERNAL", e)),
        },
        Err(e) => (500, problem(500, "ERR_INTERNAL", e)),
    }
}
pub fn run(c: &Context, opts: &Options) -> Result<(Option<Solution>, Vec<String>)> {
    let native = Native::load()?;
    let mut notes = Vec::new();
    let seconds = c.p.n("solver", "time_limit_s");
    for r in &c.req.requirements {
        if !c.planned.iter().any(|&i| r.matches(c.v(i))) {
            notes.push(format!(
                "긴급 조건 {}: 조건에 맞는 배(제품 · 하역/선적 방향)가 계획 대상에 없습니다",
                r.name()
            ));
        }
    }
    let attempt = |req_soft| -> Result<(Option<Solution>, Vec<String>)> {
        let mut m = Model::new(c, false, false, req_soft)?;
        configure(&mut m, opts);
        let mut free = m.solve(&native, seconds, None)?;
        let mut local = Vec::new();
        if !c.p.b("tank", "enabled") {
            return Ok((free, local));
        }
        if free.as_ref().is_some_and(|r| r.tank_violation.is_empty()) {
            return Ok((free, local));
        }
        let mut m = Model::new(c, true, true, req_soft)?;
        configure(&mut m, opts);
        let result = m.solve(&native, seconds, free.as_ref().map(|r| &r.placed))?;
        if let Some(r) = &result {
            if r.tank_violation.is_empty() {
                local.push(
                    "탱크 재고 때문에 기다리는 선박이 있는 계획입니다 (불필요한 대기로 세지 않음)"
                        .into(),
                )
            } else {
                local.push(format!("배 접안 조정만으로는 탱크 안전 범위를 모두 지킬 수 없어, 범위를 벗어나는 양이 가장 작은 계획을 냈습니다: {}",tank_text(c,&r.tank_violation)))
            }
        } else if free.is_some() {
            local.push("탱크 제약을 넣은 계획을 시간 안에 찾지 못해 탱크 제약 없이 푼 계획을 냈습니다 (재고 그래프의 범위 밖 구간 참고)".into());
            return Ok((free.take(), local));
        }
        Ok((result, local))
    };
    let (mut result, mut local) = attempt(false)?;
    if result.is_none() && c.req.requirements.iter().any(|r| r.kind != "LOAD_FROM") {
        (result, local) = attempt(true)?;
        if let Some(r) = &result {
            if r.shortfall > 0 {
                let reports = requirements(c, &r.placed)?;
                let details = reports
                    .iter()
                    .filter(|r| r["met"] == false)
                    .map(|r| {
                        format!(
                            "{}: {}까지 {}t 중 {}t ({}t 부족)",
                            r["label"].as_str().unwrap(),
                            naive(parse(r["at"].as_str().unwrap()).unwrap()).format("%m/%d %H:%M"),
                            commas(r["required_t"].as_i64().unwrap()),
                            commas(r["achieved_t"].as_i64().unwrap()),
                            commas(r["short_t"].as_i64().unwrap())
                        )
                    })
                    .collect::<Vec<_>>()
                    .join(" · ");
                local.insert(0,format!("긴급 조건을 모두 지키는 계획이 없어 모자란 양이 가장 작은 계획을 냈습니다: {details}"));
            }
        }
    }
    notes.extend(local);
    if result.is_none() {
        notes.push(format!("계획을 찾지 못했습니다: 시각표 끝({})까지 모든 배를 놓을 수 없거나 제한 시간이 모자랍니다. horizon.tail_days 또는 solver.time_limit_s를 늘려 보세요",naive(c.time(c.slots)).format("%m/%d %H:%M")));
    }
    Ok((result, notes))
}
fn tank_text(c: &Context, v: &BTreeMap<usize, (i64, i64)>) -> String {
    let mut s = Vec::new();
    for (&k, &(short, over)) in v {
        let name = &c.tanks.tanks[k].name;
        if short > 0 {
            s.push(format!("{name} 안전 하한보다 최대 {}t 부족", commas(short)))
        }
        if over > 0 {
            s.push(format!("{name} 안전 상한보다 최대 {}t 초과", commas(over)))
        }
    }
    s.join(" · ")
}
pub fn requirements(c: &Context, placed: &BTreeMap<usize, i64>) -> Result<Vec<Value>> {
    let mut out = Vec::new();
    let fwd = ceil_div(c.p.h("after_etb", "etb_to_start_h"), c.step);
    let back = ceil_div(c.p.h("after_etb", "finish_to_etu_h"), c.step);
    for r in &c.req.requirements {
        let deadline = r.kind != "LOAD_FROM";
        let mut vessels = Vec::new();
        let mut achieved = 0;
        if deadline {
            let due = parse(&r.at)?;
            for (&ri, &s) in placed {
                let row = &c.rows[ri];
                let v = c.v(row.vessel);
                if !r.matches(v) {
                    continue;
                }
                let amount = done(
                    round(v.qty),
                    c.time(s + fwd),
                    c.time(c.etu_at(row, s) - back),
                    due,
                    &c.stops[row.berth],
                    &c.p,
                );
                if amount > 0 {
                    achieved += amount;
                    vessels.push(json!({"vessel_id":v.id(),"done_t":amount}));
                }
            }
        } else {
            for &i in &c.planned {
                if r.matches(c.v(i)) {
                    vessels.push(json!({"vessel_id":c.v(i).id(),"done_t":null}));
                }
            }
        }
        vessels.sort_by(|a, b| a["vessel_id"].as_str().cmp(&b["vessel_id"].as_str()));
        out.push(json!({"kind":r.kind,"label":r.name(),"at":iso(parse(&r.at)?),"met":!deadline||achieved as f64>=r.qty(),"required_t":if deadline{json!(r.qty().ceil() as i64)}else{Value::Null},"achieved_t":if deadline{json!(achieved)}else{Value::Null},"short_t":if deadline{json!((r.qty()-achieved as f64).ceil().max(0.0) as i64)}else{Value::Null},"vessels":vessels}));
    }
    Ok(out)
}
fn vessel_json(
    c: &Context,
    vi: usize,
    bi: usize,
    etb: i64,
    a: &After,
    fixed: bool,
) -> Result<Value> {
    let v = c.v(vi);
    let point = &c.p.0["weather"]["sun_point"];
    let night = !(sun(
        etb,
        true,
        point[0].as_f64().unwrap(),
        point[1].as_f64().unwrap(),
    ) <= etb
        && etb
            < sun(
                etb,
                false,
                point[0].as_f64().unwrap(),
                point[1].as_f64().unwrap(),
            ));
    Ok(
        json!({"vessel_id":v.id(),"berth":c.berth(bi),"fixed":fixed,"eta":iso(parse(&v.eta)?),"etb":iso(etb),"night_berthing":night,"work_start":iso(a.ws),"work_end":iso(a.wf),"etu":iso(a.etu),"laytime_start":iso(a.ls),"laytime_end":iso(a.le),"hose_off":iso(a.hose),"weather_minutes":a.wx/MIN,"demurrage_minutes":a.dem/MIN,"demurrage":money(a.cents),"demurrage_cents":a.cents,"ship_class":v.ship_class,"cargo_group":v.cargo_group}),
    )
}
pub fn response(
    c: &Context,
    solution: Option<&Solution>,
    notes: Vec<String>,
    elapsed: f64,
) -> Result<Value> {
    let mut baseline_rows = Vec::new();
    let mut baseline_work = Vec::new();
    if c.actual {
        for &vi in &c.planned {
            let v = c.v(vi);
            let bi = c
                .req
                .master
                .berths
                .iter()
                .position(|b| {
                    b.berth
                        == normalize(v.actual_berth.as_ref().unwrap())
                            .split('#')
                            .next()
                            .unwrap()
                })
                .ok_or("actual berth missing from master")?;
            let etb = parse(v.berthed.as_ref().unwrap())?;
            let a = after(v, c.berth(bi), etb, &c.stops[bi], &c.blocks, &c.p)?;
            if !c.dropped.contains(&v.id()) {
                baseline_work.push((vi, bi, a.ws, a.wf));
                baseline_rows.push(vessel_json(c, vi, bi, etb, &a, false)?);
            }
        }
    }
    baseline_rows.sort_by(|a, b| {
        (a["berth"].as_str(), a["etb"].as_str()).cmp(&(b["berth"].as_str(), b["etb"].as_str()))
    });
    let baseline = if c.actual {
        let sum = baseline_rows
            .iter()
            .map(|v| v["demurrage_cents"].as_i64().unwrap())
            .sum();
        json!({"label":"실제 계획","total":money(sum),"total_cents":sum,"vessels":baseline_rows})
    } else {
        Value::Null
    };
    let mut work = Vec::new();
    let plan = if let Some(s) = solution {
        let mut rows = Vec::new();
        let mut moves = 0;
        for (&ri, &slot) in &s.placed {
            let r = &c.rows[ri];
            let v = c.v(r.vessel);
            let etb = c.time(slot);
            let k = slot as usize;
            let ws = etb + round(c.p.n("after_etb", "etb_to_start_h") * 60.0) * MIN;
            let wf =
                c.start + (r.etu[k] - round(c.p.n("after_etb", "finish_to_etu_h") * 60.0)) * MIN;
            work.push((
                r.vessel,
                r.berth,
                etb + c.p.h("after_etb", "etb_to_start_h"),
                c.start + r.etu[k] * MIN - c.p.h("after_etb", "finish_to_etu_h"),
            ));
            let a = After {
                ws,
                wf,
                etu: c.start + r.etu[k] * MIN,
                hose: c.start + r.hose[k] * MIN,
                ls: c.start + r.ls[k] * MIN,
                le: c.start + r.le[k] * MIN,
                wx: r.wx[k] * MIN,
                dem: r.dem[k] * MIN,
                fee: r.fee[k] as f64,
                cents: r.fee_c[k],
            };
            rows.push(vessel_json(
                c,
                r.vessel,
                r.berth,
                etb,
                &a,
                c.fixed.contains_key(&r.vessel),
            )?);
            if v.actual_berth
                .as_ref()
                .is_none_or(|b| normalize(b).split('#').next() != Some(c.berth(r.berth)))
            {
                moves += 1
            }
        }
        rows.sort_by(|a, b| {
            (a["berth"].as_str(), a["etb"].as_str()).cmp(&(b["berth"].as_str(), b["etb"].as_str()))
        });
        let fee = total(c, &s.placed);
        let violation=s.tank_violation.iter().map(|(&k,&(short,over))|json!({"tank":c.tanks.tanks[k].name,"short_t":short,"over_t":over})).collect::<Vec<_>>();
        json!({"total":money(fee),"total_cents":fee,"proven":s.status=="OPTIMAL","bound_cents":s.bound,"solve_seconds":(s.wall*10.0).round_ties_even()/10.0,"moves":if c.actual{json!(moves)}else{Value::Null},"waits":s.waits,"tank_violation":violation,"requirements":requirements(c,&s.placed)?,"vessels":rows})
    } else {
        Value::Null
    };
    let mut tank_rows = Vec::new();
    for (k, tank) in c.tanks.tanks.iter().enumerate() {
        let base = if c.actual {
            Some(tanks::series(c, &baseline_work, k))
        } else {
            None
        };
        let series = if solution.is_some() {
            tanks::series(c, &work, k)
        } else {
            base.clone().unwrap_or_default()
        };
        tank_rows.push(json!({"tank":tank.name,"tanks":tank.count,"capacity_t":tank.capacity,"safe_min_t":tank.lo,"safe_max_t":tank.hi,"initial_t":tank.initial,"start":iso(c.start),"step_min":60,"levels_t":series.0,"baseline_levels_t":base.map(|v|v.0),"violations":series.1}));
    }
    Ok(
        json!({"request_id":c.req.request_id,"name":c.req.name,"status":solution.map(|s|s.status.as_str()).unwrap_or("NO_PLAN"),"engine":engine_info(&c.p),"params":c.p.0,"window":{"start":iso(c.start),"end":iso(c.time(c.slots)),"slot_min":c.step/MIN},"plan":plan,"baseline":baseline,"tanks":tank_rows,"notes":notes,"dropped":c.dropped,"source":format!("요청 {} · Rust CP-SAT",c.req.request_id.as_deref().unwrap_or("")),"elapsed_seconds":(elapsed*100.0).round_ties_even()/100.0}),
    )
}
