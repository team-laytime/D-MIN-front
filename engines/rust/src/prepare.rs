use crate::{costs::*, input::*, time::*, Result};
use serde::Serialize;
use std::collections::{BTreeMap, BTreeSet};

#[derive(Clone, Debug, Serialize)]
pub struct Context {
    pub req: Request,
    #[serde(skip)]
    pub p: Params,
    pub planned: Vec<usize>,
    pub start: i64,
    pub slots: i64,
    pub step: i64,
    pub available: Vec<i64>,
    pub rows: Vec<CostRow>,
    pub stops: Vec<Vec<(i64, i64)>>,
    pub unberths: Vec<Vec<(i64, i64)>>,
    pub blocks: Vec<Span>,
    pub fixed: BTreeMap<usize, (usize, i64)>,
    pub prev: BTreeMap<usize, usize>,
    pub actual: bool,
    pub dropped: Vec<String>,
    pub tanks: crate::tanks::TankSet,
}
impl Context {
    pub fn time(&self, s: i64) -> i64 {
        self.start + s * self.step
    }
    pub fn berth(&self, b: usize) -> &str {
        &self.req.master.berths[b].berth
    }
    pub fn v(&self, i: usize) -> &Vessel {
        &self.req.vessels[i]
    }
    pub fn sw(&self, r: &CostRow) -> Result<i64> {
        Ok(self.p.shifting(self.berth(r.berth), false)?
            + self.p.buffer(self.v(r.vessel), Some(self.berth(r.berth)))?)
    }
    pub fn etu_at(&self, r: &CostRow, s: i64) -> i64 {
        ceil_div(r.etu[s as usize], self.step / MIN)
    }
}
pub fn fits(v: &Vessel, b: &Berth, req: &Request, p: &Params) -> bool {
    v.dwt <= b.max_dwt
        && v.draft <= b.max_draft
        && b.max_loa.is_none_or(|x| v.loa <= x)
        && b.min_loa.is_none_or(|x| v.loa >= x)
        && b.min_pbl.is_none_or(|x| v.pbl >= x)
        && b.min_dwt
            .or_else(|| p.0["berth_rules"]["berth_min_dwt"][&b.berth].as_f64())
            .is_none_or(|x| v.dwt >= x)
        && req
            .master
            .products
            .iter()
            .any(|x| x.berth == b.berth && x.group.trim() == v.cargo_group)
}
pub fn night(v: &Vessel, t: i64, p: &Params) -> Result<bool> {
    let restricted = v.grt >= p.n("night_pilot", "grt_always")
        || v.grt >= p.n("night_pilot", "grt_min")
            && v.biz == "IM"
            && v.draft >= p.n("night_pilot", "draft_min");
    if !restricted {
        return Ok(false);
    }
    let eta = parse(&v.eta)?;
    let point = p.0["weather"]["sun_point"].as_array().unwrap();
    let pob = sun(
        eta,
        false,
        point[0].as_f64().unwrap(),
        point[1].as_f64().unwrap(),
    ) - p.h(
        "night_pilot",
        if v.grt <= p.n("night_pilot", "grt_pob_2h") {
            "pob_before_sunset_small_h"
        } else {
            "pob_before_sunset_large_h"
        },
    );
    Ok(
        eta >= pob && t < midnight(eta) + DAY + p.clk("night_pilot", "release")
            || t - midnight(t) >= p.clk("night_pilot", "night_start")
                && t - midnight(t) < p.clk("night_pilot", "release"),
    )
}
pub fn prepare(mut req: Request) -> Result<Context> {
    req.validate()?;
    let p = params(&req.params)?;
    let reference = parse(&req.start)?;
    let step = p.i("horizon", "slot_min") * MIN;
    let mut bs = BTreeSet::new();
    for b in &mut req.master.berths {
        b.berth = normalize(&b.berth);
        if !bs.insert(b.berth.clone()) {
            return Err(format!("duplicate berth: {}", b.berth));
        }
    }
    for x in &mut req.master.products {
        x.berth = normalize(&x.berth);
        if !bs.contains(&x.berth) {
            return Err(format!("unknown product berth: {}", x.berth));
        }
    }
    let mut planned = Vec::new();
    for (i, v) in req.vessels.iter().enumerate() {
        if v.berthed
            .as_ref()
            .map(|s| parse(s))
            .transpose()?
            .is_none_or(|t| t >= reference)
            && parse(&v.eta)? < reference + p.i("horizon", "days") * DAY
        {
            planned.push(i)
        }
    }
    planned.sort_by_key(|&i| {
        let v = &req.vessels[i];
        (
            parse(v.berthed.as_ref().unwrap_or(&v.eta)).unwrap(),
            parse(&v.eta).unwrap(),
        )
    });
    if planned.is_empty() {
        return Err("기준일 안에 도착하는 미접안 선박이 없습니다".into());
    }
    let mut groups: Vec<(String, Vec<usize>)> = Vec::new();
    for i in planned {
        let v = &req.vessels[i];
        let b = if v.berthed.is_some() {
            normalize(v.actual_berth.as_ref().unwrap())
                .split('#')
                .next()
                .unwrap()
                .into()
        } else {
            String::new()
        };
        if let Some(g) = groups.iter_mut().find(|g| g.0 == b) {
            g.1.push(i)
        } else {
            groups.push((b, vec![i]))
        }
    }
    let planned = groups.into_iter().flat_map(|g| g.1).collect::<Vec<_>>();
    let actual = planned.iter().all(|&i| req.vessels[i].berthed.is_some());
    let max_switch = hours(
        p.0["shifting"]["hours"]
            .as_object()
            .unwrap()
            .values()
            .map(|v| v[0].as_f64().unwrap())
            .fold(0.0, f64::max),
    );
    for v in &req.vessels {
        if let (Some(bt), Some(ut), Some(ab)) = (&v.berthed, &v.unberthed, &v.actual_berth) {
            if parse(bt)? < reference
                && parse(ut)? > reference - max_switch
                && !bs.contains(normalize(ab).split('#').next().unwrap())
            {
                return Err(format!("기준정보에 없는 사용 중 선석: {ab}"));
            }
        }
    }
    let mut available = vec![reference; req.master.berths.len()];
    for (bi, b) in req.master.berths.iter().enumerate() {
        let mut last = None;
        for v in &req.vessels {
            if let (Some(bt), Some(ut), Some(ab)) = (&v.berthed, &v.unberthed, &v.actual_berth) {
                if normalize(ab).split('#').next() == Some(&b.berth)
                    && parse(bt)? < reference
                    && parse(ut)? > reference - max_switch
                {
                    let ut = parse(ut)?;
                    last = Some(last.unwrap_or(ut).max(ut));
                }
            }
        }
        if let Some(t) = last {
            available[bi] = reference.max(t + p.shifting(&b.berth, false)?);
        }
    }
    let ids = req
        .vessels
        .iter()
        .enumerate()
        .map(|(i, v)| (v.id(), i))
        .collect::<BTreeMap<_, _>>();
    let mut fixed = BTreeMap::new();
    for f in &req.fixes {
        let i = *ids
            .get(&f.vessel_id)
            .ok_or_else(|| format!("unknown fix vessel: {}", f.vessel_id))?;
        let b = req
            .master
            .berths
            .iter()
            .position(|b| b.berth == normalize(&f.berth))
            .ok_or("unknown fix berth")?;
        let t = parse(&f.etb)?;
        if !planned.contains(&i)
            || t < reference
            || t - midnight(t) != ((t - midnight(t)) / step) * step
            || !fits(&req.vessels[i], &req.master.berths[b], &req, &p)
            || req.vessels[i].rate(&req.master.berths[b].berth).is_none()
        {
            return Err(format!("invalid fixed ETB/berth: {}", f.vessel_id));
        }
        if fixed.insert(i, (b, t)).is_some() {
            return Err("duplicate fix".into());
        }
    }
    let mut calls: BTreeMap<(String, String, String), Vec<(i64, usize)>> = BTreeMap::new();
    for (i, v) in req.vessels.iter().enumerate() {
        if let Some(s) = &v.stay_seq {
            if s.is_empty() || !s.bytes().all(|b| b.is_ascii_digit()) {
                continue;
            }
            if let Ok(n) = s.parse::<i64>() {
                calls
                    .entry((v.call_sign.clone(), v.entry_year.clone(), v.voyage.clone()))
                    .or_default()
                    .push((n, i));
            }
        }
    }
    let mut prev = BTreeMap::new();
    let mut carried = Vec::new();
    for seq in calls.values_mut() {
        seq.sort();
        for w in seq.windows(2) {
            let (a, b) = (w[0].1, w[1].1);
            if planned.contains(&a) && planned.contains(&b) {
                prev.insert(b, a);
                if req.vessels[b].multi_berth.as_deref() == Some("SAME_JOB_SHIFT") {
                    carried.push(a);
                }
            }
        }
    }
    for i in carried {
        req.vessels[i].demurrage_rate.amount = 0.0;
    }
    let mut latest = planned
        .iter()
        .map(|&i| {
            fixed
                .get(&i)
                .map(|x| x.1)
                .unwrap_or_else(|| parse(&req.vessels[i].eta).unwrap())
        })
        .max()
        .unwrap();
    let mut longest = 0;
    for &i in &planned {
        let v = &req.vessels[i];
        for b in &req.master.berths {
            if fits(v, b, &req, &p) {
                if let Some(r) = v.rate(&b.berth) {
                    longest = longest.max(
                        p.h("after_etb", "etb_to_start_h")
                            + hours(v.qty / r)
                            + p.h("after_etb", "finish_to_etu_h"),
                    );
                }
            }
        }
    }
    for r in &req.requirements {
        if r.kind == "LOAD_FROM" && planned.iter().any(|&i| r.matches(&req.vessels[i])) {
            latest = latest.max(parse(&r.at)? - p.h("after_etb", "etb_to_start_h"));
        }
    }
    let start = available.iter().copied().min().unwrap().div_euclid(step) * step;
    let end = latest.max(*available.iter().min().unwrap())
        + longest.min((p.n("horizon", "max_stay_days") * DAY as f64).round_ties_even() as i64)
        + (p.n("horizon", "tail_days") * DAY as f64).round_ties_even() as i64;
    let slots = (end - start) / step + 1;
    if slots <= 0 || slots > 2_000_000 {
        return Err("invalid/excessive planning horizon".into());
    }
    let mut blocks = Vec::new();
    for b in &req.blocks {
        blocks.push(Span {
            start: parse(&b.start)?,
            end: parse(&b.end)?,
            berths: b
                .berths
                .as_ref()
                .filter(|x| !x.is_empty())
                .map(|v| v.iter().map(|s| normalize(s)).collect()),
            weather: b.kind == "WEATHER",
            whole: false,
        });
    }
    let mut stops = vec![Vec::new(); req.master.berths.len()];
    let mut unberths = stops.clone();
    let min_eta = planned
        .iter()
        .map(|&i| parse(&req.vessels[i].eta).unwrap())
        .min()
        .unwrap()
        - 7 * DAY;
    let max_eta = planned
        .iter()
        .map(|&i| parse(&req.vessels[i].eta).unwrap())
        .max()
        .unwrap()
        + 45 * DAY;
    if !req.typhoons.is_empty()
        && (!p.b("weather", "enabled") || req.weather.as_ref().is_none_or(|v| v.is_empty()))
    {
        return Err("태풍 구간에는 기상 데이터가 필요합니다".into());
    }
    if p.b("weather", "enabled") {
        if let Some(wx) = &req.weather {
            let wx = wx
                .iter()
                .map(|w| Ok((parse(&w.time)?, w)))
                .collect::<Result<Vec<_>>>()?
                .into_iter()
                .filter(|(t, _)| *t >= min_eta && *t < max_eta)
                .collect::<Vec<_>>();
            let ty = req
                .typhoons
                .iter()
                .map(|t| Ok((parse(&t.start)?, parse(&t.end)?)))
                .collect::<Result<Vec<_>>>()?;
            for &(s, e) in &ty {
                if !wx.iter().any(|(t, _)| *t < e && *t + HOUR > s) {
                    return Err("태풍 구간이 예보 범위 밖입니다".into());
                }
            }
            for (b, s) in req.master.berths.iter().enumerate() {
                let group = if s.berth.starts_with("1-")
                    || s.berth.starts_with("2-")
                    || s.berth.starts_with("GAS")
                {
                    "#1~2·GAS"
                } else {
                    "#3~7"
                };
                let threshold = &p.0["weather"]["thresholds_ms"][group];
                let mut st = Vec::new();
                let mut ub = Vec::new();
                for (t, w) in &wx {
                    let hit = w.typhoon || ty.iter().any(|(s, e)| *t < *e && *t + HOUR > *s);
                    let high =
                        w.wind_ms >= threshold[1].as_f64().ok_or("missing wind threshold")? || hit;
                    if high {
                        ub.push((*t, *t + HOUR))
                    }
                    if high
                        || w.wind_ms >= threshold[0].as_f64().unwrap()
                        || w.thunder
                        || w.stagnation
                    {
                        st.push((*t, *t + HOUR))
                    }
                }
                stops[b] = merge(st);
                unberths[b] = merge(ub);
            }
        }
    }
    let mut ctx = Context {
        req,
        p,
        planned,
        start,
        slots,
        step,
        available,
        rows: Vec::new(),
        stops,
        unberths,
        blocks,
        fixed,
        prev,
        actual,
        dropped: Vec::new(),
        tanks: Default::default(),
    };
    build_rows(&mut ctx)?;
    ctx.tanks = crate::tanks::build(&ctx)?;
    Ok(ctx)
}
fn build_rows(ctx: &mut Context) -> Result<()> {
    let p = &ctx.p;
    let wfback = p.h("after_etb", "finish_to_etu_h");
    for &i in &ctx.planned {
        let v = &ctx.req.vessels[i];
        for (bi, b) in ctx.req.master.berths.iter().enumerate() {
            let n = ctx.slots as usize;
            let mut row = CostRow {
                vessel: i,
                berth: bi,
                codes: vec![0; n],
                fee: vec![-1; n],
                fee_c: vec![-1; n],
                etu: vec![-1; n],
                ls: vec![-1; n],
                le: vec![-1; n],
                hose: vec![-1; n],
                dem: vec![-1; n],
                wx: vec![-1; n],
            };
            let rate = v.rate(&b.berth);
            let misfit = !fits(v, b, &ctx.req, p);
            let earliest = parse(&v.eta)? + p.shifting(&b.berth, true)? + p.buffer(v, None)?;
            let hold = ctx
                .req
                .requirements
                .iter()
                .filter(|r| r.kind == "LOAD_FROM" && r.matches(v))
                .map(|r| parse(&r.at).map(|t| t - p.h("after_etb", "etb_to_start_h")))
                .collect::<Result<Vec<_>>>()?
                .into_iter()
                .max();
            if let Some(&(_, t)) = ctx.fixed.get(&i) {
                if hold.is_some_and(|h| t < h) {
                    return Err("고정 접안이 선적 시작 조건 이전입니다".into());
                }
            }
            for s in 0..n {
                let t = ctx.time(s as i64);
                let mut code = if misfit {
                    1
                } else if rate.is_none() {
                    2
                } else if let Some(&(fb, ft)) = ctx.fixed.get(&i) {
                    if fb == bi && ft == t {
                        0
                    } else {
                        7
                    }
                } else if t < earliest {
                    3
                } else if t < ctx.available[bi] {
                    4
                } else if night(v, t, p)? {
                    5
                } else {
                    0
                };
                let mut finish = None;
                let finish_at = || {
                    pump_finish(
                        t + p.h("after_etb", "etb_to_start_h"),
                        hours(v.qty / rate.unwrap()),
                        &ctx.stops[bi],
                        overhead(p),
                    ) + wfback
                };
                if code == 0 && !ctx.fixed.contains_key(&i) {
                    let dr = p.shifting(&b.berth, true)?;
                    if ctx
                        .blocks
                        .iter()
                        .any(|x| x.applies(&b.berth) && x.start <= t && t < x.end + dr)
                    {
                        code = 6;
                    } else if ctx.unberths[bi].iter().any(|&(s, e)| {
                        s <= t && t < e + dr || t < e && s < *finish.get_or_insert_with(finish_at)
                    }) {
                        code = 8;
                    }
                    if code == 0 {
                        for (&j, &(bj, tj)) in &ctx.fixed {
                            if j == i {
                                continue;
                            }
                            let fv = ctx.v(j);
                            let fb = ctx.berth(bj);
                            let fj = pump_finish(
                                tj + p.h("after_etb", "etb_to_start_h"),
                                hours(fv.qty / fv.rate(fb).unwrap()),
                                &ctx.stops[bj],
                                overhead(p),
                            ) + wfback;
                            let ft = *finish.get_or_insert_with(finish_at);
                            if bj == bi {
                                let sw = p.shifting(&b.berth, false)?;
                                if !(t >= fj + sw + p.buffer(fv, Some(fb))?
                                    || ft + sw + p.buffer(v, Some(&b.berth))? < tj)
                                {
                                    code = 7;
                                    break;
                                }
                            } else {
                                let cargo =
                                    p.groups("same_cargo_groups").iter().any(|g| {
                                        g.contains(&b.berth) && g.contains(&fb.to_string())
                                    }) && v.cargo_group == fv.cargo_group;
                                let pair =
                                    p.groups("simultaneous_pairs").iter().any(|g| {
                                        g.contains(&b.berth) && g.contains(&fb.to_string())
                                    }) && !(v.grt <= p.n("berth_rules", "simultaneous_small_grt")
                                        && fv.grt <= p.n("berth_rules", "simultaneous_small_grt"));
                                if (cargo || pair) && t < fj - wfback && tj < ft - wfback {
                                    code = 7;
                                    break;
                                }
                            }
                        }
                    }
                }
                if code == 0 && hold.is_some_and(|h| t < h) {
                    code = 9;
                }
                row.codes[s] = code;
                if code == 0 {
                    let a = after(v, &b.berth, t, &ctx.stops[bi], &ctx.blocks, p)?;
                    row.fee[s] = round(a.fee);
                    row.fee_c[s] = a.cents;
                    row.etu[s] = ceil_div(a.etu - ctx.start, MIN);
                    row.ls[s] = ceil_div(a.ls - ctx.start, MIN);
                    row.le[s] = ceil_div(a.le - ctx.start, MIN);
                    row.hose[s] = ceil_div(a.hose - ctx.start, MIN);
                    row.dem[s] = a.dem / MIN;
                    row.wx[s] = a.wx / MIN;
                }
            }
            ctx.rows.push(row);
        }
    }
    for &i in &ctx.planned {
        if !ctx
            .rows
            .iter()
            .any(|r| r.vessel == i && r.fee.iter().any(|&x| x >= 0))
        {
            ctx.dropped.push(ctx.v(i).id());
            if ctx.fixed.contains_key(&i) {
                return Err("고정 선박을 배정할 수 없습니다".into());
            }
        }
    }
    ctx.dropped.sort();
    for (&i, &(b, t)) in &ctx.fixed {
        let r = ctx
            .rows
            .iter()
            .find(|r| r.vessel == i && r.berth == b)
            .unwrap();
        let e = ctx.start + r.etu[((t - ctx.start) / ctx.step) as usize] * MIN;
        for (&j, &(bb, tt)) in &ctx.fixed {
            if i != j && b == bb && t <= tt && tt < e + ctx.sw(r)? {
                return Err("고정 선박이 같은 부두에서 겹칩니다".into());
            }
        }
    }
    Ok(())
}
