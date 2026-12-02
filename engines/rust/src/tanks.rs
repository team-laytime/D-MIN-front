use crate::{
    costs::{overhead, pumped},
    input::*,
    prepare::Context,
    time::*,
    Result,
};
use serde::Serialize;
use std::collections::{BTreeMap, BTreeSet};
#[derive(Clone, Debug, Default, Serialize)]
pub struct TankSet {
    pub tanks: Vec<Tank>,
    pub flows: BTreeMap<usize, Flow>,
    pub hours: i64,
    pub judge: i64,
}
#[derive(Clone, Debug, Serialize)]
pub struct Flow {
    pub tank: usize,
    pub sign: i64,
    pub qty: i64,
}
#[derive(Clone, Debug, Serialize)]
pub struct Tank {
    pub name: String,
    pub count: i64,
    pub capacity: i64,
    pub initial: i64,
    pub rate: f64,
    pub inflow: i64,
    pub outflow: i64,
    pub lo: i64,
    pub hi: i64,
    pub prefix: Vec<f64>,
}
impl Tank {
    pub fn cum(&self, h: f64) -> f64 {
        if self.prefix.is_empty() {
            return self.rate * h;
        }
        let last = self.prefix.len() - 1;
        if h >= last as f64 {
            return self.prefix[last]
                + if last > 0 {
                    self.prefix[last] - self.prefix[last - 1]
                } else {
                    0.0
                } * (h - last as f64);
        }
        let k = (h as usize).min(last - 1);
        self.prefix[k] + (self.prefix[k + 1] - self.prefix[k]) * (h - k as f64)
    }
}
pub fn group(v: &Vessel) -> String {
    if v.product_class == "CR" {
        return "원유".into();
    }
    if [
        "CRUDE",
        "L/S(고유동점)",
        "기유(양하)",
        "MEOH",
        "C9+ARO (JX)",
        "UCO",
    ]
    .contains(&v.cargo_group.as_str())
    {
        return "반입 원료".into();
    }
    if ["NAPH", "LPG", "BUTENE", "FO"].contains(&v.cargo_group.as_str()) {
        return "양방향".into();
    }
    format!(
        "{} 반출",
        match v.product_class.as_str() {
            "PP" => "석유제품",
            "PC" => "화학",
            "LB" => "윤활유",
            "SP" => "특수",
            s => s,
        }
    )
}
fn production(weeks: &[f64], origin: i64, t0: i64, t1: i64) -> f64 {
    let (mut t, mut sum) = (t0, 0.0);
    while t < t1 {
        let k = (t - origin) / (7 * DAY);
        let next = if k >= 0 && (k as usize) < weeks.len() - 1 {
            origin + (k + 1) * 7 * DAY
        } else if k < 0 {
            origin.min(t1)
        } else {
            t1
        };
        let next = next.max(t + 1_000_000).min(t1);
        let idx = k.max(0).min(weeks.len() as i64 - 1) as usize;
        sum += weeks[idx] * (next - t) as f64 / 1_000_000.0 / 3600.0;
        t = next;
    }
    sum
}
pub fn build(c: &Context) -> Result<TankSet> {
    let p = &c.p;
    let hours = c.slots * c.step / HOUR;
    if hours == 0 {
        return Err("tank horizon is zero".into());
    }
    let mut inflow: BTreeMap<String, i64> = BTreeMap::new();
    let mut outflow = BTreeMap::new();
    for &i in &c.planned {
        let v = c.v(i);
        let m = if v.inbound() {
            &mut inflow
        } else {
            &mut outflow
        };
        *m.entry(group(v)).or_default() += round(v.qty);
    }
    let mut weeks: BTreeMap<String, Vec<(i64, f64)>> = BTreeMap::new();
    if let Some(rows) = &c.req.production_plan {
        for row in rows {
            weeks
                .entry(row.tank.trim().into())
                .or_default()
                .push((day_parse(&row.week_start)?, row.rate_t_per_h));
        }
    }
    let mut origin = None;
    for (name, v) in &mut weeks {
        v.sort_by_key(|v| v.0);
        let start = v[0].0;
        if origin.is_some_and(|x| x != start) {
            return Err("production origin differs across tanks".into());
        }
        origin = Some(start);
        for (i, &(t, _)) in v.iter().enumerate() {
            if t != start + i as i64 * 7 * DAY {
                return Err(format!("production weeks not contiguous: {name}"));
            }
        }
    }
    if origin.is_some_and(|x| c.start < x) {
        return Err("plan start precedes production origin".into());
    }
    let names = inflow
        .keys()
        .chain(outflow.keys())
        .chain(weeks.keys())
        .cloned()
        .collect::<BTreeSet<_>>()
        .into_iter()
        .collect::<Vec<_>>();
    let mut settings = BTreeMap::new();
    if let Some(s) = &c.req.tank_settings {
        for row in s {
            if !names.contains(&row.tank) {
                return Err(format!("unknown tank setting: {}", row.tank));
            }
            if row.tanks.is_some_and(|x| !(1..=10000).contains(&x))
                || row.initial_pct.is_some_and(|x| !(0.0..=100.0).contains(&x))
            {
                return Err("invalid tank setting".into());
            }
            settings.insert(row.tank.clone(), row);
        }
    }
    let mut counts = BTreeMap::new();
    for name in &names {
        if let Some(n) = settings.get(name).and_then(|s| s.tanks) {
            counts.insert(name.clone(), n);
        }
    }
    let free = names
        .iter()
        .filter(|k| k.as_str() != "원유" && !counts.contains_key(*k))
        .cloned()
        .collect::<Vec<_>>();
    if !free.is_empty() {
        let left = p.i("tank", "other_tanks")
            - counts
                .iter()
                .filter(|(k, _)| k.as_str() != "원유")
                .map(|(_, v)| v)
                .sum::<i64>();
        if left < free.len() as i64 {
            return Err("not enough tanks to allocate".into());
        }
        let volume =
            |k: &String| (*inflow.get(k).unwrap_or(&0) + *outflow.get(k).unwrap_or(&0)).max(1);
        let total = free.iter().map(volume).sum::<i64>();
        let mut shares = Vec::new();
        for name in &free {
            let share = (left - free.len() as i64) as f64 * volume(name) as f64 / total as f64;
            counts.insert(name.clone(), 1 + share as i64);
            shares.push((name.clone(), share - share.floor()));
        }
        let rest = left - free.iter().map(|k| counts[k]).sum::<i64>();
        shares.sort_by(|a, b| b.1.total_cmp(&a.1));
        for (name, _) in shares.into_iter().take(rest as usize) {
            *counts.get_mut(&name).unwrap() += 1;
        }
    }
    if names.iter().any(|s| s == "원유") {
        counts
            .entry("원유".into())
            .or_insert(p.i("tank", "crude_tanks"));
    }
    let mut tanks = Vec::new();
    for name in &names {
        let count = counts[name];
        let capacity = count * round(p.n("tank", "tank_bbl") / p.n("tank", "bbl_per_ton"));
        let setting = settings.get(name);
        let fill = setting
            .and_then(|s| s.initial_pct)
            .unwrap_or(p.n("tank", "initial_pct"))
            / 100.0;
        let range = p.0["tank"]["safe_by_tank"].get(name);
        let lo = range
            .and_then(|r| r[0].as_f64())
            .unwrap_or(p.n("tank", "safe_min_pct"))
            / 100.0;
        let hi = range
            .and_then(|r| r[1].as_f64())
            .unwrap_or(p.n("tank", "safe_max_pct"))
            / 100.0;
        if !(0.0 <= lo && lo < hi && hi <= 1.0) {
            return Err(format!("invalid tank safe range: {name}"));
        }
        let inside = *inflow.get(name).unwrap_or(&0);
        let outside = *outflow.get(name).unwrap_or(&0);
        let override_rate = setting.and_then(|s| s.rate_t_per_h);
        let mut initial = fill * capacity as f64;
        let mut prefix = Vec::new();
        let rate;
        if let Some(origin) = origin {
            let rates = weeks
                .get(name)
                .map(|v| v.iter().map(|x| x.1).collect::<Vec<_>>());
            let prod = |s, e| {
                if let Some(rate) = override_rate {
                    rate * (e - s) as f64 / 1_000_000.0 / 3600.0
                } else if let Some(r) = &rates {
                    production(r, origin, s, e)
                } else {
                    0.0
                }
            };
            initial += prod(origin, c.start);
            let mut steps = (0..hours)
                .map(|k| prod(c.start + k * HOUR, c.start + (k + 1) * HOUR))
                .collect::<Vec<_>>();
            let known = parse(&c.req.start)?;
            for (i, v) in c.req.vessels.iter().enumerate() {
                if c.planned.contains(&i) || group(v) != *name || v.qty <= 0.0 {
                    continue;
                }
                if let (Some(bt), Some(ut)) = (&v.berthed, &v.unberthed) {
                    let bt = parse(bt)?;
                    if bt >= known {
                        continue;
                    }
                    let ws = bt + p.h("after_etb", "etb_to_start_h");
                    let wf = ws.max(parse(ut)? - p.h("after_etb", "finish_to_etu_h"));
                    let q = if v.inbound() { v.qty } else { -v.qty };
                    if wf <= c.start {
                        initial += q;
                        continue;
                    }
                    let span = (wf - ws) as f64 / 1_000_000.0 / 3600.0;
                    let done = if ws >= c.start {
                        0.0
                    } else {
                        (c.start - ws) as f64 / 1_000_000.0 / 3600.0
                    };
                    initial += q * if span != 0.0 { done / span } else { 0.0 };
                    let per = if span != 0.0 { q / span } else { 0.0 };
                    for k in 0..hours {
                        let a = c.start + k * HOUR;
                        let b = a + HOUR;
                        let lap = (b.min(wf) - a.max(ws)) as f64 / 1_000_000.0 / 3600.0;
                        if lap > 0.0 {
                            steps[k as usize] += per * lap;
                        }
                    }
                    if span == 0.0 && c.start <= ws && ws < c.start + hours * HOUR {
                        steps[((ws - c.start) / HOUR) as usize] += q;
                    }
                }
            }
            prefix.push(0.0);
            let mut acc = 0.0;
            for s in steps {
                acc += s;
                prefix.push(acc)
            }
            rate = prefix[prefix.len() - 1] / hours as f64;
        } else {
            rate = override_rate.unwrap_or((outside - inside) as f64 / hours as f64);
        }
        tanks.push(Tank {
            name: name.clone(),
            count,
            capacity,
            initial: round(initial),
            rate,
            inflow: inside,
            outflow: outside,
            lo: (lo * capacity as f64).ceil() as i64,
            hi: (hi * capacity as f64).ceil() as i64 - 1,
            prefix,
        });
    }
    let mut flows = BTreeMap::new();
    for &i in &c.planned {
        let v = c.v(i);
        let tank = names.iter().position(|n| *n == group(v)).unwrap();
        flows.insert(
            i,
            Flow {
                tank,
                sign: if v.inbound() { 1 } else { -1 },
                qty: round(v.qty),
            },
        );
    }
    let judge = if p.n("tank", "judge_h") > 0.0 {
        ceil_div(
            parse(&c.req.start)? + p.h("tank", "judge_h") - c.start,
            HOUR,
        )
        .clamp(0, hours)
    } else {
        hours
    };
    Ok(TankSet {
        tanks,
        flows,
        hours,
        judge,
    })
}
pub fn levels(c: &Context, placed: &BTreeMap<usize, i64>, tank_index: usize) -> Vec<i64> {
    let tank = &c.tanks.tanks[tank_index];
    let mut out = Vec::new();
    let work = placed
        .iter()
        .filter_map(|(&r, &s)| {
            let row = &c.rows[r];
            let flow = c.tanks.flows.get(&row.vessel)?;
            if flow.tank != tank_index {
                return None;
            }
            let ws = c.time(s) + c.p.h("after_etb", "etb_to_start_h");
            let wf = c.start + row.etu[s as usize] * MIN - c.p.h("after_etb", "finish_to_etu_h");
            let total = pumped(ws, wf, &c.stops[row.berth], overhead(&c.p));
            Some((row.berth, ws, wf, total, flow.sign * flow.qty))
        })
        .collect::<Vec<_>>();
    for h in 0..=c.tanks.hours {
        let t = c.start + h * HOUR;
        let mut level = tank.initial as f64 + tank.cum(h as f64);
        for &(b, ws, wf, total, q) in &work {
            if t >= wf {
                level += q as f64
            } else if t > ws && total > 0 {
                level +=
                    q as f64 * (pumped(ws, t, &c.stops[b], overhead(&c.p)) as f64 / total as f64)
            }
        }
        out.push(round(level));
    }
    out
}

