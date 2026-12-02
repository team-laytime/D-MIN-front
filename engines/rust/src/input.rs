use crate::{time::*, Result};
use serde::{Deserialize, Serialize};
use serde_json::Value;
use std::collections::{BTreeMap, BTreeSet};

#[derive(Clone, Debug, Deserialize, Serialize)]
#[serde(deny_unknown_fields)]
pub struct Money {
    pub amount: f64,
    #[serde(default = "usd")]
    pub currency: String,
}
fn usd() -> String {
    "USD".into()
}
#[derive(Clone, Debug, Deserialize, Serialize)]
#[serde(deny_unknown_fields)]
pub struct Berth {
    pub berth: String,
    pub max_dwt: f64,
    pub max_draft: f64,
    pub max_loa: Option<f64>,
    pub min_loa: Option<f64>,
    pub min_pbl: Option<f64>,
    pub size: Option<String>,
    pub min_dwt: Option<f64>,
}
#[derive(Clone, Debug, Deserialize, Serialize)]
#[serde(deny_unknown_fields)]
pub struct Product {
    pub berth: String,
    pub group: String,
    pub product_class: String,
}
#[derive(Clone, Debug, Deserialize, Serialize)]
#[serde(deny_unknown_fields)]
pub struct Master {
    pub berths: Vec<Berth>,
    pub products: Vec<Product>,
    pub vessel_types: BTreeMap<String, String>,
}
#[derive(Clone, Debug, Deserialize, Serialize)]
#[serde(deny_unknown_fields)]
pub struct Vessel {
    pub call_sign: String,
    pub entry_year: String,
    pub voyage: String,
    pub stay_seq: Option<String>,
    pub multi_berth: Option<String>,
    pub eta: String,
    pub berthed: Option<String>,
    pub unberthed: Option<String>,
    pub actual_berth: Option<String>,
    pub biz: String,
    pub vessel_code: String,
    pub material_code: String,
    pub dwt: f64,
    pub grt: f64,
    pub draft: f64,
    pub loa: f64,
    pub pbl: f64,
    pub cargo_group: String,
    pub product_class: String,
    pub vessel_type: String,
    pub ship_class: String,
    pub qty: f64,
    pub work_hours: Option<f64>,
    pub demurrage_rate: Money,
    pub laycan_from: Option<String>,
    pub laycan_to: Option<String>,
    pub laycan_case: Option<String>,
    pub nor_tender: Option<String>,
    pub laytime_h: f64,
    #[serde(default)]
    pub cfr: bool,
    pub notice_hours: Option<f64>,
    pub weather_deduct_pct: Option<f64>,
    pub crude_no_cfr_laytime_pct: Option<f64>,
    pub rate_t_per_h: Option<serde_json::Map<String, Value>>,
    pub arrival_buffer_h: Option<f64>,
    pub work_buffer_h: Option<serde_json::Map<String, Value>>,
}
impl Vessel {
    pub fn id(&self) -> String {
        let mut id = format!(
            "{}-{}-{}",
            self.call_sign.trim(),
            self.entry_year.trim(),
            self.voyage.trim()
        );
        if let Some(s) = &self.stay_seq {
            if !s.trim().is_empty() {
                id.push('-');
                id.push_str(s.trim())
            }
        }
        id
    }
    pub fn inbound(&self) -> bool {
        self.biz == "IM" || self.biz == "DI"
    }
    pub fn rate(&self, b: &str) -> Option<f64> {
        self.rate_t_per_h
            .as_ref()?
            .iter()
            .rev()
            .find(|(k, _)| normalize(k) == b)?
            .1
            .as_f64()
    }
}
#[derive(Clone, Debug, Deserialize, Serialize)]
#[serde(deny_unknown_fields)]
pub struct Weather {
    pub time: String,
    pub wind_ms: f64,
    #[serde(default)]
    pub thunder: bool,
    #[serde(default)]
    pub stagnation: bool,
    #[serde(default)]
    pub typhoon: bool,
}
#[derive(Clone, Debug, Deserialize, Serialize)]
#[serde(deny_unknown_fields)]
pub struct Setting {
    pub tank: String,
    pub tanks: Option<i64>,
    pub initial_pct: Option<f64>,
    pub rate_t_per_h: Option<f64>,
}
#[derive(Clone, Debug, Deserialize, Serialize)]
#[serde(deny_unknown_fields)]
pub struct Week {
    pub tank: String,
    pub week_start: String,
    pub rate_t_per_h: f64,
}
#[derive(Clone, Debug, Deserialize, Serialize)]
#[serde(deny_unknown_fields)]
pub struct Block {
    pub berths: Option<Vec<String>>,
    pub start: String,
    pub end: String,
    pub kind: String,
}
#[derive(Clone, Debug, Deserialize, Serialize)]
#[serde(deny_unknown_fields)]
pub struct Fix {
    pub vessel_id: String,
    pub berth: String,
    pub etb: String,
}
#[derive(Clone, Debug, Deserialize, Serialize)]
#[serde(deny_unknown_fields)]
pub struct Period {
    pub start: String,
    pub end: String,
}
#[derive(Clone, Debug, Deserialize, Serialize)]
#[serde(deny_unknown_fields)]
pub struct Requirement {
    pub kind: String,
    pub at: String,
    #[serde(default)]
    pub material_codes: Vec<String>,
    #[serde(default)]
    pub cargo_groups: Vec<String>,
    pub min_qty: Option<f64>,
    #[serde(default = "ton")]
    pub unit: String,
    pub bbl_per_ton: Option<f64>,
    pub label: Option<String>,
}
fn ton() -> String {
    "TON".into()
}
impl Requirement {
    pub fn matches(&self, v: &Vessel) -> bool {
        (self.material_codes.contains(&v.material_code)
            || self.cargo_groups.contains(&v.cargo_group))
            && v.inbound() == (self.kind == "UNLOAD_BY")
    }
    pub fn qty(&self) -> f64 {
        let q = self.min_qty.unwrap_or(0.0)
            / if self.unit == "BBL" {
                self.bbl_per_ton.unwrap_or(1.0)
            } else {
                1.0
            };
        (q * 1e6).round_ties_even() / 1e6
    }
    pub fn name(&self) -> String {
        if let Some(s) = &self.label {
            if !s.is_empty() {
                return s.clone();
            }
        }
        let mut products = self
            .material_codes
            .iter()
            .chain(&self.cargo_groups)
            .cloned()
            .collect::<BTreeSet<_>>()
            .into_iter()
            .collect::<Vec<_>>();
        products.sort();
        format!(
            "{} {}",
            products.join("·"),
            match self.kind.as_str() {
                "UNLOAD_BY" => "하역 마감",
                "LOAD_BY" => "선적 마감",
                _ => "선적 시작",
            }
        )
    }
}
#[derive(Clone, Debug, Deserialize, Serialize)]
#[serde(deny_unknown_fields)]
pub struct Request {
    pub request_id: Option<String>,
    pub name: Option<String>,
    pub start: String,
    #[serde(default = "empty")]
    pub params: Value,
    pub master: Master,
    pub vessels: Vec<Vessel>,
    pub weather: Option<Vec<Weather>>,
    pub tank_settings: Option<Vec<Setting>>,
    pub production_plan: Option<Vec<Week>>,
    #[serde(default)]
    pub blocks: Vec<Block>,
    #[serde(default)]
    pub fixes: Vec<Fix>,
    #[serde(default)]
    pub typhoons: Vec<Period>,
    #[serde(default)]
    pub requirements: Vec<Requirement>,
}
fn empty() -> Value {
    serde_json::json!({})
}
#[derive(Clone, Debug)]
pub struct Params(pub Value);
impl Params {
    pub fn n(&self, g: &str, k: &str) -> f64 {
        self.0[g][k].as_f64().expect("validated numeric parameter")
    }
    pub fn i(&self, g: &str, k: &str) -> i64 {
        self.n(g, k) as i64
    }
    pub fn b(&self, g: &str, k: &str) -> bool {
        self.0[g][k].as_bool().unwrap()
    }
    pub fn s(&self, g: &str, k: &str) -> &str {
        self.0[g][k].as_str().unwrap()
    }
    pub fn clk(&self, g: &str, k: &str) -> i64 {
        clock(self.s(g, k)).unwrap()
    }
    pub fn h(&self, g: &str, k: &str) -> i64 {
        hours(self.n(g, k))
    }
    pub fn groups(&self, k: &str) -> Vec<Vec<String>> {
        self.0["berth_rules"][k]
            .as_array()
            .unwrap()
            .iter()
            .map(|v| {
                v.as_array()
                    .unwrap()
                    .iter()
                    .map(|x| x.as_str().unwrap().into())
                    .collect()
            })
            .collect()
    }
    pub fn shifting(&self, b: &str, direction: bool) -> Result<i64> {
        let g = if b.starts_with("GAS") {
            "GAS1/2".into()
        } else if b.starts_with("BUOY") {
            "Buoy".into()
        } else {
            match b.split('-').next().unwrap() {
                "1" | "2" => "#1~2".into(),
                "5" => "#5-5".into(),
                h => format!("#{h}"),
            }
        };
        let value = self.0["shifting"]["hours"][&g]
            .as_array()
            .ok_or_else(|| format!("Shifting 표에 없는 부두: {b}"))?;
        Ok(hours(
            value[usize::from(direction)].as_f64().unwrap()
                + self.n(
                    "shifting",
                    if direction {
                        "buffer_direction_h"
                    } else {
                        "buffer_switch_h"
                    },
                ),
        ))
    }
    pub fn buffer(&self, v: &Vessel, b: Option<&str>) -> Result<i64> {
        if !self.b("shifting", "vessel_buffer") {
            return Ok(0);
        }
        let h = if let Some(b) = b {
            v.work_buffer_h
                .as_ref()
                .and_then(|m| {
                    m.iter()
                        .rev()
                        .find(|(k, _)| normalize(k) == b)
                        .and_then(|(_, v)| v.as_f64())
                })
                .map(|x| x * self.n("shifting", "work_buffer_scale"))
        } else {
            v.arrival_buffer_h
        };
        h.map(hours)
            .ok_or_else(|| format!("계획 여유 누락: {} {}", v.id(), b.unwrap_or("arrival")))
    }
}
pub fn normalize(s: &str) -> String {
    let x = s.trim().trim_start_matches('#').trim();
    let p = x.split_whitespace().collect::<Vec<_>>();
    if p.len() == 2 && (p[1].eq_ignore_ascii_case("GAS") || p[1].eq_ignore_ascii_case("BUOY")) {
        format!("{}{}", p[1].to_uppercase(), p[0])
    } else {
        x.to_uppercase()
    }
}
pub fn params(v: &Value) -> Result<Params> {
    let mut base = crate::defaults::defaults();
    for (g, values) in v.as_object().ok_or("params must be an object")? {
        if g == "source" {
            continue;
        }
        let target = base
            .get_mut(g)
            .and_then(Value::as_object_mut)
            .ok_or_else(|| format!("unknown parameter group: {g}"))?;
        for (k, value) in values
            .as_object()
            .ok_or("parameter group must be an object")?
        {
            let old = target
                .get(k)
                .ok_or_else(|| format!("unknown parameter: {g}.{k}"))?;
            let same = if old.is_number() {
                value.is_number()
            } else if old.is_boolean() {
                value.is_boolean()
            } else if old.is_string() {
                value.is_string()
            } else if old.is_array() {
                value.is_array()
            } else {
                value.is_object()
            };
            if !same {
                return Err(format!("invalid parameter type: {g}.{k}"));
            }
            if value.as_f64().is_some_and(|x| !x.is_finite() || x < 0.0) {
                return Err(format!("negative/non-finite parameter: {g}.{k}"));
            }
            target.insert(k.clone(), value.clone());
        }
    }
    let p = Params(base);
    for (g, k) in [
        ("horizon", "days"),
        ("horizon", "slot_min"),
        ("horizon", "max_stay_days"),
        ("solver", "workers"),
        ("solver", "time_limit_s"),
        ("tank", "tank_bbl"),
        ("tank", "bbl_per_ton"),
        ("tank", "slack_unit_t"),
        ("tank", "crude_tanks"),
    ] {
        if p.n(g, k) <= 0.0 {
            return Err(format!("{g}.{k} must be positive"));
        }
    }
    if p.n("horizon", "slot_min") != p.i("horizon", "slot_min") as f64
        || p.i("horizon", "slot_min") <= 0
        || 60 % p.i("horizon", "slot_min") != 0
    {
        return Err("slot_min must divide 60".into());
    }
    for (g, k) in [
        ("night_pilot", "night_start"),
        ("night_pilot", "release"),
        ("after_etb", "laycan_from_hour"),
        ("after_etb", "laycan_from_hour_daylight"),
        ("after_etb", "daylight_morning"),
    ] {
        clock(p.s(g, k))?;
    }
    if !(0.0 <= p.n("tank", "safe_min_pct")
        && p.n("tank", "safe_min_pct") < p.n("tank", "safe_max_pct")
        && p.n("tank", "safe_max_pct") <= 100.0)
    {
        return Err("invalid tank safe range".into());
    }
    if p.n("solver", "resolve_frac") > 1.0 {
        return Err("resolve_frac must be <= 1".into());
    }
    for (g, k) in [
        ("tank", "crude_tanks"),
        ("tank", "other_tanks"),
        ("tank", "slack_unit_t"),
        ("horizon", "days"),
        ("horizon", "slot_min"),
        ("solver", "max_gap_rounds"),
        ("solver", "max_tank_gap_rounds"),
        ("solver", "workers"),
        ("solver", "fee_tol_cents"),
        ("weather", "typhoon_step_min"),
    ] {
        if p.0[g][k].as_i64().is_none() {
            return Err(format!("{g}.{k} must be an integer"));
        }
    }
    for (g, k) in [
        ("tank", "initial_pct"),
        ("after_etb", "weather_deduct_pct"),
        ("after_etb", "crude_no_cfr_laytime_pct"),
    ] {
        if p.n(g, k) > 100.0 {
            return Err(format!("{g}.{k} must be <= 100"));
        }
    }
    for (g, k) in [
        ("shifting", "hours"),
        ("weather", "thresholds_ms"),
        ("tank", "safe_by_tank"),
    ] {
        for (name, value) in p.0[g][k].as_object().unwrap() {
            let a = value
                .as_array()
                .filter(|a| {
                    a.len() == 2
                        && a.iter()
                            .all(|n| n.as_f64().is_some_and(|x| x.is_finite() && x >= 0.0))
                })
                .ok_or_else(|| format!("{g}.{k}.{name} must contain two non-negative numbers"))?;
            if g == "tank"
                && !(a[0].as_f64().unwrap() < a[1].as_f64().unwrap()
                    && a[1].as_f64().unwrap() <= 100.0)
            {
                return Err(format!("invalid safe range: {name}"));
            }
        }
    }
    for (k, size) in [("simultaneous_pairs", Some(2)), ("same_cargo_groups", None)] {
        for group in p.0["berth_rules"][k].as_array().unwrap() {
            if group.as_array().is_none_or(|a| {
                a.iter().any(|s| !s.is_string()) || size.map_or(a.len() < 2, |n| a.len() != n)
            }) {
                return Err(format!("invalid berth group: {k}"));
            }
        }
    }
    for value in p.0["berth_rules"]["berth_min_dwt"]
        .as_object()
        .unwrap()
        .values()
    {
        if value.as_f64().is_none_or(|v| !v.is_finite() || v < 0.0) {
            return Err("invalid berth_min_dwt".into());
        }
    }
    for k in ["daylight_types", "no_daylight_types"] {
        if p.0["after_etb"][k]
            .as_array()
            .unwrap()
            .iter()
            .any(|s| !s.is_string())
        {
            return Err(format!("invalid vessel type list: {k}"));
        }
    }
    let point = |v: &Value| {
        v.as_array().is_some_and(|a| {
            a.len() == 2
                && a[0].as_f64().is_some_and(|x| (-90.0..=90.0).contains(&x))
                && a[1].as_f64().is_some_and(|x| (-180.0..=180.0).contains(&x))
        })
    };
    if !point(&p.0["weather"]["sun_point"])
        || !point(&p.0["weather"]["port"])
        || p.0["weather"]["berth_coords"]
            .as_object()
            .unwrap()
            .values()
            .any(|x| !point(x))
    {
        return Err("invalid geographic point".into());
    }
    if !["rad15", "rad25"].contains(&p.s("weather", "typhoon_radius")) {
        return Err("invalid typhoon_radius".into());
    }
    if p.i("weather", "typhoon_step_min") <= 0 {
        return Err("typhoon_step_min must be positive".into());
    }
    Ok(p)
}
pub fn schema_errors(body: &Value) -> Vec<Value> {
    static VALIDATOR: std::sync::OnceLock<jsonschema::Validator> = std::sync::OnceLock::new();
    let validator = VALIDATOR.get_or_init(|| {
        let schema: Value = serde_json::from_str(crate::request_schema::REQUEST_SCHEMA)
            .expect("embedded request schema");
        jsonschema::options()
            .should_validate_formats(true)
            .build(&schema)
            .expect("embedded schema compiles")
    });
    validator.iter_errors(body).map(|e|serde_json::json!({"field":e.instance_path().to_string().trim_start_matches('/').replace('/',"."),"message":e.to_string()})).collect()
}
pub fn validate_body(body: &Value) -> Result<()> {
    let errors = schema_errors(body);
    if errors.is_empty() {
        Ok(())
    } else {
        Err(serde_json::to_string(&errors).unwrap())
    }
}
impl Request {
    pub fn validate(&self) -> Result<()> {
        parse(&self.start)?;
        if self.vessels.is_empty()
            || self.master.berths.is_empty()
            || self.master.products.is_empty()
        {
            return Err("empty vessels/master".into());
        }
        let mut ids = BTreeSet::new();
        for v in &self.vessels {
            if [
                &v.call_sign,
                &v.entry_year,
                &v.voyage,
                &v.vessel_code,
                &v.material_code,
                &v.cargo_group,
                &v.product_class,
                &v.ship_class,
                &v.vessel_type,
            ]
            .iter()
            .any(|s| s.trim().is_empty())
            {
                return Err("empty vessel identifier/classification".into());
            }
            if !ids.insert(v.id()) {
                return Err(format!("duplicate vessel: {}", v.id()));
            }
            if !["IM", "EX", "DI", "DO"].contains(&v.biz.as_str()) {
                return Err("invalid biz".into());
            }
            for s in [
                Some(&v.eta),
                v.berthed.as_ref(),
                v.unberthed.as_ref(),
                v.laycan_from.as_ref(),
                v.laycan_to.as_ref(),
                v.nor_tender.as_ref(),
            ]
            .into_iter()
            .flatten()
            {
                parse(s)?;
            }
            if v.berthed.is_some() && (v.unberthed.is_none() || v.actual_berth.is_none()) {
                return Err(format!(
                    "berthed requires unberthed/actual_berth: {}",
                    v.id()
                ));
            }
            if [v.qty, v.dwt, v.grt, v.draft, v.loa, v.pbl, v.laytime_h]
                .into_iter()
                .any(|x| !x.is_finite() || !(0.0..=1e9).contains(&x))
            {
                return Err("invalid non-negative vessel quantity/dimension".into());
            }
            if v.demurrage_rate.currency != "USD" || !v.demurrage_rate.amount.is_finite() {
                return Err("invalid demurrage currency/amount".into());
            }
            if let Some(m) = &v.rate_t_per_h {
                for r in m.values() {
                    if r.as_f64().is_none_or(|x| x <= 0.0 || x > 1e6) {
                        return Err("invalid unloading rate".into());
                    }
                }
            }
        }
        for b in &self.blocks {
            if parse(&b.end)? <= parse(&b.start)?
                || !["WEATHER", "CONSTRUCTION", "EQUIPMENT"].contains(&b.kind.as_str())
            {
                return Err("invalid berth block".into());
            }
        }
        for b in &self.typhoons {
            if parse(&b.end)? <= parse(&b.start)? {
                return Err("invalid typhoon period".into());
            }
        }
        for r in &self.requirements {
            parse(&r.at)?;
            if !["UNLOAD_BY", "LOAD_BY", "LOAD_FROM"].contains(&r.kind.as_str())
                || r.material_codes.is_empty() && r.cargo_groups.is_empty()
            {
                return Err("invalid requirement kind/product".into());
            }
            if r.kind == "LOAD_FROM" && r.min_qty.is_some()
                || r.kind != "LOAD_FROM" && r.min_qty.is_none_or(|x| x <= 0.0)
            {
                return Err("invalid requirement quantity".into());
            }
            if !["TON", "BBL"].contains(&r.unit.as_str())
                || r.unit == "BBL" && r.bbl_per_ton.is_none_or(|x| x <= 0.0 || x > 100.0)
            {
                return Err("invalid requirement unit".into());
            }
        }
        Ok(())
    }
}
