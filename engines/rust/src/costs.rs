use crate::{
    input::{Params, Vessel},
    time::*,
    Result,
};
use rust_decimal::{Decimal, RoundingStrategy};
use serde::Serialize;
use std::str::FromStr;

#[derive(Clone, Debug, Serialize)]
pub struct After {
    pub ws: i64,
    pub wf: i64,
    pub etu: i64,
    pub hose: i64,
    pub ls: i64,
    pub le: i64,
    pub wx: i64,
    pub dem: i64,
    pub fee: f64,
    pub cents: i64,
}
#[derive(Clone, Debug, Serialize)]
pub struct Span {
    pub start: i64,
    pub end: i64,
    pub berths: Option<Vec<String>>,
    pub weather: bool,
    pub whole: bool,
}
impl Span {
    pub fn applies(&self, b: &str) -> bool {
        self.berths
            .as_ref()
            .is_none_or(|v| v.iter().any(|x| x == b))
    }
}
#[derive(Clone, Debug, Serialize)]
pub struct CostRow {
    pub vessel: usize,
    pub berth: usize,
    pub codes: Vec<u8>,
    pub fee: Vec<i64>,
    pub fee_c: Vec<i64>,
    pub etu: Vec<i64>,
    pub ls: Vec<i64>,
    pub le: Vec<i64>,
    pub hose: Vec<i64>,
    pub dem: Vec<i64>,
    pub wx: Vec<i64>,
}
impl CostRow {
    pub fn slots(&self) -> Vec<i64> {
        self.fee
            .iter()
            .enumerate()
            .filter(|(_, v)| **v >= 0)
            .map(|(i, _)| i as i64)
            .collect()
    }
}
pub fn pump_finish(start: i64, mut left: i64, stops: &[(i64, i64)], overhead: i64) -> i64 {
    let mut t = start;
    for &(s, e) in stops {
        if e <= t {
            continue;
        }
        if s > t {
            if left <= s - t {
                return t + left;
            }
            left -= s - t;
            t = e + overhead;
        } else {
            t = e;
        }
    }
    t + left
}
pub fn pumped(start: i64, until: i64, stops: &[(i64, i64)], overhead: i64) -> i64 {
    if until <= start {
        return 0;
    }
    let (mut total, mut t) = (0, start);
    for &(s, e) in stops {
        if e <= t {
            continue;
        }
        if s > t {
            let to = s.min(until);
            if to > t {
                total += to - t
            }
            if until <= s {
                return total;
            }
            t = e + overhead;
        } else {
            t = e;
        }
        if until <= t {
            return total;
        }
    }
    total + (until - t).max(0)
}
pub fn overhead(p: &Params) -> i64 {
    (p.n("after_etb", "hose_disconnect_min") * MIN as f64).round_ties_even() as i64
        + p.h("after_etb", "hose_reconnect_h")
}
pub fn cents(usd: f64) -> Result<i64> {
    let s = usd.to_string();
    let d = Decimal::from_str(&s)
        .or_else(|_| Decimal::from_scientific(&s))
        .map_err(|e| e.to_string())?;
    let c =
        d.round_dp_with_strategy(2, RoundingStrategy::MidpointAwayFromZero) * Decimal::from(100);
    c.to_string()
        .parse()
        .or_else(|_| i64::try_from(c))
        .map_err(|e| format!("fee out of range: {e}"))
}
pub fn after(
    v: &Vessel,
    b: &str,
    etb: i64,
    stops: &[(i64, i64)],
    blocks: &[Span],
    p: &Params,
) -> Result<After> {
    let rate = v
        .rate(b)
        .ok_or_else(|| format!("하역 속도 없음: {} {b}", v.id()))?;
    let ws = etb + p.h("after_etb", "etb_to_start_h");
    let wf = pump_finish(ws, hours(v.qty / rate), stops, overhead(p));
    let base = if let Some(n) = &v.nor_tender {
        parse(n)?
    } else {
        parse(&v.eta)?
    };
    let daylight = p.0["after_etb"]["daylight_types"]
        .as_array()
        .unwrap()
        .iter()
        .any(|s| s.as_str() == Some(&v.vessel_type));
    if !daylight
        && !p.0["after_etb"]["no_daylight_types"]
            .as_array()
            .unwrap()
            .iter()
            .any(|s| s.as_str() == Some(&v.vessel_type))
    {
        return Err(format!(
            "Daylight 적용 여부를 알 수 없는 선종: {}",
            v.vessel_type
        ));
    }
    let branch = if let (Some(f), Some(t)) = (&v.laycan_from, &v.laycan_to) {
        let (f, t) = (parse(f)?, parse(t)?);
        if base < f && etb < f || base > t {
            Some(etb)
        } else if base < f {
            Some(
                midnight(f)
                    + p.clk(
                        "after_etb",
                        if daylight {
                            "laycan_from_hour_daylight"
                        } else {
                            "laycan_from_hour"
                        },
                    ),
            )
        } else {
            None
        }
    } else {
        None
    };
    let ls = if let Some(t) = branch {
        t
    } else {
        let h = hours(v.notice_hours.unwrap_or(p.n("after_etb", "notice_h")));
        let mut t = base + h;
        if daylight {
            let point = p.0["weather"]["sun_point"].as_array().unwrap();
            let (lat, lon) = (point[0].as_f64().unwrap(), point[1].as_f64().unwrap());
            let (rise, fall) = (sun(base, true, lat, lon), sun(base, false, lat, lon));
            if base <= rise {
                t = midnight(base) + p.clk("after_etb", "daylight_morning");
            } else if base >= fall {
                t = midnight(base) + DAY + p.clk("after_etb", "daylight_morning");
            }
        }
        t.min(etb)
    };
    let lay = hours(v.laytime_h);
    let lay = if v.vessel_type == "원유선" && !v.cfr {
        (lay as f64
            * (v.crude_no_cfr_laytime_pct
                .unwrap_or(p.n("after_etb", "crude_no_cfr_laytime_pct"))
                / 100.0))
            .round_ties_even() as i64
    } else {
        lay
    };
    let le = ls + lay;
    let hose =
        wf + (p.n("after_etb", "finish_to_hose_off_min") * MIN as f64).round_ties_even() as i64;
    let wx = merge(
        blocks
            .iter()
            .filter(|x| x.weather && x.applies(b))
            .map(|x| (x.start.max(ls), x.end.min(hose)))
            .collect(),
    )
    .iter()
    .map(|(s, e)| e - s)
    .sum::<i64>();
    let deduction = (wx as f64
        * (v.weather_deduct_pct
            .unwrap_or(p.n("after_etb", "weather_deduct_pct"))
            / 100.0))
        .round_ties_even() as i64;
    let dem = (hose - le - deduction).max(0);
    let fee = dem as f64 / 1_000_000.0 / 3600.0 * v.demurrage_rate.amount / 24.0;
    Ok(After {
        ws,
        wf,
        etu: wf + p.h("after_etb", "finish_to_etu_h"),
        hose,
        ls,
        le,
        wx,
        dem,
        fee,
        cents: cents(fee)?,
    })
}
pub fn done(qty: i64, ws: i64, wf: i64, due: i64, stops: &[(i64, i64)], p: &Params) -> i64 {
    if wf <= due {
        return qty;
    }
    if due <= ws {
        return 0;
    }
    let total = pumped(ws, wf, stops, overhead(p));
    if total == 0 {
        0
    } else {
        (qty as f64 * (pumped(ws, due, stops, overhead(p)) as f64 / total as f64)).floor() as i64
    }
}

#[cfg(test)]
mod tests {
    use super::*;
    #[test]
    fn cent_half_up_and_pump_restart() {
        assert_eq!(cents(1.005).unwrap(), 101);
        assert_eq!(cents(-1.005).unwrap(), -101);
        assert_eq!(pump_finish(0, 10, &[(5, 20)], 3), 28);
        assert_eq!(pump_finish(5, 10, &[(5, 20)], 3), 30);
        assert_eq!(pumped(0, 28, &[(5, 20)], 3), 10);
    }
}
