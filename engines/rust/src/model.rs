//! Native Rust construction of the existing CP-SAT formulation and solve phases.
use crate::{
    costs::done, native::Native, prepare::Context, proto::constraint_proto::Constraint as C,
    proto::*, time::*, Result,
};
use prost::Message;
use serde::Serialize;
use std::{
    collections::{BTreeMap, BTreeSet},
    time::Instant,
};
const INF: i64 = i64::MAX;

#[derive(Clone, Default, Debug)]
pub struct E {
    pub terms: BTreeMap<i32, i64>,
    pub offset: i64,
}
impl From<i32> for E {
    fn from(v: i32) -> Self {
        Self {
            terms: BTreeMap::from([(v, 1)]),
            offset: 0,
        }
    }
}
impl E {
    pub fn constant(x: i64) -> Self {
        Self {
            terms: BTreeMap::new(),
            offset: x,
        }
    }
    pub fn plus(mut self, o: impl Into<E>) -> Self {
        let o = o.into();
        self.offset += o.offset;
        for (v, c) in o.terms {
            *self.terms.entry(v).or_default() += c;
        }
        self.terms.retain(|_, c| *c != 0);
        self
    }
    pub fn offset_by(self, x: i64) -> Self {
        self.plus(Self::constant(x))
    }
    pub fn times(mut self, c: i64) -> Self {
        self.offset *= c;
        for v in self.terms.values_mut() {
            *v *= c
        }
        self.terms.retain(|_, c| *c != 0);
        self
    }
    pub fn minus(self, o: impl Into<E>) -> Self {
        self.plus(o.into().times(-1))
    }
    fn proto(&self) -> LinearExpressionProto {
        LinearExpressionProto {
            vars: self.terms.keys().copied().collect(),
            coeffs: self.terms.values().copied().collect(),
            offset: self.offset,
        }
    }
    fn eval(&self, r: &CpSolverResponse) -> i64 {
        self.offset
            + self
                .terms
                .iter()
                .map(|(&v, &c)| r.solution[v as usize] * c)
                .sum::<i64>()
    }
}
#[derive(Default)]
pub struct Builder {
    pub proto: CpModelProto,
    truth: Option<i32>,
}
impl Builder {
    pub fn new() -> Self {
        Self {
            proto: Default::default(),
            truth: None,
        }
    }
    pub fn var(&mut self, name: impl Into<String>, lo: i64, hi: i64) -> i32 {
        self.domain(name, vec![lo, hi])
    }
    pub fn domain(&mut self, name: impl Into<String>, domain: Vec<i64>) -> i32 {
        let i = self.proto.variables.len() as i32;
        self.proto.variables.push(IntegerVariableProto {
            name: name.into(),
            domain,
        });
        i
    }
    pub fn bool(&mut self, name: impl Into<String>) -> i32 {
        self.var(name, 0, 1)
    }
    pub fn truth(&mut self) -> i32 {
        if let Some(t) = self.truth {
            t
        } else {
            let t = self.var("", 1, 1);
            self.truth = Some(t);
            t
        }
    }
    fn ct(&mut self, c: C, ifs: &[i32], name: String) -> i32 {
        let i = self.proto.constraints.len() as i32;
        self.proto.constraints.push(ConstraintProto {
            name,
            enforcement_literal: ifs.to_vec(),
            constraint: Some(c),
        });
        i
    }
    pub fn linear(&mut self, e: E, mut domain: Vec<i64>, ifs: &[i32]) {
        for b in &mut domain {
            if *b != i64::MIN && *b != i64::MAX {
                *b -= e.offset;
            }
        }
        self.ct(
            C::Linear(LinearConstraintProto {
                vars: e.terms.keys().copied().collect(),
                coeffs: e.terms.values().copied().collect(),
                domain,
            }),
            ifs,
            String::new(),
        );
    }
    pub fn eq(&mut self, a: impl Into<E>, b: impl Into<E>, ifs: &[i32]) {
        self.linear(a.into().minus(b), vec![0, 0], ifs)
    }
    pub fn ge(&mut self, a: impl Into<E>, b: impl Into<E>, ifs: &[i32]) {
        self.linear(a.into().minus(b), vec![0, INF], ifs)
    }
    pub fn le(&mut self, a: impl Into<E>, b: impl Into<E>, ifs: &[i32]) {
        self.ge(b, a, ifs)
    }
    pub fn ne(&mut self, a: impl Into<E>, b: impl Into<E>, ifs: &[i32]) {
        self.linear(a.into().minus(b), vec![i64::MIN, -1, 1, i64::MAX], ifs)
    }
    pub fn or(&mut self, l: Vec<i32>, ifs: &[i32]) {
        self.ct(
            C::BoolOr(BoolArgumentProto { literals: l }),
            ifs,
            String::new(),
        );
    }
    pub fn and(&mut self, l: Vec<i32>, ifs: &[i32]) {
        self.ct(
            C::BoolAnd(BoolArgumentProto { literals: l }),
            ifs,
            String::new(),
        );
    }
    pub fn implication(&mut self, a: i32, b: i32) {
        self.and(vec![b], &[a])
    }
    pub fn one(&mut self, l: Vec<i32>) {
        self.ct(
            C::ExactlyOne(BoolArgumentProto { literals: l }),
            &[],
            String::new(),
        );
    }
    pub fn interval(&mut self, start: E, size: E, end: E, present: i32, name: String) -> i32 {
        self.ct(
            C::Interval(IntervalConstraintProto {
                start: Some(start.proto()),
                size: Some(size.proto()),
                end: Some(end.proto()),
            }),
            &[present],
            name,
        )
    }
    pub fn no_overlap(&mut self, intervals: Vec<i32>) {
        self.ct(
            C::NoOverlap(NoOverlapConstraintProto { intervals }),
            &[],
            String::new(),
        );
    }
    pub fn reservoir(&mut self, events: Vec<(E, i64, i32)>, lo: i64, hi: i64) {
        self.ct(
            C::Reservoir(ReservoirConstraintProto {
                min_level: lo,
                max_level: hi,
                time_exprs: events.iter().map(|x| x.0.proto()).collect(),
                level_changes: events.iter().map(|x| E::constant(x.1).proto()).collect(),
                active_literals: events.iter().map(|x| x.2).collect(),
            }),
            &[],
            String::new(),
        );
    }
    pub fn objective(&mut self, e: E) {
        self.proto.objective = Some(CpObjectiveProto {
            vars: e.terms.keys().copied().collect(),
            coeffs: e.terms.values().copied().collect(),
            offset: e.offset as f64,
            scaling_factor: 1.0,
            ..Default::default()
        });
    }
}
pub fn not(v: i32) -> i32 {
    -v - 1
}
fn sum(v: impl IntoIterator<Item = E>) -> E {
    v.into_iter().fold(E::default(), |a, b| a.plus(b))
}