pub fn series(
    c: &Context,
    moves: &[(usize, usize, i64, i64)],
    tank_index: usize,
) -> (Vec<i64>, Vec<String>) {
    let tank = &c.tanks.tanks[tank_index];
    let mut out = Vec::new();
    let mut violations = Vec::new();
    let mut run: Option<(i64, i64, f64)> = None;
    for h in 0..=c.tanks.hours {
        let t = c.start + h * HOUR;
        let mut level = tank.initial as f64 + tank.cum(h as f64);
        for &(vi, bi, ws, wf) in moves {
            let Some(flow) = c.tanks.flows.get(&vi) else {
                continue;
            };
            if flow.tank != tank_index {
                continue;
            }
            let q = flow.sign * flow.qty;
            let total = pumped(ws, wf, &c.stops[bi], overhead(&c.p));
            if t >= wf {
                level += q as f64
            } else if t > ws && total > 0 {
                level +=
                    q as f64 * (pumped(ws, t, &c.stops[bi], overhead(&c.p)) as f64 / total as f64)
            }
        }
        out.push(round(level));
        let bad = level < tank.lo as f64 || level > tank.hi as f64;
        if bad {
            if let Some((_, end, worst)) = &mut run {
                *end = t;
                *worst = if level < tank.lo as f64 {
                    worst.min(level)
                } else {
                    worst.max(level)
                };
            } else {
                run = Some((t, t, level));
            }
        } else if let Some(r) = run.take() {
            violations.push(describe(tank, r));
        }
    }
    if let Some(r) = run {
        violations.push(describe(tank, r));
    }
    (out, violations)
}
fn describe(t: &Tank, (start, end, worst): (i64, i64, f64)) -> String {
    let side = if worst < t.lo as f64 {
        format!("하한 {}t 미만", crate::service::commas(t.lo))
    } else {
        format!("상한 {}t 초과", crate::service::commas(t.hi))
    };
    format!(
        "{}: {}~{} {} (최저/최고 {}t)",
        t.name,
        naive(start).format("%m/%d %H:%M"),
        naive(end).format("%m/%d %H:%M"),
        side,
        crate::service::commas(round(worst))
    )
}
