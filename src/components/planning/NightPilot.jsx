import { fmt } from "../../utils/time.js";
import { withStyles, useCssClassNames } from "../../styles/StyleScope.jsx";
import styles from "./planning.module.css";
/** 야간 도선 제한: 규칙(엔진 파라미터)과 이번 계획에서 대상인 배 */
function NightPilot({
  rule,
  vessels
}) {
  const cx = useCssClassNames([styles]);
  if (!rule) return null;
  const hit = v => v.grt != null && (v.grt >= rule.grt_always || v.grt >= rule.grt_min && v.biz === 'IM' && v.draft != null && v.draft >= rule.draft_min);
  const list = vessels.filter(hit);
  const n = x => x.toLocaleString();
  return <section className={cx("tp env-box")}>
      <header className={cx("tp-head")}><h3>야간 도선 제한</h3><span className={cx("env-count")}>대상 {list.length}척</span></header>
      <dl className={cx("np-rule")}>
        <dt>대상</dt><dd>GRT {n(rule.grt_always)} t 이상, 또는 GRT {n(rule.grt_min)} t 이상이면서 흘수 {rule.draft_min} m 이상인 수입선</dd>
        <dt>접안 불가</dt><dd>{rule.night_start} ~ {rule.release}, 이 사이 접안은 {rule.release}로 미룸</dd>
        <dt>도선 마감</dt><dd>일몰 {rule.pob_before_sunset_small_h}시간 전 (GRT {n(rule.grt_pob_2h)} t 초과는 {rule.pob_before_sunset_large_h}시간 전), 그 뒤 도착하면 다음 날 {rule.release}</dd>
      </dl>
      {list.length > 0 && <table className={cx("env-table")}>
          <thead><tr><th>선박</th><th className={cx("r")}>GRT</th><th className={cx("r")}>흘수</th><th className={cx("r")}>ETA</th></tr></thead>
          <tbody>
            {list.map(v => <tr key={v.id}><th>{v.name}</th><td className={cx("r num")}>{n(v.grt)}</td><td className={cx("r num")}>{v.draft} m</td><td className={cx("r num")}>{fmt(v.eta)}</td></tr>)}
          </tbody>
        </table>}
    </section>;
}

/** 탭 그림: 선박, 부두(잔교와 계선주), 운영 여건(탱크와 바람). 24 격자 선 그림 */
export default withStyles(NightPilot, [styles]);
