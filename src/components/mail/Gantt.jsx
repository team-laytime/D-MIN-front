import MlbGTick from "../reports/primitives/MlbGTick.jsx";
import MlbGGrid from "../reports/primitives/MlbGGrid.jsx";
import MlbEmpty from "../reports/primitives/MlbEmpty.jsx";
import styled from "@emotion/styled";
import { NOW, dayStart, hourOf, fmt } from "../../utils/time.js";
import { WINDOW_MIN } from "../../utils/mailGroups.js";
/** 현재부터 24시간 선석별 간트. 막대 = 접안부터 이안까지(창 밖은 잘라서), 막대 글자 = 선박명, 빨간 막대 = 체선 */
function Gantt({
  rows
}) {
  const start = NOW,
    end = NOW + WINDOW_MIN;
  const inWin = rows.filter(p => p.etb < end && p.etu > start);
  if (!inWin.length) return <MlbEmpty className={"mlb-empty"}>앞으로 24시간 안에 작업이 없습니다.</MlbEmpty>;
  const lanes = [...new Map(inWin.map(p => [p.bid, p.berth])).entries()].sort((a, b) => a[0].localeCompare(b[0], 'en', {
    numeric: true
  })).map(([id, name]) => ({
    id,
    name,
    items: inWin.filter(p => p.bid === id)
  }));
  const W = 760,
    L = 96,
    R = 8,
    top = 26,
    rowH = 26;
  const x = m => L + (Math.min(end, Math.max(start, m)) - start) / (end - start) * (W - L - R);
  const H = top + lanes.length * rowH + 6;
  const ticks = [];
  for (let m = start; m <= end; m += 180) ticks.push(m);
  const nights = [];
  for (let d = dayStart(start) - 1440; d < end; d += 1440) {
    const a = Math.max(start, d + 1200),
      b = Math.min(end, d + 1800);
    if (b > a) nights.push([a, b]);
  }
  return <MlbGantt className={"mlb-gantt"} viewBox={`0 0 ${W} ${H}`} role="img" aria-label="현재부터 24시간 선석별 작업 간트">
      {nights.map(([a, b]) => <MlbGNight key={a} x={x(a)} y={top - 4} width={x(b) - x(a)} height={H - top} className={"mlb-g-night"} />)}
      {ticks.map((m, i) => <g key={m}><MlbGGrid x1={x(m)} x2={x(m)} y1={top - 6} y2={H} className={`mlb-g-grid ${hourOf(m) === 0 ? 'day' : ''}`} /><MlbGTick x={x(m) + (i === ticks.length - 1 ? -3 : 3)} y={15} textAnchor={i === ticks.length - 1 ? 'end' : 'start'} className={`mlb-g-tick ${hourOf(m) === 0 || i === 0 ? 'day' : ''}`}>{i === 0 ? `현재 ${fmt(m).slice(6)}` : hourOf(m) === 0 ? fmt(m).slice(0, 5) : `${String(hourOf(m)).padStart(2, '0')}시`}</MlbGTick></g>)}
      {lanes.map((ln, i) => <g key={ln.id}>
          {i > 0 && <line x1={0} x2={W} y1={top + i * rowH - 1} y2={top + i * rowH - 1} className={"mlb-g-row"} />}
          <MlbGLabel x={4} y={top + i * rowH + 16} className={"mlb-g-label"}>{ln.name}</MlbGLabel>
          {ln.items.map(p => {
        const w = Math.max(3, x(p.etu) - x(p.etb));
        const name = p.name.length * 7 < w - 6 ? p.name : p.name.slice(0, Math.max(0, Math.floor((w - 10) / 7))) + (w > 30 ? '…' : '');
        return <g key={p.vid}>
                <MlbGBar x={x(p.etb)} y={top + i * rowH + 3} width={w} height={rowH - 8} rx="2" className={`mlb-g-bar ${p.dem > 0 ? 'dem' : ''}`}><title>{`${p.name} ${fmt(p.etb)} ~ ${fmt(p.etu)}`}</title></MlbGBar>
                {w > 24 && <MlbGBarT x={x(p.etb) + 4} y={top + i * rowH + 16} className={"mlb-g-bar-t"}>{name}</MlbGBarT>}
              </g>;
      })}
        </g>)}
    </MlbGantt>;
}

/** 제품(탱크 묶음)별: 재고 흐름 그래프 + 생산계획 + 입고, 출하 선박 */
export default Gantt;
const MlbGantt = styled.svg`
  width: 100%;
  height: auto;
  border: 1px solid var(--line-2);
  background: var(--bg-1);
`;
const MlbGNight = styled.rect`
  fill: var(--fg);
  opacity: 0.06;
`;
const MlbGLabel = styled.text`
  font: 600 calc(11px * var(--fs)) var(--sans);
  fill: var(--fg);
`;
const MlbGBar = styled.rect`
  fill: var(--accent);
  opacity: 0.85;

  &.night {
    fill: var(--amber);
  }
`;
const MlbGBarT = styled.text`
  font: calc(10px * var(--fs)) var(--sans);
  fill: #fff;
`;
