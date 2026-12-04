import { useState } from "react";
import Legend from "./Legend.jsx";
import Frame from "./Frame.jsx";
import { usdShort } from "../../utils/views/dmCharts.js";
import { useCssClassNames } from "../../styles/StyleScope.jsx";
function StackedBars({
  labels,
  parts,
  aria,
  note,
  onPick,
  selected = null
}) {
  const cx = useCssClassNames([]);
  const [hover, setHover] = useState(null);
  const totals = labels.map((_, i) => parts.reduce((n, p) => n + p.values[i], 0));
  const top = Math.max(1, ...totals);
  const GAP = 2;
  return <>
      <Legend items={parts} />
      <Frame labels={labels} top={top} hover={hover} setHover={setHover} aria={aria} onPick={onPick} tip={i => <>{parts.map(p => <span key={p.label}><i style={{
          background: p.color
        }} />{p.label} <b className={cx("num")}>{usdShort(p.values[i])}</b></span>)}{note?.(i)}</>}>
        {({
        x,
        y,
        band
      }) => labels.map((l, i) => {
        const bw = Math.min(32, band * 0.5);
        let base = 0;
        const segs = parts.map(p => {
          const s = {
            from: base,
            to: base + p.values[i],
            color: p.color
          };
          base += p.values[i];
          return s;
        }).filter(s => s.to > s.from);
        return <g key={l} opacity={(selected ?? hover) == null || selected === i || hover === i ? 1 : 0.45}>
              {segs.map((s, k) => {
            const y0 = y(s.from) - (k ? GAP / 2 : 0);
            const y1 = y(s.to) + (k < segs.length - 1 ? GAP / 2 : 0);
            const h = Math.max(0, y0 - y1);
            const topSeg = k === segs.length - 1;
            const r = topSeg ? Math.min(4, h) : 0;
            // 위 끝만 4px 둥글게(바닥에 붙은 쪽은 각지게)
            return <path key={k} fill={s.color} d={`M${x(i) - bw / 2},${y0} V${y1 + r} Q${x(i) - bw / 2},${y1} ${x(i) - bw / 2 + r},${y1} H${x(i) + bw / 2 - r} Q${x(i) + bw / 2},${y1} ${x(i) + bw / 2},${y1 + r} V${y0} Z`} />;
          })}
            </g>;
      })}
      </Frame>
    </>;
}
export default StackedBars;
