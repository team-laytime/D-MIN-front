import ownedStyles from "../claims/claims.module.css";
import useWidth from "../../hooks/charts/useWidth.js";
import { ticks, PAD, H, usdShort } from "../../utils/views/dmCharts.js";
import { useCssClassNames, withStyles } from "../../styles/StyleScope.jsx";
function Frame({
  labels,
  top,
  hover,
  setHover,
  children,
  tip,
  aria,
  onPick
}) {
  const cx = useCssClassNames([ownedStyles]);
  const [ref, W] = useWidth();
  const ys = ticks(top);
  const maxY = ys[ys.length - 1];
  const x = i => PAD.l + (W - PAD.l - PAD.r) * (i + 0.5) / labels.length;
  const y = v => PAD.t + (H - PAD.t - PAD.b) * (1 - v / maxY);
  const band = (W - PAD.l - PAD.r) / labels.length;
  return <div className={cx("dm-chart")} ref={ref} onMouseLeave={() => setHover(null)}>
      <svg width={W} height={H} viewBox={`0 0 ${W} ${H}`} role="img" aria-label={aria} tabIndex={0} onKeyDown={e => {
      if (e.key === 'ArrowRight') setHover(h => Math.min(labels.length - 1, (h ?? -1) + 1));
      if (e.key === 'ArrowLeft') setHover(h => Math.max(0, (h ?? labels.length) - 1));
      if (e.key === 'Escape') setHover(null);
      if (onPick && hover != null && (e.key === 'Enter' || e.key === ' ')) {
        e.preventDefault();
        onPick(hover);
      }
    }} onBlur={() => setHover(null)}>
        {ys.map(v => <g key={v}>
            <line x1={PAD.l} x2={W - PAD.r} y1={y(v)} y2={y(v)} className={cx("dm-grid")} />
            <text x={PAD.l - 8} y={y(v) + 4} textAnchor="end" className={cx("dm-axis")}>{usdShort(v)}</text>
          </g>)}
        {labels.map((l, i) => <text key={l} x={x(i)} y={H - 8} textAnchor="middle" className={cx("dm-axis")}>{l}</text>)}
        {hover != null && <line x1={x(hover)} x2={x(hover)} y1={PAD.t} y2={H - PAD.b} className={cx("dm-cross")} />}
        {children({
        x,
        y,
        band
      })}
        {/* 맞히기 쉬운 영역: 표시보다 넓게 달마다 한 칸 */}
        {labels.map((l, i) => <rect key={l} x={x(i) - band / 2} y={PAD.t} width={band} height={H - PAD.t - PAD.b} fill="transparent" onMouseEnter={() => setHover(i)} onClick={onPick ? () => onPick(i) : undefined} style={onPick ? {
        cursor: 'pointer'
      } : undefined} />)}
      </svg>
      {hover != null && <div className={cx("dm-tip")} style={{
      left: `${x(hover) / W * 100}%`
    }} role="status">
          <b>{labels[hover]}</b>
          {tip(hover)}
        </div>}
    </div>;
}
export default withStyles(Frame, [ownedStyles]);
