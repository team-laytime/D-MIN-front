//! KST-local microseconds: matches the original engine's naive datetime semantics.
use crate::Result;
use chrono::{DateTime, Datelike, NaiveDate, NaiveDateTime, Timelike};
pub const MIN: i64 = 60_000_000;
pub const HOUR: i64 = 60 * MIN;
pub const DAY: i64 = 24 * HOUR;
pub fn hours(x: f64) -> i64 {
    (x * HOUR as f64).round_ties_even() as i64
}
pub fn parse(s: &str) -> Result<i64> {
    let d = DateTime::parse_from_rfc3339(s).map_err(|e| format!("RFC3339 time: {s}: {e}"))?;
    if d.second() != 0 || d.nanosecond() != 0 {
        return Err("분 단위 시각이어야 합니다".into());
    }
    Ok(d.timestamp_micros() + 9 * HOUR)
}
pub fn date(t: i64) -> NaiveDate {
    naive(t).date()
}
pub fn naive(t: i64) -> NaiveDateTime {
    DateTime::from_timestamp_micros(t)
        .expect("validated timestamp")
        .naive_utc()
}
pub fn midnight(t: i64) -> i64 {
    t.div_euclid(DAY) * DAY
}
pub fn iso(t: i64) -> String {
    DateTime::from_timestamp_micros(t - 9 * HOUR)
        .unwrap()
        .to_rfc3339_opts(chrono::SecondsFormat::AutoSi, true)
}
pub fn clock(s: &str) -> Result<i64> {
    let v = s.split(':').collect::<Vec<_>>();
    if v.len() != 2
        || v.iter()
            .any(|s| s.len() != 2 || !s.bytes().all(|c| c.is_ascii_digit()))
    {
        return Err(format!("invalid clock: {s}"));
    }
    let h = v[0]
        .parse::<i64>()
        .map_err(|_| format!("invalid clock: {s}"))?;
    let m = v[1]
        .parse::<i64>()
        .map_err(|_| format!("invalid clock: {s}"))?;
    if !(0..24).contains(&h) || !(0..60).contains(&m) {
        return Err(format!("invalid clock: {s}"));
    }
    Ok(h * HOUR + m * MIN)
}
pub fn day_parse(s: &str) -> Result<i64> {
    Ok(NaiveDate::parse_from_str(s, "%Y-%m-%d")
        .map_err(|e| e.to_string())?
        .and_hms_opt(0, 0, 0)
        .unwrap()
        .and_utc()
        .timestamp_micros())
}
pub fn ceil_div(a: i64, b: i64) -> i64 {
    -(-a).div_euclid(b)
}
pub fn round(x: f64) -> i64 {
    x.round_ties_even() as i64
}
pub fn sun(t: i64, rising: bool, lat: f64, lon: f64) -> i64 {
    let n = date(t).ordinal() as f64;
    let g = 2.0 * std::f64::consts::PI / 365.0 * (n - 1.0);
    let eq = 229.18
        * (0.000075 + 0.001868 * g.cos()
            - 0.032077 * g.sin()
            - 0.014615 * (2.0 * g).cos()
            - 0.040849 * (2.0 * g).sin());
    let decl = 0.006918 - 0.399912 * g.cos() + 0.070257 * g.sin() - 0.006758 * (2.0 * g).cos()
        + 0.000907 * (2.0 * g).sin()
        - 0.002697 * (3.0 * g).cos()
        + 0.00148 * (3.0 * g).sin();
    let lr = lat.to_radians();
    let ha = (90.833_f64.to_radians().cos() / (lr.cos() * decl.cos()) - lr.tan() * decl.tan())
        .acos()
        .to_degrees();
    let m = 720.0 - 4.0 * (lon + if rising { ha } else { -ha }) - eq + 540.0;
    midnight(t) + ((m * MIN as f64).round_ties_even() as i64 + 30_000_000).div_euclid(MIN) * MIN
}
pub fn merge(mut v: Vec<(i64, i64)>) -> Vec<(i64, i64)> {
    v.sort();
    let mut out: Vec<(i64, i64)> = Vec::new();
    for (a, b) in v {
        if b <= a {
            continue;
        }
        if let Some(x) = out.last_mut() {
            if a <= x.1 {
                x.1 = x.1.max(b);
                continue;
            }
        }
        out.push((a, b));
    }
    out
}
