import styled from "@emotion/styled";
import useWidth from "../../hooks/charts/useWidth.js";
import { ticks, PAD, H, usdShort } from "../../utils/views/dmCharts.js";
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
  const [ref, W] = useWidth();
  const ys = ticks(top);
  const maxY = ys[ys.length - 1];
  const x = i => PAD.l + (W - PAD.l - PAD.r) * (i + 0.5) / labels.length;
  const y = v => PAD.t + (H - PAD.t - PAD.b) * (1 - v / maxY);
  const band = (W - PAD.l - PAD.r) / labels.length;
  return <ClaimChart className={"dm-chart"} ref={ref} onMouseLeave={() => setHover(null)}>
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
            <ClaimGrid x1={PAD.l} x2={W - PAD.r} y1={y(v)} y2={y(v)} className={"dm-grid"} />
            <ClaimAxis x={PAD.l - 8} y={y(v) + 4} textAnchor="end" className={"dm-axis"}>{usdShort(v)}</ClaimAxis>
          </g>)}
        {labels.map((l, i) => <ClaimAxis key={l} x={x(i)} y={H - 8} textAnchor="middle" className={"dm-axis"}>{l}</ClaimAxis>)}
        {hover != null && <ClaimCross x1={x(hover)} x2={x(hover)} y1={PAD.t} y2={H - PAD.b} className={"dm-cross"} />}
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
      {hover != null && <ClaimTip className={"dm-tip"} style={{
      left: `${x(hover) / W * 100}%`
    }} role="status">
          <b>{labels[hover]}</b>
          {tip(hover)}
        </ClaimTip>}
    </ClaimChart>;
}
export default Frame;
const ClaimChart = styled.div`
  --s-claim: #338ced;
  --s-paid: #e76624;
  --s-saved: #00a888;
  --s-base: #3a4654;

  html:root[data-theme='light'] & {
    --s-claim: #257de0;
    --s-paid: #f47230;
    --s-saved: #00b894;
    --s-base: #c4ccd5;
  }
  & {
    position: relative;
  }
  & svg {
    display: block;
    overflow: visible;
  }
  & svg:focus-visible {
    outline: 2px solid var(--accent);
    outline-offset: 2px;
  }
`;
const ClaimGrid = styled.line`
  stroke: var(--line);
  stroke-width: 1;
`;
const ClaimAxis = styled.text`
  fill: var(--fg-3);
  font-size: 11px;
  font-family: var(--mono);
`;
const ClaimCross = styled.line`
  stroke: var(--fg-3);
  stroke-width: 1;
  stroke-dasharray: 3 3;
`;
const ClaimTip = styled.div`
  position: absolute;
  top: 4px;
  transform: translateX(-50%);
  pointer-events: none;
  background: var(--bg-3, var(--bg-2));
  border: 1px solid var(--line);
  padding: 6px 10px;
  display: flex;
  flex-direction: column;
  gap: 2px;
  font-size: 12px;
  white-space: nowrap;
  box-shadow: 0 4px 14px rgb(0 0 0 / 0.25);
  z-index: 2;

  & i {
    display: inline-block;
    width: 10px;
    height: 10px;
    border-radius: 2px;
    margin-right: 6px;
    vertical-align: -1px;
  }
`;
