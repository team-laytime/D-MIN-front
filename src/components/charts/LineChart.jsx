import ownedStyles from "../claims/claims.module.css";
import { useState } from "react";
import Legend from "./Legend.jsx";
import Frame from "./Frame.jsx";
import { usdShort } from "../../utils/views/dmCharts.js";
import { useCssClassNames, withStyles } from "../../styles/StyleScope.jsx";
function LineChart({
  labels,
  series,
  aria
}) {
  const cx = useCssClassNames([ownedStyles]);
  const [hover, setHover] = useState(null);
  const top = Math.max(1, ...series.flatMap(s => s.values));
  return <>
      <Legend items={series.map(s => ({
      ...s,
      line: true
    }))} />
      <Frame labels={labels} top={top} hover={hover} setHover={setHover} aria={aria} tip={i => series.map(s => <span key={s.label}><i style={{
        background: s.color
      }} />{s.label} <b className={cx("num")}>{usdShort(s.values[i])}</b></span>)}>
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
              {s.values.map((v, i) => <circle key={i} cx={x(i)} cy={y(v)} r={hover === i ? 5 : 4} fill={s.color} className={cx("dm-dot")} />)}
              <text x={x(last) + 10} y={endY[k] + 4} className={cx("dm-end")}>{s.label}</text>
            </g>);
      }}
      </Frame>
    </>;
}
export default withStyles(LineChart, [ownedStyles]);
