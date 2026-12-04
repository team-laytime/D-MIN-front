import styled from "@emotion/styled";
import { useState } from "react";
import Legend from "./Legend.jsx";
import Frame from "./Frame.jsx";
import { usdShort } from "../../utils/views/dmCharts.js";
function LineChart({
  labels,
  series,
  aria
}) {
  const [hover, setHover] = useState(null);
  const top = Math.max(1, ...series.flatMap(s => s.values));
  return <>
      <Legend items={series.map(s => ({
      ...s,
      line: true
    }))} />
      <Frame labels={labels} top={top} hover={hover} setHover={setHover} aria={aria} tip={i => series.map(s => <span key={s.label}><i style={{
        background: s.color
      }} />{s.label} <b className={"num"}>{usdShort(s.values[i])}</b></span>)}>
        {({
        x,
        y
      }) => {
        // 끝점 이름: 겹치면(14px 안) 위아래로 벌린다
        const last = labels.length - 1;
        const ends = series.map((s, k) => ({
          k,
          y: y(s.values[last])
        })).sort((a, b) => a.y - b.y);
        for (let j = 1; j < ends.length; j++) if (ends[j].y - ends[j - 1].y < 14) ends[j].y = ends[j - 1].y + 14;
        const endY = Object.fromEntries(ends.map(e => [e.k, e.y]));
        return series.map((s, k) => <g key={s.label}>
              <polyline points={s.values.map((v, i) => `${x(i)},${y(v)}`).join(' ')} fill="none" stroke={s.color} strokeWidth="2" strokeLinejoin="round" />
              {s.values.map((v, i) => <ClaimDot key={i} cx={x(i)} cy={y(v)} r={hover === i ? 5 : 4} fill={s.color} className={"dm-dot"} />)}
              <ClaimEnd x={x(last) + 10} y={endY[k] + 4} className={"dm-end"}>{s.label}</ClaimEnd>
            </g>);
      }}
      </Frame>
    </>;
}
export default LineChart;
const ClaimDot = styled.circle`
  stroke: var(--bg-2);
  stroke-width: 2;
`;
const ClaimEnd = styled.text`
  fill: var(--fg-2);
  font-size: 12px;
`;
