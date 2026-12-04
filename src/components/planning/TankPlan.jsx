import TpHead from "./primitives/TpHead.jsx";
import Tp from "./primitives/Tp.jsx";
import styled from "@emotion/styled";
import { fmt } from "../../utils/time.js";
/** 생산계획과 탱크 재고: 탱크 묶음마다 시간별 재고 흐름(기존 계획대로, 최적화 전), 안전 범위 띠, 주별 생산, 공정 투입 */
function TankPlan({
  tanks,
  basis = '기존 계획대로',
  win,
  safe,
  inputs
}) {
  if (!tanks.length) return null;
  const weeks = tanks[0].weeks;
  const W = 600,
    H = 56;
  // 시간축: 기준 시각부터 계획 창 끝까지. 0시 눈금
  const t0 = win.start,
    t1 = win.end;
  const x = t => (t - t0) / Math.max(1, t1 - t0) * W;
  const days = [];
  for (let t = t0 + ((15 * 60 - t0) % 1440 + 1440) % 1440; t < t1; t += 1440) days.push(t);
  const rate = r => r == null ? '-' : r >= 0 ? `생산 ${Math.round(r).toLocaleString()}` : `투입 ${Math.round(-r).toLocaleString()}`;
  const [lo, hi] = safe;
  const y = pct => H - Math.max(0, Math.min(100, pct)) / 100 * H;
  return <Tp className={"tp"}>
      <TpHead className={"tp-head"}>
        <h3>생산계획과 탱크 재고</h3>
        <TpInputs className={"tp-inputs"}>{inputs}</TpInputs>
      </TpHead>
      <TpTable className={"tp-table"}>
        <colgroup><TpCName className={"tp-c-name"} /><TpCNow className={"tp-c-now"} /><col />{weeks.map(w => <TpCRate key={w.from} className={"tp-c-rate"} />)}</colgroup>
        <thead>
          <tr>
            <th>탱크 묶음</th>
            <th className={"r"}>현재</th>
            <TpAxisH className={"tp-axis-h"}>
              <TpAxisT className={"tp-axis-t"}>재고 흐름 <small>{basis}</small></TpAxisT>
              <TpAxis className={"tp-axis"} viewBox={`0 0 ${W} 14`} preserveAspectRatio="none" aria-hidden="true">
                {days.map(t => <line key={t} x1={x(t)} x2={x(t)} y1={8} y2={14} />)}
              </TpAxis>
              <TpDays className={"tp-days"}>{days.map(t => <span key={t} style={{
                left: `${x(t) / W * 100}%`
              }}>{fmt(t).slice(0, 5)}</span>)}</TpDays>
            </TpAxisH>
            {weeks.map((w, i) => <th key={w.from} className={"r"}>{i === 0 ? '이번 주' : `${fmt(w.from).slice(0, 5)}부터`} <small>t/h</small></th>)}
          </tr>
        </thead>
        <tbody>
          {tanks.map(t => {
          const f = t.base;
          const step = f?.step ?? 60;
          const fs = f?.start ?? null;
          const pts = f ? f.lv.map((lv, i) => [x(fs + i * step), y(lv / t.cap * 100), lv / t.cap * 100]).filter(([px]) => px >= 0 && px <= W) : [];
          const line = pts.map(([px, py], i) => `${i ? 'L' : 'M'}${px.toFixed(1)},${py.toFixed(1)}`).join(' ');
          const minP = pts.length ? Math.min(...pts.map(p => p[2])) : null;
          const maxP = pts.length ? Math.max(...pts.map(p => p[2])) : null;
          const out = pts.some(p => p[2] < lo || p[2] >= hi);
          const known = t.cap != null && t.start != null; // 용량 · 기준 시각 재고는 후보 A를 계산하면 채워진다
          const now = known ? t.start / t.cap * 100 : null;
          return <tr key={t.name}>
                <th>{t.name}{t.count != null && <small>{t.count}개</small>}</th>
                <td className={"r tp-now"}><b>{now != null ? `${now.toFixed(0)}%` : '—'}</b></td>
                <TpSpark className={"tp-spark"}>
                  {!known ? <TpWait className={"tp-wait"}>재고 흐름은 후보 계산 뒤에 표시</TpWait> : <>
                  <svg viewBox={`0 0 ${W} ${H}`} preserveAspectRatio="none" role="img" aria-label={`${t.name} 재고 ${minP?.toFixed(0)}~${maxP?.toFixed(0)}%`}>
                    <TpBand x={0} y={y(hi)} width={W} height={y(lo) - y(hi)} className={"tp-band"} />
                    {days.map(d => <TpGrid key={d} x1={x(d)} x2={x(d)} y1={0} y2={H} className={"tp-grid"} />)}
                    <TpArea d={`${line} L${pts.at(-1)?.[0] ?? 0},${H} L0,${H} Z`} className={"tp-area"} />
                    <TpLine d={line} className={`tp-line ${out ? 'out' : ''}`} vectorEffect="non-scaling-stroke" />
                  </svg>
                  <TpRange className={"tp-range"}>{minP != null ? `${minP.toFixed(0)}~${maxP.toFixed(0)}%` : '-'}</TpRange>
                  </>}
                </TpSpark>
                {weeks.map((w, i) => {
              const r = t.weeks[i]?.rate;
              return <TpRate key={w.from} className={`r tp-rate ${r >= 0 ? 'up' : 'down'}`}>{rate(r)}</TpRate>;
            })}
              </tr>;
        })}
        </tbody>
      </TpTable>
    </Tp>;
}