fn split(run: &[i64], etu: &[i64], fee: &[i64], tol: i64, out: &mut Vec<[i64; 6]>) {
    let a = run[0];
    let b = run[run.len() - 1];
    if a == b {
        out.push([a, a, etu[a as usize], 0, fee[a as usize], fee[a as usize]]);
        return;
    }
    let err = |t: i64| {
        (fee[t as usize] as f64
            - (fee[a as usize] as f64
                + ((fee[b as usize] - fee[a as usize]) * (t - a)) as f64 / (b - a) as f64))
            .abs()
    };
    let mut worst = 0;
    for i in 1..run.len() {
        if err(run[i]) > err(run[worst]) {
            worst = i;
        }
    }
    if err(run[worst]) <= tol as f64 {
        out.push([
            a,
            b,
            etu[a as usize],
            etu[run[1] as usize] - etu[a as usize],
            fee[a as usize],
            fee[b as usize],
        ]);
    } else {
        let i = worst.clamp(1, run.len() - 1);
        split(&run[..i], etu, fee, tol, out);
        split(&run[i..], etu, fee, tol, out);
    }
}
pub fn segments(slots: &[i64], etu: &[i64], fee: &[i64], tol: i64) -> Vec<[i64; 6]> {
    let (mut out, mut k) = (Vec::new(), 0);
    while k < slots.len() {
        let a = k;
        let mut b = k;
        while b + 1 < slots.len() && slots[b + 1] == slots[b] + 1 {
            let de = etu[slots[b + 1] as usize] - etu[slots[b] as usize];
            if de != 0 && de != 1 {
                break;
            }
            if b > a
                && (de != etu[slots[a + 1] as usize] - etu[slots[a] as usize]
                    || ((fee[slots[b + 1] as usize] - fee[slots[b] as usize])
                        - (fee[slots[b] as usize] - fee[slots[b - 1] as usize]))
                        .abs()
                        > tol)
            {
                break;
            }
            b += 1;
        }
        split(&slots[a..=b], etu, fee, tol, &mut out);
        k = b + 1;
    }
    out
}

