use dmin_rust_engine::{
    input::{params, schema_errors},
    service::{self, Options},
    time::*,
};
use serde_json::{json, Value};
fn request() -> Value {
    json!({
        "start":"2026-11-10T00:00:00+09:00","params":{"solver":{"workers":1,"time_limit_s":2}},
        "master":{"berths":[{"berth":"6","max_dwt":80000,"max_draft":15}],
                  "products":[{"berth":"6","group":"DSL","product_class":"PP"}],"vessel_types":{"PP":"석유제품선"}},
        "vessels":[{"call_sign":"RUSTTEST","entry_year":"2026","voyage":"001","eta":"2026-11-10T06:00:00+09:00","biz":"EX",
           "vessel_code":"V1","material_code":"DSL","dwt":45000,"grt":29000,"draft":12,"loa":183,"pbl":85,
           "cargo_group":"DSL","product_class":"PP","vessel_type":"석유제품선","ship_class":"MR","qty":1000,
           "demurrage_rate":{"amount":24000,"currency":"USD"},"laytime_h":24,"rate_t_per_h":{"6":1000}}]
    })
}
#[test]
fn time_zones_and_rounding() {
    assert_eq!(
        parse("2026-11-10T00:00:00+09:00").unwrap(),
        parse("2026-11-09T15:00:00Z").unwrap()
    );
    assert!(parse("2026-11-10T00:00:01Z").is_err());
    assert_eq!(round(2.5), 2);
    assert_eq!(round(3.5), 4);
    assert_eq!(ceil_div(-1, 5), 0);
}
#[test]
fn nested_parameter_shapes_fail_cleanly() {
    for bad in [
        json!({"weather":{"sun_point":["bad"]}}),
        json!({"shifting":{"hours":{"#6":[1]}}}),
        json!({"berth_rules":{"same_cargo_groups":[true]}}),
        json!({"solver":{"workers":1.5}}),
        json!({"horizon":{"slot_min":0.5}}),
        json!({"tank":{"safe_by_tank":{"원유":[80,20]}}}),
    ] {
        assert!(params(&bad).is_err(), "{bad}");
    }
}
#[test]
fn schema_rejects_unknown_fields_and_negative_rates() {
    let mut r = request();
    assert!(schema_errors(&r).is_empty());
    r["vessels"][0]["rate_t_per_h"]["6"] = json!(-1);
    assert!(!schema_errors(&r).is_empty());
    r = request();
    r["unexpected"] = json!(true);
    let (status, p) = service::solve(r, &Options::default());
    assert_eq!(status, 400);
    assert_eq!(p["code"], "ERR_VALIDATION");
    assert!(!p["errors"].as_array().unwrap().is_empty());
}
#[test]
fn standalone_native_pipeline_and_fixed_plan() {
    let mut r = request();
    r["fixes"] =
        json!([{"vessel_id":"RUSTTEST-2026-001","berth":"#6","etb":"2026-11-10T10:00:00+09:00"}]);
    let (status, result) = service::solve(r, &Options::default());
    assert_eq!(status, 200, "{result}");
    assert_eq!(result["status"], "OPTIMAL");
    assert_eq!(result["plan"]["total_cents"], 0);
    assert_eq!(result["plan"]["vessels"][0]["etb"], "2026-11-10T01:00:00Z");
    assert_eq!(result["plan"]["waits"], 0);
    assert_eq!(result["engine"]["implementation"], "rust");
}
