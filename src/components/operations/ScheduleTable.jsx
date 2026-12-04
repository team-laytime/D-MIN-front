import { useMemo } from "react";
import { stateAt } from "../../utils/plan.js";
import { demCents } from "../../utils/views/Timeline.js";
import { fmt, fmtDur, money } from "../../utils/time.js";
import { PHASE_TEXT } from "../../utils/views/Home.js";
import { withStyles, useCssClassNames } from "../../styles/StyleScope.jsx";
import styles from "./operations.module.css";
/** 부두별 접안 일정 표: 그래프와 같은 내용을 접안 순으로. 상태는 재생 중인 시각 기준. */
function ScheduleTable({
  plan,
  scen,
  t,
  bById,
  selected,
  onPick,
  showDem,
  berthIds
}) {
  const cx = useCssClassNames([styles]);
  const vById = useMemo(() => Object.fromEntries(scen.vessels.map(v => [v.id, v])), [scen]);
  const phase = useMemo(() => Object.fromEntries(stateAt(plan, scen, t).map(st => [st.v.id, st.phase])), [plan, scen, t]);
  const rows = useMemo(() => plan.placements.filter(p => !berthIds || berthIds.includes(p.bid)).sort((a, b) => a.etb - b.etb), [plan, berthIds]);
  return <table className={cx("dt home-sched-table")}>
      <thead><tr>
        <th>선박</th><th>부두</th><th className={cx("r")}>도착</th><th className={cx("r")}>대기</th><th className={cx("r")}>접안</th><th className={cx("r")}>이안</th><th>현재 상태</th>{showDem && <th className={cx("r")}>체선료</th>}
      </tr></thead>
      <tbody>{rows.map(p => {
        const v = vById[p.vid];
        const eta = p.eta ?? v?.eta;
        const wait = eta != null ? Math.max(0, p.etb - eta) : 0;
        const ph = phase[p.vid] ?? 'coming';
        const cents = demCents(p);
        return <tr key={p.vid} className={cx(`${selected === p.vid ? 'on' : ''} ph-${ph}`)} onClick={() => onPick(p.vid)} tabIndex={0} onKeyDown={e => {
          if (e.key === 'Enter') onPick(p.vid);
        }}>
            <td><b>{v?.name ?? p.vid}</b> <span className={cx("faint small")}>{v?.product} {v?.dir}</span></td>
            <td>{bById[p.bid]?.label ?? p.bid}</td>
            <td className={cx("num r")}>{eta != null ? fmt(eta) : '-'}</td>
            <td className={cx(`num r ${wait > 0 ? 'c-amber' : 'faint'}`)}>{wait > 0 ? fmtDur(wait) : '없음'}</td>
            <td className={cx("num r")}>{fmt(p.etb)}</td>
            <td className={cx("num r")}>{fmt(p.etu)}</td>
            <td><span className={cx(`home-ph ph-${ph}`)}>{PHASE_TEXT[ph]}</span></td>
            {showDem && <td className={cx(`num r ${cents > 0 ? 'c-red' : 'faint'}`)}>{cents > 0 ? money(cents) : '-'}</td>}
          </tr>;
      })}</tbody>
    </table>;
}
export default withStyles(ScheduleTable, [styles]);