#[derive(Clone, Debug)]
struct Pair {
    row: usize,
    u: i32,
    s: i32,
    e: i32,
    sw: i64,
    etu: Vec<i64>,
    wins: Vec<(i64, i64)>,
    d_occ: i64,
    d_work: i64,
}
#[derive(Clone, Copy, Debug, PartialEq)]
enum Kind {
    Occ,
    Work,
    Seq,
}
#[derive(Clone, Default, Debug, Serialize)]
pub struct Solution {
    pub status: String,
    pub placed: BTreeMap<usize, i64>,
    pub wall: f64,
    pub bound: Option<i64>,
    pub model_fee: Option<i64>,
    pub waits: Option<usize>,
    pub tank_violation: BTreeMap<usize, (i64, i64)>,
    pub shortfall: i64,
}
pub struct Model<'a> {
    pub c: &'a Context,
    pub b: Builder,
    pairs: Vec<Pair>,
    rivals: Vec<Vec<(usize, Kind)>>,
    tank_wait: bool,
    tank_soft: bool,
    req_soft: bool,
    fee: E,
    starts: E,
    w_fee: i64,
    work_fwd: i64,
    work_back: i64,
    seq_gap: i64,
    tank_viol: E,
    shorts: Vec<E>,
    overs: Vec<E>,
    req_short: E,
    fee_stop: bool,
    pub native_calls: usize,
    pub deterministic: Option<f64>,
    pub seed: Option<i32>,
    pub disable_fee_callback: bool,
}
impl<'a> Model<'a> {
    pub fn new(c: &'a Context, with_tanks: bool, tank_soft: bool, req_soft: bool) -> Result<Self> {
        let mut b = Builder::new();
        let tol = c.p.i("solver", "fee_tol_cents");
        let work_fwd = ceil_div(c.p.h("after_etb", "etb_to_start_h"), c.step);
        let work_back = ceil_div(c.p.h("after_etb", "finish_to_etu_h"), c.step);
        let seq_gap = ceil_div(c.p.h("shifting", "same_vessel_gap_h"), c.step);
        let mut pairs = Vec::new();
        let mut occ = Vec::new();
        let mut work = Vec::new();
        let (mut fees, mut starts) = (Vec::new(), Vec::new());
        for (ri, r) in c.rows.iter().enumerate() {
            let slots = r.slots();
            if slots.is_empty() {
                continue;
            }
            let v = c.v(r.vessel);
            let berth = c.berth(r.berth);
            let mut wins = Vec::new();
            let mut a = slots[0];
            for (k, &s) in slots.iter().enumerate() {
                if k + 1 == slots.len() || slots[k + 1] != s + 1 {
                    wins.push((a, s));
                    if k + 1 < slots.len() {
                        a = slots[k + 1];
                    }
                }
            }
            let etu = r
                .etu
                .iter()
                .map(|&x| ceil_div(x, c.step / MIN))
                .collect::<Vec<_>>();
            let sw = ceil_div(c.sw(r)?, c.step);
            let d_occ = slots
                .iter()
                .map(|&s| etu[s as usize] + sw - s)
                .max()
                .unwrap();
            let d_work = slots
                .iter()
                .map(|&s| etu[s as usize] - work_back - s)
                .max()
                .unwrap();
            let u = b.bool(format!("use[{},{}]", v.id(), berth));
            let s = b.domain(
                format!("start[{},{}]", v.id(), berth),
                wins.iter().flat_map(|&(a, b)| [a, b]).collect(),
            );
            let e = b.var(
                format!("etu[{},{}]", v.id(), berth),
                slots.iter().map(|&s| etu[s as usize]).min().unwrap(),
                slots.iter().map(|&s| etu[s as usize]).max().unwrap(),
            );
            let fee = b.var(
                format!("fee[{},{}]", v.id(), berth),
                0,
                slots.iter().map(|&s| r.fee_c[s as usize]).max().unwrap() + tol,
            );
            b.eq(fee, E::constant(0), &[not(u)]);
            let mut zs = Vec::new();
            for [a, bb, ea, de, fa, fb] in segments(&slots, &etu, &r.fee_c, tol) {
                let z = b.bool(format!("seg[{},{},{}]", v.id(), berth, a));
                b.ge(s, E::constant(a), &[z]);
                b.le(s, E::constant(bb), &[z]);
                b.eq(e, E::from(s).times(de).offset_by(ea - de * a), &[z]);
                if a == bb {
                    b.eq(fee, E::constant(fa), &[z]);
                } else {
                    b.ge(
                        E::from(fee).times(bb - a),
                        E::from(s)
                            .offset_by(-a)
                            .times(fb - fa)
                            .offset_by((fa - tol) * (bb - a)),
                        &[z],
                    );
                    b.le(
                        E::from(fee).times(bb - a),
                        E::from(s)
                            .offset_by(-a)
                            .times(fb - fa)
                            .offset_by((fa + tol) * (bb - a)),
                        &[z],
                    );
                }
                zs.push(E::from(z));
            }
            b.eq(sum(zs), u, &[]);
            fees.push(E::from(fee));
            let used = b.var(format!("ustart[{},{}]", v.id(), berth), 0, c.slots);
            b.eq(used, s, &[u]);
            b.eq(used, E::constant(0), &[not(u)]);
            starts.push(E::from(used));
            let size = b.var(format!("occsize[{},{}]", v.id(), berth), 1, d_occ);
            b.eq(size, E::from(e).offset_by(sw).minus(s), &[u]);
            occ.push(b.interval(
                E::from(s),
                E::from(size),
                E::from(e).offset_by(sw),
                u,
                format!("occ[{},{}]", v.id(), berth),
            ));
            let size = b.var(format!("worksize[{},{}]", v.id(), berth), 1, d_work.max(1));
            b.eq(size, E::from(e).offset_by(-work_back).minus(s), &[u]);
            work.push(b.interval(
                E::from(s),
                E::from(size),
                E::from(e).offset_by(-work_back),
                u,
                format!("work[{},{}]", v.id(), berth),
            ));
            pairs.push(Pair {
                row: ri,
                u,
                s,
                e,
                sw,
                etu,
                wins,
                d_occ,
                d_work,
            });
        }
        let vids = pairs
            .iter()
            .map(|p| c.rows[p.row].vessel)
            .collect::<BTreeSet<_>>();
        let mut ordered = vids.iter().copied().collect::<Vec<_>>();
        ordered.sort_by_key(|&i| c.v(i).id());
        for vid in ordered {
            b.one(
                pairs
                    .iter()
                    .filter(|p| c.rows[p.row].vessel == vid)
                    .map(|p| p.u)
                    .collect(),
            );
        }
        for bi in 0..c.req.master.berths.len() {
            let ivs = pairs
                .iter()
                .enumerate()
                .filter(|(_, p)| c.rows[p.row].berth == bi)
                .map(|(i, _)| occ[i])
                .collect::<Vec<_>>();
            if ivs.len() > 1 {
                b.no_overlap(ivs)
            }
        }
        for group in c.p.groups("same_cargo_groups") {
            let mut cargo: Vec<(String, Vec<i32>)> = Vec::new();
            for (i, p) in pairs.iter().enumerate() {
                let r = &c.rows[p.row];
                if group.contains(&c.berth(r.berth).to_string()) {
                    let name = &c.v(r.vessel).cargo_group;
                    if let Some((_, v)) = cargo.iter_mut().find(|(n, _)| n == name) {
                        v.push(work[i])
                    } else {
                        cargo.push((name.clone(), vec![work[i]]));
                    }
                }
            }
            for (_, ivs) in cargo {
                if ivs.len() > 1 {
                    b.no_overlap(ivs)
                }
            }
        }
        for group in c.p.groups("simultaneous_pairs") {
            for (i, p) in pairs.iter().enumerate() {
                let r = &c.rows[p.row];
                if !group.contains(&c.berth(r.berth).to_string()) {
                    continue;
                }
                for (j, q) in pairs.iter().enumerate().skip(i + 1) {
                    let z = &c.rows[q.row];
                    if r.vessel != z.vessel
                        && r.berth != z.berth
                        && group.contains(&c.berth(z.berth).to_string())
                        && !(c.v(r.vessel).grt <= c.p.n("berth_rules", "simultaneous_small_grt")
                            && c.v(z.vessel).grt <= c.p.n("berth_rules", "simultaneous_small_grt"))
                    {
                        b.no_overlap(vec![work[i], work[j]]);
                    }
                }
            }
        }
        for (&next, &prev) in &c.prev {
            for a in &pairs {
                if c.rows[a.row].vessel != prev {
                    continue;
                }
                for z in &pairs {
                    if c.rows[z.row].vessel == next {
                        b.ge(z.s, E::from(a.e).offset_by(seq_gap), &[a.u, z.u]);
                    }
                }
            }
        }
        let w_move = c.slots * vids.len() as i64 + 1;
        let w_fee = w_move * (vids.len() as i64 + 1);
        let mut m = Self {
            c,
            b,
            pairs,
            rivals: Vec::new(),
            tank_wait: with_tanks,
            tank_soft: with_tanks && tank_soft,
            req_soft,
            fee: sum(fees),
            starts: sum(starts),
            w_fee,
            work_fwd,
            work_back,
            seq_gap,
            tank_viol: E::default(),
            shorts: Vec::new(),
            overs: Vec::new(),
            req_short: E::default(),
            fee_stop: true,
            native_calls: 0,
            deterministic: None,
            seed: None,
            disable_fee_callback: false,
        };
        m.rivals = (0..m.pairs.len()).map(|i| m.rivals_for(i)).collect();
        m.add_no_wait();
        if with_tanks {
            m.add_tanks()?;
        }
        m.add_requirements()?;
        m.cheapest();
        Ok(m)
    }
    fn end_expr(&self, i: usize, k: Kind) -> E {
        let p = &self.pairs[i];
        E::from(p.e).offset_by(match k {
            Kind::Occ => p.sw,
            Kind::Work => -self.work_back,
            Kind::Seq => self.seq_gap,
        })
    }
    fn end_at(&self, i: usize, t: i64, k: Kind) -> i64 {
        let p = &self.pairs[i];
        p.etu[t as usize]
            + match k {
                Kind::Occ => p.sw,
                Kind::Work => -self.work_back,
                Kind::Seq => self.seq_gap,
            }
    }
    fn rivals_for(&self, i: usize) -> Vec<(usize, Kind)> {
        let p = &self.c.rows[self.pairs[i].row];
        let cargo_groups = self.c.p.groups("same_cargo_groups");
        let paired_groups = self.c.p.groups("simultaneous_pairs");
        let small = self.c.p.n("berth_rules", "simultaneous_small_grt");
        let mut out = Vec::new();
        for (j, pair) in self.pairs.iter().enumerate() {
            let q = &self.c.rows[pair.row];
            if p.vessel == q.vessel {
                continue;
            }
            let shared = |groups: &Vec<Vec<String>>| {
                groups.iter().any(|g| {
                    g.iter().any(|b| b == self.c.berth(p.berth))
                        && g.iter().any(|b| b == self.c.berth(q.berth))
                })
            };
            let cargo = shared(&cargo_groups)
                && self.c.v(p.vessel).cargo_group == self.c.v(q.vessel).cargo_group;
            let paired = shared(&paired_groups)
                && !(self.c.v(p.vessel).grt <= small && self.c.v(q.vessel).grt <= small);
            let kind = if self.c.prev.get(&p.vessel) == Some(&q.vessel) {
                Some(Kind::Seq)
            } else if p.berth == q.berth {
                Some(Kind::Occ)
            } else if cargo || paired {
                Some(Kind::Work)
            } else {
                None
            };
            if let Some(k) = kind {
                out.push((j, k));
            }
        }
        out
    }
    fn add_no_wait(&mut self) {
        for i in 0..self.pairs.len() {
            let p = self.pairs[i].clone();
            let first = self.b.bool(format!("first[{i}]"));
            self.b.eq(p.s, E::constant(p.wins[0].0), &[first]);
            self.b.ge(p.s, E::constant(p.wins[0].0 + 1), &[not(first)]);
            let tank_wait = if self.tank_wait {
                vec![self.b.bool(format!("tankwait[{i}]"))]
            } else {
                vec![]
            };
            if self.rivals[i].is_empty() {
                let mut l = vec![first];
                l.extend(tank_wait);
                self.b.or(l, &[p.u]);
                continue;
            }
            let prev = self
                .b
                .var(format!("prev[{i}]"), p.wins[0].0, p.wins.last().unwrap().1);
            let mut at = Vec::new();
            for w in p.wins.windows(2) {
                let a = w[1].0;
                let z = self.b.bool(format!("winstart[{i},{a}]"));
                self.b.eq(p.s, E::constant(a), &[z]);
                self.b.ne(p.s, E::constant(a), &[not(z)]);
                self.b.eq(prev, E::constant(w[0].1), &[z]);
                at.push(z);
            }
            let inner = self.b.bool(format!("inner[{i}]"));
            let mut l = vec![not(first)];
            l.extend(at.iter().copied().map(not));
            self.b.and(l, &[inner]);
            let mut l = vec![first];
            l.extend(at);
            self.b.or(l, &[not(inner)]);
            self.b.eq(prev, E::from(p.s).offset_by(-1), &[inner]);
            let mut blocks = Vec::new();
            for &(j, k) in &self.rivals[i] {
                let q = &self.pairs[j];
                let z = self.b.bool(format!("block[{i},{j}]"));
                self.b.implication(z, q.u);
                if k != Kind::Seq {
                    self.b.le(
                        q.s,
                        E::from(prev)
                            .offset_by(if k == Kind::Occ { p.d_occ } else { p.d_work } - 1),
                        &[z],
                    );
                }
                self.b.le(prev, self.end_expr(j, k).offset_by(-1), &[z]);
                blocks.push(z);
            }
            blocks.extend(tank_wait);
            self.b.or(blocks, &[p.u, not(first)]);
        }
    }
    fn active(
        &mut self,
        t: E,
        u: i32,
        lo: i64,
        hi: i64,
        cache: &mut BTreeMap<String, i32>,
    ) -> Option<i32> {
        let until = self.c.tanks.judge * HOUR / self.c.step;
        if self.c.tanks.judge >= self.c.tanks.hours || hi <= until {
            return Some(u);
        }
        if lo > until {
            return None;
        }
        let key = format!("{:?}", t);
        let inside = if let Some(&b) = cache.get(&key) {
            b
        } else {
            let b = self.b.bool(format!("tankin[{}]", cache.len()));
            self.b.le(t.clone(), E::constant(until), &[b]);
            self.b.ge(t.clone(), E::constant(until + 1), &[not(b)]);
            cache.insert(key, b);
            b
        };
        let a = self
            .b
            .bool(format!("tankact[{}]", self.b.proto.variables.len()));
        self.b.and(vec![u, inside], &[a]);
        self.b.or(vec![not(u), not(inside), a], &[]);
        Some(a)
    }
    fn add_tanks(&mut self) -> Result<()> {
        let mut cache = BTreeMap::new();
        let truth = self.b.truth();
        for ti in 0..self.c.tanks.tanks.len() {
            let tank = &self.c.tanks.tanks[ti];
            let mut hi = Vec::new();
            let mut lo = Vec::new();
            for h in 0..self.c.tanks.hours.min(self.c.tanks.judge) {
                let change = round(tank.cum((h + 1) as f64)) - round(tank.cum(h as f64));
                if change == 0 {
                    continue;
                }
                let early = h * HOUR / self.c.step;
                let late = (h + 1) * HOUR / self.c.step;
                hi.push((
                    E::constant(if change > 0 { early } else { late }),
                    change,
                    truth,
                ));
                lo.push((
                    E::constant(if change > 0 { late } else { early }),
                    change,
                    truth,
                ));
            }
            for i in 0..self.pairs.len() {
                let pair = self.pairs[i].clone();
                let row = &self.c.rows[pair.row];
                let f = &self.c.tanks.flows[&row.vessel];
                if f.tank != ti {
                    continue;
                }
                let s0 = pair.wins[0].0;
                let s1 = pair.wins.last().unwrap().1;
                let slots = self.c.rows[pair.row].slots();
                let e0 = slots.iter().map(|&s| pair.etu[s as usize]).min().unwrap();
                let e1 = slots.iter().map(|&s| pair.etu[s as usize]).max().unwrap();
                let ws = E::from(pair.s).offset_by(self.work_fwd);
                let wf = E::from(pair.e).offset_by(-self.work_back);
                let change = f.sign * f.qty;
                let (a, ba, z, bz) = if f.sign > 0 {
                    (
                        ws,
                        (s0 + self.work_fwd, s1 + self.work_fwd),
                        wf,
                        (e0 - self.work_back, e1 - self.work_back),
                    )
                } else {
                    (
                        wf,
                        (e0 - self.work_back, e1 - self.work_back),
                        ws,
                        (s0 + self.work_fwd, s1 + self.work_fwd),
                    )
                };
                if let Some(active) = self.active(a.clone(), pair.u, ba.0, ba.1, &mut cache) {
                    hi.push((a, change, active))
                }
                if let Some(active) = self.active(z.clone(), pair.u, bz.0, bz.1, &mut cache) {
                    lo.push((z, change, active))
                }
            }
            let big = tank.capacity + hi.iter().map(|v| v.1.abs()).sum::<i64>();
            let dl = (tank.lo - tank.initial).max(0);
            let dh = (tank.initial - tank.hi).max(0);
            let (mut short, mut over) = (E::default(), E::default());
            if self.tank_soft {
                let unit = self.c.p.i("tank", "slack_unit_t");
                let mut size = unit;
                while size / 2 <= big {
                    let a = self.b.bool(format!("short[{ti},{size}]"));
                    let b = self.b.bool(format!("over[{ti},{size}]"));
                    lo.push((E::constant(0), size, a));
                    hi.push((E::constant(0), -size, b));
                    short = short.plus(E::from(a).times(size));
                    over = over.plus(E::from(b).times(size));
                    size *= 2;
                }
                self.b.le(
                    short.clone(),
                    E::constant(units((tank.lo - dl).max(0), unit) + unit),
                    &[],
                );
                self.b.le(
                    over.clone(),
                    E::constant(units((tank.capacity - tank.hi - dh).max(0), unit) + unit),
                    &[],
                );
                self.tank_viol = self
                    .tank_viol
                    .clone()
                    .plus(short.clone())
                    .plus(over.clone())
                    .offset_by(dl + dh);
            } else if dl != 0 || dh != 0 {
                self.b.or(vec![], &[])
            }
            self.shorts.push(short);
            self.overs.push(over);
            self.b.reservoir(hi, -3 * big, tank.hi - tank.initial + dh);
            self.b.reservoir(lo, tank.lo - tank.initial - dl, 3 * big);
        }
        Ok(())
    }
    fn amount(&self, p: usize, k: usize, s: i64) -> Result<i64> {
        let pair = &self.pairs[p];
        let row = &self.c.rows[pair.row];
        Ok(done(
            round(self.c.v(row.vessel).qty),
            self.c.time(s + self.work_fwd),
            self.c.time(pair.etu[s as usize] - self.work_back),
            parse(&self.c.req.requirements[k].at)?,
            &self.c.stops[row.berth],
            &self.c.p,
        ))
    }
    fn add_requirements(&mut self) -> Result<()> {
        for k in 0..self.c.req.requirements.len() {
            let r = &self.c.req.requirements[k];
            if r.kind == "LOAD_FROM" {
                continue;
            }
            let need = r.qty().ceil() as i64;
            let mut terms = Vec::new();
            for i in 0..self.pairs.len() {
                let p = self.pairs[i].clone();
                let row = &self.c.rows[p.row];
                if !r.matches(self.c.v(row.vessel)) {
                    continue;
                }
                let slots = row.slots();
                let mut amounts = BTreeMap::new();
                for &s in &slots {
                    amounts.insert(s, self.amount(i, k, s)?);
                }
                let values = amounts.values().copied().collect::<BTreeSet<_>>();
                if values == BTreeSet::from([0]) {
                    continue;
                }
                if values.len() == 1 {
                    terms.push(E::from(p.u).times(*values.first().unwrap()));
                    continue;
                }
                let a = slots[0];
                let z = *slots.last().unwrap();
                let top = *values.last().unwrap();
                let idx = self.b.var(format!("reqidx[{k},{i}]"), 0, z - a);
                self.b.eq(idx, E::from(p.s).offset_by(-a), &[]);
                let got = self.b.var(format!("reqgot[{k},{i}]"), 0, top);
                self.b.ct(
                    C::Element(ElementConstraintProto {
                        linear_index: Some(E::from(idx).proto()),
                        linear_target: Some(E::from(got).proto()),
                        exprs: (a..=z)
                            .map(|s| E::constant(*amounts.get(&s).unwrap_or(&0)).proto())
                            .collect(),
                        ..Default::default()
                    }),
                    &[],
                    String::new(),
                );
                let used = self.b.var(format!("reqused[{k},{i}]"), 0, top);
                self.b.eq(used, got, &[p.u]);
                self.b.eq(used, E::constant(0), &[not(p.u)]);
                terms.push(E::from(used));
            }
            let short = self.b.var(format!("reqshort[{k}]"), 0, need);
            self.b.ge(sum(terms).plus(short), E::constant(need), &[]);
            if !self.req_soft {
                self.b.eq(short, E::constant(0), &[])
            }
            self.req_short = self.req_short.clone().plus(short);
        }
        Ok(())
    }
    pub fn cheapest(&mut self) {
        self.b
            .objective(self.fee.clone().times(self.w_fee).plus(self.starts.clone()));
        self.fee_stop = true;
    }
    pub fn hint(&mut self, placed: &BTreeMap<usize, i64>) {
        let mut hint = PartialVariableAssignment::default();
        for p in &self.pairs {
            let chosen = placed.get(&p.row);
            let vid = self.c.rows[p.row].vessel;
            let used = placed
                .keys()
                .any(|&ri| self.c.rows[ri].vessel == vid && ri == p.row);
            hint.vars.push(p.u);
            hint.values.push(i64::from(used));
            if let Some(&s) = chosen {
                hint.vars.push(p.s);
                hint.values.push(s.min(self.c.slots - 1));
            }
        }
        self.b.proto.solution_hint = Some(hint);
    }
    fn raw(&mut self, native: &Native, seconds: f64) -> Result<Solution> {
        let params = SatParameters {
            max_time_in_seconds: Some(seconds),
            num_workers: Some(self.c.p.i("solver", "workers") as i32),
            random_seed: self.seed,
            max_deterministic_time: self.deterministic,
            ..Default::default()
        };
        let t = Instant::now();
        let response = native.solve(
            &self.b.proto,
            &params,
            if self.fee_stop && !self.disable_fee_callback {
                self.w_fee
            } else {
                0
            },
        )?;
        self.native_calls += 1;
        let wall = t.elapsed().as_secs_f64();
        if response.status == CpSolverStatus::ModelInvalid as i32 {
            return Err(format!(
                "invalid Rust CP-SAT model: {}",
                response.solution_info
            ));
        }
        let mut out = Solution {
            status: match CpSolverStatus::try_from(response.status)
                .unwrap_or(CpSolverStatus::Unknown)
            {
                CpSolverStatus::Optimal => "OPTIMAL",
                CpSolverStatus::Feasible => "FEASIBLE",
                CpSolverStatus::Infeasible => "INFEASIBLE",
                _ => "UNKNOWN",
            }
            .into(),
            wall,
            ..Default::default()
        };
        if response.status == CpSolverStatus::Feasible as i32
            || response.status == CpSolverStatus::Optimal as i32
        {
            if self.fee_stop
                && response.best_objective_bound
                    > ((round(response.objective_value) / self.w_fee) * self.w_fee - 1) as f64
            {
                out.status = "OPTIMAL".into();
            }
            out.model_fee = Some(self.fee.eval(&response));
            out.bound = Some((response.best_objective_bound / self.w_fee as f64).floor() as i64);
            for p in &self.pairs {
                if response.solution[p.u as usize] != 0 {
                    out.placed.insert(p.row, response.solution[p.s as usize]);
                }
            }
        }
        Ok(out)
    }
    fn earlier(&self, i: usize, placed: &BTreeMap<usize, i64>) -> Option<i64> {
        let pair = &self.pairs[i];
        let &s = placed.get(&pair.row)?;
        let row = &self.c.rows[pair.row];
        let tank = if self.tank_wait {
            Some(self.c.tanks.flows[&row.vessel].tank)
        } else {
            None
        };
        let now = tank.map(|k| self.violation(k, placed));
        for t in row.slots() {
            if t >= s {
                return None;
            }
            let blocked = self.rivals[i].iter().any(|&(j, k)| {
                let q = &self.pairs[j];
                placed.get(&q.row).is_some_and(|&qs| {
                    (k == Kind::Seq || qs < self.end_at(i, t, k)) && t < self.end_at(j, qs, k)
                })
            });
            if blocked {
                continue;
            }
            if let Some(k) = tank {
                let mut moved = placed.clone();
                moved.insert(pair.row, t);
                let v = self.violation(k, &moved);
                let old = now.unwrap();
                if v.0 > old.0 || v.1 > old.1 {
                    continue;
                }
            }
            return Some(t);
        }
        None
    }
    fn gaps(&self, s: &Solution) -> Vec<(usize, i64)> {
        self.pairs
            .iter()
            .enumerate()
            .filter_map(|(i, p)| {
                if s.placed.contains_key(&p.row) {
                    self.earlier(i, &s.placed).map(|t| (i, t))
                } else {
                    None
                }
            })
            .collect()
    }
    pub fn violation(&self, ti: usize, placed: &BTreeMap<usize, i64>) -> (i64, i64) {
        let tank = &self.c.tanks.tanks[ti];
        let until = self.c.tanks.judge * HOUR / self.c.step;
        let (mut hi, mut lo) = (Vec::new(), Vec::new());
        for h in 0..self.c.tanks.hours.min(self.c.tanks.judge) {
            let ch = round(tank.cum((h + 1) as f64)) - round(tank.cum(h as f64));
            if ch != 0 {
                hi.push((if ch > 0 { h } else { h + 1 } * HOUR / self.c.step, ch));
                lo.push((if ch > 0 { h + 1 } else { h } * HOUR / self.c.step, ch));
            }
        }
        for (&ri, &s) in placed {
            let row = &self.c.rows[ri];
            let f = &self.c.tanks.flows[&row.vessel];
            if f.tank != ti {
                continue;
            }
            let ws = s + self.work_fwd;
            let wf = self.c.etu_at(row, s) - self.work_back;
            let q = f.sign * f.qty;
            hi.push((if f.sign > 0 { ws } else { wf }, q));
            lo.push((if f.sign > 0 { wf } else { ws }, q));
        }
        let evaluate = |mut events: Vec<(i64, i64)>, lower: bool| {
            events.retain(|e| e.0 <= until);
            events.sort();
            let gap = |lv: i64| {
                if lower {
                    tank.lo - tank.initial - lv
                } else {
                    lv - (tank.hi - tank.initial)
                }
            };
            let (mut level, mut worst, mut i) = (0, gap(0).max(0), 0);
            while i < events.len() {
                let t = events[i].0;
                while i < events.len() && events[i].0 == t {
                    level += events[i].1;
                    i += 1;
                }
                worst = worst.max(gap(level));
            }
            worst
        };
        (evaluate(lo, true), evaluate(hi, false))
    }
    fn pull(&self, mut s: Solution, any: bool) -> Solution {
        for _ in 0..=s.placed.len() {
            let mut order = self
                .pairs
                .iter()
                .enumerate()
                .filter(|(_, p)| s.placed.contains_key(&p.row))
                .map(|(i, _)| i)
                .collect::<Vec<_>>();
            order.sort_by_key(|&i| s.placed[&self.pairs[i].row]);
            let mut changed = false;
            for i in order {
                if let Some(t) = self.earlier(i, &s.placed) {
                    let r = self.pairs[i].row;
                    let row = &self.c.rows[r];
                    let old = row.fee_c[s.placed[&r] as usize];
                    let new = row.fee_c[t as usize];
                    if any || new <= old {
                        changed = true;
                        s.placed.insert(r, t);
                        if let Some(f) = &mut s.model_fee {
                            *f += new - old;
                        }
                    }
                }
            }
            if !changed {
                break;
            }
        }
        s
    }
    fn escapes(
        &mut self,
        i: usize,
        t: i64,
        tank: usize,
        placed: &BTreeMap<usize, i64>,
    ) -> Vec<i32> {
        let p = self.pairs[i].clone();
        let row = &self.c.rows[p.row];
        let upper = self.c.tanks.flows[&row.vessel].sign > 0;
        let mut out = Vec::new();
        if self.tank_soft {
            let (short, over) = self.violation(tank, placed);
            let obj = &self.c.tanks.tanks[tank];
            let unit = self.c.p.i("tank", "slack_unit_t");
            let (var, now) = if upper {
                (
                    self.overs[tank].clone(),
                    units(over - (obj.initial - obj.hi).max(0), unit),
                )
            } else {
                (
                    self.shorts[tank].clone(),
                    units(short - (obj.lo - obj.initial).max(0), unit),
                )
            };
            if now > 0 {
                let z = self.b.bool(format!("tankless[{i},{t}]"));
                self.b.le(var, E::constant(now - 1), &[z]);
                out.push(z);
            }
        }
        for (j, q) in self.pairs.iter().enumerate() {
            let qr = &self.c.rows[q.row];
            if qr.vessel == row.vessel || self.c.tanks.flows[&qr.vessel].tank != tank {
                continue;
            }
            let current = placed
                .iter()
                .find(|(r, _)| self.c.rows[**r].vessel == qr.vessel);
            let Some((&cur, &s)) = current else { continue };
            let at_start = (self.c.tanks.flows[&qr.vessel].sign > 0) == upper;
            let now = if at_start {
                s + self.work_fwd
            } else {
                self.c.etu_at(&self.c.rows[cur], s) - self.work_back
            };
            let expr = if at_start {
                E::from(q.s).offset_by(self.work_fwd)
            } else {
                E::from(q.e).offset_by(-self.work_back)
            };
            let z = self.b.bool(format!("tankworse[{i},{t},{j}]"));
            self.b.implication(z, q.u);
            if at_start {
                self.b.le(expr, E::constant(now - 1), &[z])
            } else {
                self.b.ge(expr, E::constant(now + 1), &[z])
            }
            out.push(z);
        }
        out
    }
    fn gap_cut(&mut self, i: usize, t: i64, placed: Option<&BTreeMap<usize, i64>>) {
        let p = self.pairs[i].clone();
        let late = self.b.bool(format!("late[{i},{t}]"));
        self.b.ge(p.s, E::constant(t + 1), &[late]);
        self.b.le(p.s, E::constant(t), &[not(late)]);
        let mut blocks = Vec::new();
        for &(j, k) in &self.rivals[i] {
            let q = &self.pairs[j];
            let z = self.b.bool(format!("gapblock[{i},{j},{t}]"));
            self.b.implication(z, q.u);
            if k != Kind::Seq {
                self.b.le(q.s, E::constant(self.end_at(i, t, k) - 1), &[z])
            }
            self.b.ge(self.end_expr(j, k), E::constant(t + 1), &[z]);
            blocks.push(z);
        }
        if self.tank_wait {
            if let Some(placed) = placed {
                let tank = self.c.tanks.flows[&self.c.rows[p.row].vessel].tank;
                blocks.extend(self.escapes(i, t, tank, placed));
            }
        }
        if blocks.is_empty() {
            self.b.implication(p.u, not(late))
        } else {
            self.b.or(blocks, &[p.u, late])
        }
    }
    pub fn once(&mut self, native: &Native, first: f64) -> Result<Solution> {
        let max = if self.tank_wait {
            self.c.p.i("solver", "max_tank_gap_rounds")
        } else {
            self.c.p.i("solver", "max_gap_rounds")
        };
        if max <= 0 {
            return Err("gap round count must be positive".into());
        }
        let mut last = Solution::default();
        let mut wall = 0.0;
        for k in 0..max {
            let limit = if k == 0 {
                first
            } else {
                self.c
                    .p
                    .n("solver", "resolve_min_s")
                    .max(first * self.c.p.n("solver", "resolve_frac"))
            };
            last = self.raw(native, limit)?;
            wall += last.wall;
            if last.placed.is_empty() {
                break;
            }
            let gaps = self.gaps(&last);
            if !self.tank_wait && gaps.is_empty() {
                break;
            }
            for (i, t) in gaps {
                self.gap_cut(
                    i,
                    t,
                    if self.tank_wait {
                        Some(&last.placed)
                    } else {
                        None
                    },
                );
            }
            if self.tank_wait {
                last = self.pull(last, false);
                if self.gaps(&last).is_empty() {
                    break;
                }
            }
            self.hint(&last.placed);
        }
        if self.tank_wait && !last.placed.is_empty() && !self.gaps(&last).is_empty() {
            let old = total(self.c, &last.placed);
            last = self.pull(last, true);
            if total(self.c, &last.placed) != old && last.status == "OPTIMAL" {
                last.status = "FEASIBLE".into();
            }
        }
        last.wall = wall;
        last.waits = if last.placed.is_empty() {
            None
        } else {
            Some(self.gaps(&last).len())
        };
        if !last.placed.is_empty() {
            for k in 0..self.c.tanks.tanks.len() {
                let v = self.violation(k, &last.placed);
                if v != (0, 0) {
                    last.tank_violation.insert(k, v);
                }
            }
            last.shortfall = self.shortfall(&last.placed)?;
        }
        Ok(last)
    }
    pub fn shortfall(&self, placed: &BTreeMap<usize, i64>) -> Result<i64> {
        let mut sum = 0;
        for (k, r) in self.c.req.requirements.iter().enumerate() {
            if r.kind == "LOAD_FROM" {
                continue;
            }
            let mut achieved = 0;
            for (i, p) in self.pairs.iter().enumerate() {
                if let Some(&s) = placed.get(&p.row) {
                    if r.matches(self.c.v(self.c.rows[p.row].vessel)) {
                        achieved += self.amount(i, k, s)?;
                    }
                }
            }
            sum += (r.qty() - achieved as f64).ceil().max(0.0) as i64;
        }
        Ok(sum)
    }
    pub fn solve(
        &mut self,
        native: &Native,
        seconds: f64,
        hint: Option<&BTreeMap<usize, i64>>,
    ) -> Result<Option<Solution>> {
        if let Some(h) = hint {
            self.hint(h)
        }
        let mut wall = 0.0;
        if self.req_soft
            && self
                .c
                .req
                .requirements
                .iter()
                .any(|r| r.kind != "LOAD_FROM")
        {
            self.b.objective(self.req_short.clone());
            self.fee_stop = false;
            let r = self.once(native, seconds)?;
            if r.placed.is_empty() {
                return Ok(None);
            }
            wall += r.wall;
            self.b
                .le(self.req_short.clone(), E::constant(r.shortfall), &[]);
            self.hint(&r.placed);
        }
        if self.tank_soft {
            let max_fee = self
                .pairs
                .iter()
                .map(|p| {
                    let r = &self.c.rows[p.row];
                    r.slots()
                        .iter()
                        .map(|&s| r.fee_c[s as usize])
                        .max()
                        .unwrap()
                        + self.c.p.i("solver", "fee_tol_cents")
                })
                .sum::<i64>();
            self.b.objective(
                self.tank_viol
                    .clone()
                    .times(max_fee + 1)
                    .plus(self.fee.clone()),
            );
            self.fee_stop = false;
            let r = self.once(native, seconds)?;
            if r.placed.is_empty() {
                return Ok(None);
            }
            wall += r.wall;
            let unit = self.c.p.i("tank", "slack_unit_t");
            let bound = self
                .c
                .tanks
                .tanks
                .iter()
                .enumerate()
                .map(|(k, t)| {
                    let (short, over) = r.tank_violation.get(&k).copied().unwrap_or_default();
                    let dl = (t.lo - t.initial).max(0);
                    let dh = (t.initial - t.hi).max(0);
                    dl + dh + units(short - dl, unit) + units(over - dh, unit)
                })
                .sum::<i64>();
            self.b.le(self.tank_viol.clone(), E::constant(bound), &[]);
            self.hint(&r.placed);
        }
        self.cheapest();
        let mut r = self.once(native, seconds)?;
        if r.placed.is_empty() {
            return Ok(None);
        }
        r.wall += wall;
        Ok(Some(r))
    }
    pub fn export(&self, path: &std::path::Path) -> Result<()> {
        std::fs::write(path, self.b.proto.encode_to_vec()).map_err(|e| e.to_string())
    }
}
pub fn total(c: &Context, placed: &BTreeMap<usize, i64>) -> i64 {
    placed
        .iter()
        .map(|(&r, &s)| c.rows[r].fee_c[s as usize])
        .sum()
}
fn units(x: i64, unit: i64) -> i64 {
    ceil_div(x.max(0), unit) * unit
}
