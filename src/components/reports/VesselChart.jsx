import ownedStyles from "./reports.module.css";
import { fill } from "../../utils/views/ReportCharts.js";
import { moneyShort } from "../../utils/time.js";
import { useCssClassNames, withStyles } from "../../styles/StyleScope.jsx";
function VesselChart({
  rows,
  series,
  selId
}) {
  const cx = useCssClassNames([ownedStyles]);
  if (!rows.length) return <p className={cx("small muted")}>체선이 생기는 선박이 없습니다.</p>;
  const max = Math.max(...rows.flatMap(r => r.values.map(v => v.cents)), 1);
  const W = 640,
    labelW = 120,
    valueW = 64,
    bar = 6,
    gap = 1,
    pad = 9;
  const groupH = series.length * (bar + gap) + pad;
  const barW = W - labelW - valueW;
  const H = rows.length * groupH + 4;
  return <figure className={cx("rpt-figure")}>
      <svg className={cx("rpt-chart")} viewBox={`0 0 ${W} ${H}`} role="img" aria-label="선박별 예상 체선료 상위">
        {rows.map((r, gi) => {
        const gy = gi * groupH + 2;
        const selV = r.values.find(v => v.id === selId);
        return <g key={r.vid}>
              <text x={0} y={gy + series.length * (bar + gap) / 2 + 4} className={cx("rpt-chart-label small")}>{r.name}</text>
              {r.values.map((v, si) => {
            const w = v.cents ? Math.max(2, v.cents / max * barW) : 0;
            const y = gy + si * (bar + gap);
            return w > 0 && <rect key={v.id} x={labelW} y={y} width={w} height={bar} fill={fill(v.id, selId)} stroke={v.id === 'BASE' ? 'var(--fg-2)' : 'none'} strokeWidth="1" />;
          })}
              <text x={W - valueW + 6} y={gy + series.length * (bar + gap) / 2 + 4} className={cx("rpt-chart-tick")} fill="var(--accent)">{selV?.cents ? moneyShort(selV.cents) : '-'}</text>
              <line x1={labelW} x2={W} y1={gy + groupH - pad / 2} y2={gy + groupH - pad / 2} stroke="var(--line)" />
            </g>;
      })}
      </svg>
      <figcaption className={cx("rpt-legend")}>
        {series.map(s => <span key={s.id}><i style={{
          background: s.id === 'BASE' ? 'transparent' : fill(s.id, selId),
          border: s.id === 'BASE' ? '1px solid var(--fg-2)' : 0
        }} />{s.label}</span>)}
        <span className={cx("faint")}>오른쪽 숫자 = 선택한 안의 그 배 체선료</span>
      </figcaption>
    </figure>;
}
export default withStyles(VesselChart, [ownedStyles]);
