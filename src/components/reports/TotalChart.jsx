import ReportChartLabel from "./primitives/ReportChartLabel.jsx";
import ReportChart from "./primitives/ReportChart.jsx";
import styled from "@emotion/styled";
import { fill } from "../../utils/views/ReportCharts.js";
import { money } from "../../utils/time.js";
function TotalChart({
  rows,
  selId
}) {
  const max = Math.max(...rows.map(r => r.total), 1);
  const W = 640,
    rowH = 28,
    labelW = 92,
    valueW = 110;
  const barW = W - labelW - valueW;
  return <ReportChart className={"rpt-chart"} viewBox={`0 0 ${W} ${rows.length * rowH + 6}`} role="img" aria-label="안별 총 예상 체선료">
      {rows.map((r, i) => {
      const y = i * rowH + 4;
      const w = Math.max(2, r.total / max * barW);
      return <g key={r.id}>
            <ReportChartLabel x={0} y={y + 15} className={"rpt-chart-label"} fontWeight={r.id === selId ? 600 : 400}>{r.label}</ReportChartLabel>
            <rect x={labelW} y={y + 3} width={barW} height={16} fill="var(--bg-3)" />
            <rect x={labelW} y={y + 3} width={w} height={16} fill={fill(r.id, selId)} stroke={r.baseline ? 'var(--fg-2)' : 'none'} strokeDasharray={r.baseline ? '3 2' : undefined} />
            <ReportChartValue x={labelW + barW + 8} y={y + 15} className={"rpt-chart-value"} fill={r.id === selId ? 'var(--accent)' : 'currentColor'}>{money(r.total)}</ReportChartValue>
          </g>;
    })}
    </ReportChart>;
}
export default TotalChart;
const ReportChartValue = styled.text`
  font-family: var(--mono);
  font-size: calc(11.5px * var(--fs));
`;
