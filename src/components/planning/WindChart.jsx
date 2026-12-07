import styled from "@emotion/styled";
import { WIND_LIMIT } from "../../utils/views/ScenarioInput.js";
import { fmt } from "../../utils/time.js";
/**
 * 계획 기간 풍속 선 그래프. 11-26 부두 묶음별 하역 중단 풍속(주황 점선)과 이안 기준 풍속(빨강 점선, 엔진 접안 불가 기준)을 함께 그린다.
 * 계획용으로 낮춘 기준(plan)이 있으면 그 띠도.
 */
function WindChart({
  wind,
  win,
  plan = WIND_LIMIT,
  stop = WIND_LIMIT,
  groups = []
}) {
  if (!wind.length) return <p className={"small muted"}>관측값 없음</p>;
  const W = 900,
    H = 220,
    L = 30,
    R = 8,
    T = 14,
    B = 24;
  const lines = groups.flatMap((g, gi) => [{
    v: g.stop,
    cls: 'stop',
    text: `${g.label} 하역 중단 ${g.stop}`,
    side: gi
  }, {
    v: g.leave,
    cls: 'leave',
    text: `${g.label} 이안 ${g.leave}`,
    side: gi
  }]);
  const top = Math.max(stop + 2, ...lines.map(l => l.v + 2), ...wind.map(w => w.ms));
  const x = t => L + (t - win.start) / Math.max(1, win.end - win.start) * (W - L - R);
  const y = ms => T + (1 - ms / top) * (H - T - B);
  const path = wind.map((w, i) => `${i ? 'L' : 'M'}${x(w.t).toFixed(1)},${y(w.ms).toFixed(1)}`).join(' ');
  // KST 0시 눈금 (기준 T = 09:00 KST이므로 0시는 T + 15시간 + 24시간 × n)
  const days = [];
  for (let t = win.start + ((15 * 60 - win.start) % 1440 + 1440) % 1440; t <= win.end; t += 1440) days.push(t);
  return <PiWind className={"pi-wind"} viewBox={`0 0 ${W} ${H}`} role="img" aria-label={`풍속 그래프, 최대 ${Math.max(...wind.map(w => w.ms)).toFixed(1)} m/s`}>
      {[0, 5, 10, 15, 20].filter(v => v < top).map(v => <g key={v}><PiWindGrid x1={L} x2={W - R} y1={y(v)} y2={y(v)} className={"pi-wind-grid"} /><PiWindTick x={L - 4} y={y(v) + 3} className={"pi-wind-tick"} textAnchor="end">{v}</PiWindTick></g>)}
      {days.map(t => <g key={t}><PiWindGrid x1={x(t)} x2={x(t)} y1={T} y2={H - B} className={"pi-wind-grid"} /><PiWindTick x={x(t) + 3} y={H - 5} className={"pi-wind-tick"}>{fmt(t).slice(0, 5)}</PiWindTick></g>)}
      {lines.map(l => <PiWindTh key={l.text} x1={L} x2={W - R} y1={y(l.v)} y2={y(l.v)} className={`pi-wind-th ${l.cls}`} />)}
      {/* 이름은 선을 다 그린 뒤 위에(바탕색 테두리로 선을 가림). 겹치지 않게 첫 묶음은 오른쪽, 둘째 묶음은 왼쪽에 */}
      {lines.map(l => {
      const label = `${l.text} m/s`;
      const w = [...label].reduce((n, ch) => n + (ch.charCodeAt(0) > 0x2000 ? 11 : 6.2), 0) + 6; // 글자 폭 어림 (11px 글꼴)
      const x0 = l.side ? L + 2 : W - R - w;
      return <g key={l.text}>
            <PiWindLabelBg x={x0} y={y(l.v) - 15} width={w} height={14} className={"pi-wind-label-bg"} />
            <PiWindTick x={l.side ? L + 5 : W - R - 3} y={y(l.v) - 4} className={`pi-wind-tick th ${l.cls}`} textAnchor={l.side ? 'start' : 'end'}>{label}</PiWindTick>
          </g>;
    })}
      {plan < stop && <>
        <PiWindMargin x={L} y={y(stop)} width={W - R - L} height={y(plan) - y(stop)} className={"pi-wind-margin"} />
        <PiWindPlan x1={L} x2={W - R} y1={y(plan)} y2={y(plan)} className={"pi-wind-plan"} />
        <PiWindTick x={W - R} y={y(plan) + 12} className={"pi-wind-tick plan"} textAnchor="end">계획 기준 {plan} m/s</PiWindTick>
      </>}
      <PiWindLine d={path} className={"pi-wind-line"} />
      {wind.filter(w => w.thunder || w.typhoon).map(w => <PiWindAlert key={w.t} cx={x(w.t)} cy={y(w.ms)} r={2.5} className={"pi-wind-alert"} />)}
    </PiWind>;
}

/** 11-25 받은 메일의 조건 변경 요청: 여기서 바로 반영하거나 반영하지 않기로 정한다. 반영하면 계획 조건에 들어가고, 후보는 「다시 계산」해야 바뀐다 */
/**
 * 11-26 받은 메일의 조건 변경: 체크리스트로 반영할 메일을 고르고, 화면 위 「후보 비교」를 누르면 한꺼번에 결정한다
 *   (체크한 것 반영 · 나머지 반영하지 않음 → 바뀐 조건으로 후보를 다시 계산하고 후보 비교로). 결정 뒤에는 「결정 되돌리기」.
 *   메일을 누르면 원본이 팝업으로 뜬다.
 */
export default WindChart;
const PiWind = styled.svg`
  width: 100%;
  height: auto;
  display: block;
`;
const PiWindGrid = styled.line`
  stroke: var(--line);
  stroke-width: 1;
`;
const PiWindTick = styled.text`
  font: calc(9px * var(--fs)) var(--mono);
  fill: var(--fg-3);

  &.limit {
    fill: var(--red);
  }
  &.plan {
    fill: var(--amber);
  }
  &.th.stop {
    fill: var(--amber);
  }
  &.th.leave {
    fill: var(--red);
  }
`;
const PiWindTh = styled.line`
  stroke-width: 1;
  stroke-dasharray: 4 3;

  &.stop {
    stroke: var(--amber);
  }
  &.leave {
    stroke: var(--red);
  }
`;
const PiWindLabelBg = styled.rect`
  fill: var(--bg-2);
`;
const PiWindMargin = styled.rect`
  fill: color-mix(in srgb, var(--amber) 10%, transparent);
`;
const PiWindPlan = styled.line`
  stroke: var(--amber);
  stroke-width: 1.5;
`;
const PiWindLine = styled.path`
  fill: none;
  stroke: var(--blue);
  stroke-width: 1.4;
`;
const PiWindAlert = styled.circle`
  fill: var(--red);
`;