/** 기준 시각에 이미 접안해 작업 중인 배: 예상 이안 시각부터 그 선석에 계획 대상 배가 들어갈 수 있다 */
export default TankPlan;
const TpInputs = styled.div`
  margin-left: auto;
  display: flex;
  gap: 22px;

  & {
    align-items: center;
  }
`;
const TpTable = styled.table`
  width: 100%;
  border-collapse: collapse;
  table-layout: fixed;

  & thead th {
    height: 38px;
    padding: 0 16px;
    background: var(--bg-3);
    border-bottom: 1px solid var(--line-2);
    color: var(--fg-2);
    font-size: calc(12.5px * var(--fs));
    font-weight: 600;
    text-align: left;
  }
  & thead th.r {
    text-align: right;
  }
  & thead th span {
    color: var(--fg-3);
    font-weight: 500;
    margin-left: 2px;
  }
  & tbody th {
    height: 48px;
    padding: 0 16px;
    border-bottom: 1px solid var(--line);
    font-size: calc(13.5px * var(--fs));
    text-align: left;
  }
  & tbody td {
    height: 48px;
    padding: 0 16px;
    border-bottom: 1px solid var(--line);
    font-size: calc(13.5px * var(--fs));
    text-align: left;
  }
  & tbody tr:last-child th {
    border-bottom: 0;
  }
  & tbody tr:last-child td {
    border-bottom: 0;
  }
  & tbody th {
    font-weight: 600;
    color: var(--fg);
  }
  & td.r {
    text-align: right;
  }
  & thead th small {
    color: var(--fg-3);
    font-weight: 500;
    font-size: calc(11.5px * var(--fs));
    margin-left: 6px;
  }
  & tbody th small {
    color: var(--fg-3);
    font-weight: 500;
    font-size: calc(11.5px * var(--fs));
    margin-left: 6px;
  }
  & tbody td.tp-now b {
    font-size: calc(15px * var(--fs));
    font-variant-numeric: tabular-nums;
  }
  & thead th.tp-axis-h {
    height: 50px;
  }
  & tbody td.tp-rate {
    font-size: calc(13px * var(--fs));
  }
  & tbody th {
    height: 66px;
  }
  & tbody td {
    height: 66px;
  }
`;
const TpCName = styled.col`
  width: 17%;

  & {
    width: 15%;
  }
`;
const TpCNow = styled.col`
  width: 9%;
`;
const TpCRate = styled.col`
  width: 12%;
`;
const TpAxisH = styled.th`
  position: relative;
  padding-top: 4px !important;
  padding-bottom: 4px !important;
`;
const TpAxisT = styled.span`
  display: block;
`;
const TpAxis = styled.svg`
  display: none;
`;
const TpDays = styled.div`
  position: relative;
  height: 14px;
  margin-right: 64px;

  & span {
    position: absolute;
    transform: translateX(-50%);
    color: var(--fg-3);
    font-size: calc(11px * var(--fs));
    font-weight: 500;
  }
`;
const TpSpark = styled.td`
  position: relative;
  padding-right: 80px !important;

  & svg {
    display: block;
    width: 100%;
    height: 40px;
  }
  & svg {
    height: 52px;
  }
`;
const TpWait = styled.span`
  display: block;
  padding: 0 8px;
  color: var(--fg-3);
  font-size: calc(12px * var(--fs));
`;
const TpBand = styled.rect`
  fill: color-mix(in srgb, var(--green) 12%, transparent);
`;
const TpGrid = styled.line`
  stroke: var(--line);
  stroke-width: 1;
  vector-effect: non-scaling-stroke;
`;
const TpArea = styled.path`
  fill: color-mix(in srgb, var(--blue) 14%, transparent);
`;
const TpLine = styled.path`
  fill: none;
  stroke: var(--blue);
  stroke-width: 1.8;

  &.out {
    stroke: var(--amber);
  }
`;
const TpRange = styled.span`
  position: absolute;
  right: 14px;
  top: 50%;
  transform: translateY(-50%);
  color: var(--fg-2);
  font-size: calc(12.5px * var(--fs));
  font-variant-numeric: tabular-nums;
`;
const TpRate = styled.td`
  font-variant-numeric: tabular-nums;
  color: var(--fg);

  &.down {
    color: var(--fg-2);
  }
`;
