import styled from "@emotion/styled";
import { useMemo, Fragment } from "react";
import { dayStart, hourOf, NOW, fmt, money } from "../../utils/time.js";
import { demCents } from "../../utils/views/Timeline.js";
import { berthRowLabel } from "../../utils/dataset.js";
function Timeline({
  sim,
  scen,
  range,
  groupByPier = true,
  highlight,
  highlightLabel = '표시한 선박',
  berthIds,
  activeVid,
  onPick,
  compact = false,
  now = true,
  cursor,
  showWait = false,
  hlPier = null,
  hlBerth = null
}) {
  const span = Math.max(1, range.end - range.start);
  const pos = t => `${(t - range.start) / span * 100}%`;
  const seg = (a, b) => {
    const l = Math.max(a, range.start),
      r = Math.min(b, range.end);
    return r > l ? {
      left: pos(l),
      width: `${(r - l) / span * 100}%`
    } : null;
  };
  const hl = useMemo(() => highlight instanceof Set ? highlight : new Set(highlight ?? []), [highlight]);
  const {
    groups,
    ticks,
    nights,
    vById
  } = useMemo(() => {
    const vById = Object.fromEntries(scen.vessels.map(v => [v.id, v]));
    const byBerth = {};
    for (const p of sim.placements) (byBerth[p.bid] ??= []).push(p);
    const berths = scen.berths.filter(b => !berthIds || berthIds.includes(b.id));
    const groups = [];
    for (const b of berths) {
      const last = groups.at(-1);
      const row = {
        berth: b,
        bars: byBerth[b.id] ?? []
      };
      if (groupByPier && last?.pier === b.pier) last.rows.push(row);else groups.push({
        pier: b.pier,
        name: b.pierName,
        rows: [row]
      });
    }
    // 눈금: 6시간마다, 0시에는 날짜
    const ticks = [];
    for (let t = dayStart(range.start); t <= range.end; t += 360) if (t >= range.start) ticks.push({
      t,
      day: hourOf(t) === 0
    });
    // 야간(20시~다음 날 06시) 띠
    const nights = [];
    for (let d = dayStart(range.start) - 1440; d < range.end; d += 1440) {
      const s = seg(d + 20 * 60, d + 30 * 60);
      if (s) nights.push({
        key: d,
        style: s
      });
    }
    return {
      groups,
      ticks,
      nights,
      vById
    };
  }, [sim, scen, range, groupByPier, berthIds]); // eslint-disable-line react-hooks/exhaustive-deps

  const blocksOf = bid => (scen.blocks ?? []).filter(b => !b.berths || b.berths.includes(bid));
  const nowStyle = now && NOW >= range.start && NOW <= range.end ? {
    left: pos(NOW)
  } : null;
  // 11-25 운영 현황: 재생 중인 시각(시뮬레이션 시각)을 따라가는 세로선
  const cursorStyle = cursor != null && cursor > range.start && cursor <= range.end ? {
    left: pos(cursor)
  } : null;
  const lane = ({
    berth,
    bars
  }) => <TimelineLane className={`gt-lane ${hlPier === berth.pier || hlBerth === berth.id ? 'hl' : ''}`} key={berth.id}>
      <TimelineLabel className={"gt-label"} title={`${berth.name}, 최대 ${berth.maxDwt?.toLocaleString() ?? '-'} DWT`}>
        <TimelineCode className={"gt-code"}>{groupByPier ? berthRowLabel(berth) : berth.label ?? berth.code}</TimelineCode>
        <span className={"gt-count tiny faint num"}>{bars.length || ''}</span>
      </TimelineLabel>
      <TimelineTrack className={"gt-track"}>
        {nights.map(n => <TimelineNight key={n.key} className={"gt-night"} style={n.style} aria-hidden="true" />)}
        {ticks.map(k => <TimelineGrid key={k.t} className={`gt-grid ${k.day ? 'day' : ''}`} style={{
        left: pos(k.t)
      }} aria-hidden="true" />)}
        {blocksOf(berth.id).map((b, i) => {
        const s = seg(b.start, b.end);
        return s && <TimelineBlock key={i} className={"gt-block"} style={s} title={`${b.kind === 'WEATHER' ? '접안 금지' : '사용 불가'} ${fmt(b.start)} ~ ${fmt(b.end)}${b.source ? `, ${b.source}` : ''}`}><em>{b.kind === 'WEATHER' ? '접안 금지' : '사용 불가'}</em></TimelineBlock>;
      })}
        {/* 11-25 운영 현황: 도착부터 접안까지 기다린 시간(정박지 대기)을 막대 앞에 점선으로 */}
        {showWait && bars.map(p => {
        const eta = p.eta ?? vById[p.vid]?.eta;
        const w = eta != null && eta < p.etb ? seg(eta, p.etb) : null;
        return w && <TimelineWait key={`w-${p.vid}`} className={"gt-wait"} style={w} title={`${vById[p.vid]?.name ?? p.vid} 정박지 대기 ${fmt(eta)} ~ ${fmt(p.etb)}`}>{parseFloat(w.width) >= 6 && <em>대기 {Math.round((p.etb - eta) / 60)}시간</em>}</TimelineWait>;
      })}
        {showWait && bars.map(p => {
        const w = demCents(p) > 0 && p.le != null && p.le < p.etb ? seg(Math.max(p.le, p.eta ?? vById[p.vid]?.eta ?? p.le), Math.min(p.etb, p.hose ?? p.etb)) : null;
        return w && <TimelineWaitDem key={`wd-${p.vid}`} className={"gt-wait-dem"} style={w} aria-hidden="true" />;
      })}
        {bars.map(p => {
        const s = seg(p.etb, p.etu);
        if (!s) return null;
        const v = vById[p.vid];
        const name = p.name ?? v?.name ?? p.vid;
        const cents = demCents(p);
        // 11-25 체선이 생기는 구간(정박시간 종료 ~ 호스 분리)만 칠하고 나머지는 칠하지 않는다
        const demA = cents > 0 && p.le != null && p.hose != null ? Math.max(p.le, p.etb) : null;
        const demB = demA != null ? Math.min(p.hose, p.etu) : null;
        const fill = demA != null && demB > demA ? (() => {
          const a = (demA - p.etb) / (p.etu - p.etb) * 100,
            b = (demB - p.etb) / (p.etu - p.etb) * 100;
          return {
            background: `linear-gradient(to right, transparent ${a}%, var(--dem-fill) ${a}%, var(--dem-fill) ${b}%, transparent ${b}%), var(--gt-base)`
          };
        })() : null;
        const cls = ['gt-bar', cents > 0 && !fill && p.le == null && 'dem', p.night && 'night', hl.has(p.vid) && 'hl', p.fixed && 'fixed', activeVid === p.vid && 'active'].filter(Boolean).join(' ');
        const tip = [`${name}${v ? ` (${v.product}, ${v.dir})` : ''}`, berth.name, `접안 ${fmt(p.etb)} ~ 이안 ${fmt(p.etu)}`, p.night ? '야간 접안' : null, cents > 0 ? `예상 체선료 ${money(cents)}` : '체선 없음', hl.has(p.vid) ? highlightLabel : null, p.fixed ? '고정한 선박' : null].filter(Boolean).join('\n');
        return <TimelineBar type="button" key={p.vid} className={cls} style={fill ? {
          ...s,
          ...fill
        } : s} title={tip} onClick={() => onPick?.(p.vid)} aria-label={`${name}, ${berth.name}, ${fmt(p.etb)}부터 ${fmt(p.etu)}까지`}>
              <TimelineBarT className={"gt-bar-t"}>{name}{cents > 0 ? <TimelineTag className={"gt-tag dem"}>체선</TimelineTag> : p.night ? <TimelineTag className={"gt-tag night"}>야간</TimelineTag> : null}</TimelineBarT>
            </TimelineBar>;
      })}
        {nowStyle && <TimelineNow className={"gt-now"} style={nowStyle} aria-hidden="true" />}
        {cursorStyle && <TimelineCursor className={"gt-cursor"} style={cursorStyle} aria-hidden="true" />}
      </TimelineTrack>
    </TimelineLane>;
  return <TimelineElement className={`gt ${compact ? 'compact' : ''}`} aria-label={`${sim.label ?? ''} 선석별 간트`}>
      <TimelineAxis className={"gt-axis"}>
        <TimelineLabel className={"gt-label"}><span className={"mono tiny faint"}>KST</span></TimelineLabel>
        <TimelineTrack className={"gt-track"}>
          {ticks.map(k => <TimelineTick key={k.t} className={`gt-tick num ${k.day ? 'day' : ''}`} style={{
          left: pos(k.t)
        }}>{k.day ? fmt(k.t).slice(0, 5) : String(hourOf(k.t)).padStart(2, '0')}</TimelineTick>)}
          {nights.map(n => <TimelineNightLabel key={`nl-${n.key}`} className={"gt-night-label"} style={n.style}>야간</TimelineNightLabel>)}
          {nowStyle && <TimelineNowLabel className={"gt-now-label tiny"} style={nowStyle}>현재</TimelineNowLabel>}
          {cursorStyle && <TimelineCursorLabel className={"gt-cursor-label tiny num"} style={cursorStyle}>{fmt(cursor)}</TimelineCursorLabel>}
        </TimelineTrack>
      </TimelineAxis>
      {groups.map(g => <Fragment key={g.rows[0].berth.id}>
          {groupByPier && <TimelinePier className={"gt-pier"}><span>{g.name}</span><span className={"tiny faint num"}>{g.rows.reduce((s, r) => s + r.bars.length, 0)}척</span></TimelinePier>}
          {g.rows.map(lane)}
        </Fragment>)}
    </TimelineElement>;
}
export default Timeline;
const TimelineLane = styled.div`
  display: flex;

  & .gt-track {
    height: var(--gt-lane);
    overflow: hidden;
    border-bottom: 1px solid var(--line);
  }
`;
const TimelineLabel = styled.div`
  width: var(--gt-label);
  flex: none;
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 4px;
  padding: 0 8px 0 10px;
  color: var(--fg-2);
`;
const TimelineCode = styled.span`
  font-size: calc(11px * var(--fs));
  color: var(--fg);
`;
const TimelineTrack = styled.div`
  position: relative;
  flex: 1;
  min-width: 0;
`;
const TimelineNight = styled.div`
  position: absolute;
  top: 0;
  bottom: 0;
  background: var(--night);
  pointer-events: none;
`;
const TimelineGrid = styled.span`
  position: absolute;
  top: 0;
  bottom: 0;
  border-left: 1px solid var(--line);
  pointer-events: none;

  &.day {
    border-left-color: var(--line-3);
  }
`;
const TimelineBlock = styled.div`
  position: absolute;
  top: 0;
  bottom: 0;
  background: repeating-linear-gradient(
    135deg,
    var(--red-wash) 0 4px,
    transparent 4px 8px
  );
  border-left: 1px dashed var(--red);
  border-right: 1px dashed var(--red);

  & em {
    position: absolute;
    inset: 0;
    display: flex;
    align-items: center;
    justify-content: center;
    overflow: hidden;
    color: var(--red);
    font: 600 calc(9px * var(--fs)) var(--sans);
    font-style: normal;
    white-space: nowrap;
  }
`;
const TimelineWait = styled.span`
  position: absolute;
  top: 50%;
  height: 0;
  border-top: 2px dashed var(--amber);
  opacity: 0.9;
  z-index: 1;

  & em {
    position: absolute;
    left: 50%;
    transform: translateX(-50%);
    top: -7px;
    padding: 0 3px;
    background: var(--bg-2);
    color: var(--amber);
    font: 600 calc(9px * var(--fs)) var(--sans);
    font-style: normal;
    line-height: 12px;
    white-space: nowrap;
  }
`;
const TimelineWaitDem = styled.span`
  position: absolute;
  top: 50%;
  height: 0;
  border-top: 3px solid var(--red);
  margin-top: -0.5px;
  z-index: 1;
  pointer-events: none;
`;
const TimelineBar = styled.button`
  position: absolute;
  top: 3px;
  bottom: 3px;
  min-width: 2px;
  padding: 0 3px;
  overflow: hidden;
  border: 1px solid var(--fg-3);
  border-radius: 1px;
  background: var(--bg-4);
  color: var(--fg);
  font: calc(10px * var(--fs)) var(--mono);
  line-height: 1;
  text-align: left;
  white-space: nowrap;
  cursor: pointer;

  &.night {
    border-color: var(--amber);
    background: var(--amber-wash);
  }
  &.dem {
    border-color: var(--red);
    background: var(--dem-bg);
    color: var(--dem-fg);
  }
  &.hl {
    box-shadow: inset 0 0 0 1px var(--blue);
    border-color: var(--blue);
  }
  &.fixed {
    border-style: dashed;
    border-width: 1.5px;
  }
  &.active {
    z-index: 3;
    border-color: var(--fg);
    background: var(--line-2);
    color: var(--fg);
  }
  &:hover {
    z-index: 3;
    border-color: var(--fg);
    background: var(--line-2);
    color: var(--fg);
  }
  &:focus-visible {
    outline: 1px solid var(--accent);
    outline-offset: -2px;
    z-index: 3;
  }
  & {
    --gt-base: var(--bg-4);
    --dem-fill: color-mix(in srgb, var(--red) 55%, var(--bg-2));
    background: var(--gt-base);
  }
  &.night {
    --gt-base: var(--amber-wash);
  }
  &.active {
    --gt-base: var(--line-2);
  }
  &:hover {
    --gt-base: var(--line-2);
  }
`;
const TimelineBarT = styled.span`
  display: block;
  overflow: hidden;
  text-overflow: ellipsis;

  & {
    display: flex;
    align-items: center;
    gap: 3px;
  }
`;
const TimelineTag = styled.em`
  flex: none;
  padding: 0 3px;
  border-radius: 2px;
  font: 700 calc(8.5px * var(--fs)) var(--sans);
  font-style: normal;
  line-height: 1.4;

  &.dem {
    background: var(--red);
    color: #fff;
  }
  &.night {
    background: var(--amber);
    color: #111;
  }
`;
const TimelineNow = styled.span`
  position: absolute;
  top: 0;
  bottom: 0;
  border-left: 2px solid var(--red);
  pointer-events: none;
  z-index: 2;
`;
const TimelineCursor = styled.span`
  position: absolute;
  top: 0;
  bottom: 0;
  border-left: 2px solid var(--accent);
  pointer-events: none;
  z-index: 2;
`;
const TimelineElement = styled.div`
  --gt-lane: 22px;
  --gt-label: 74px;
  min-width: 0;
  user-select: none;
  font-size: calc(11px * var(--fs));

  &.compact {
    --gt-lane: 17px;
    --gt-label: 60px;
  }
  &.compact .gt-bar {
    top: 2px;
    bottom: 2px;
    font-size: calc(9px * var(--fs));
  }
  & {
    --gt-label: 112px;
  }
`;
const TimelineAxis = styled.div`
  display: flex;

  & .gt-track {
    height: 20px;
    border-bottom: 1px solid var(--line-2);
  }
  & .gt-night {
    display: none;
  }
`;
const TimelineTick = styled.span`
  position: absolute;
  bottom: 3px;
  transform: translateX(-50%);
  font-size: calc(9.5px * var(--fs));
  color: var(--fg-3);
  white-space: nowrap;

  &.day {
    color: var(--fg);
    font-weight: 600;
    transform: none;
    padding-left: 3px;
  }
`;
const TimelineNightLabel = styled.span`
  position: absolute;
  top: 0;
  bottom: 0;
  display: flex;
  align-items: flex-start;
  justify-content: center;
  padding-top: 1px;
  background: var(--night);
  color: var(--fg-3);
  font-size: calc(9px * var(--fs));
  pointer-events: none;
`;
const TimelineNowLabel = styled.span`
  position: absolute;
  top: 1px;
  padding-left: 3px;
  color: var(--red);
  font-weight: 600;
`;
const TimelineCursorLabel = styled.span`
  position: absolute;
  top: 1px;
  transform: translateX(-50%);
  padding: 0 4px;
  background: var(--accent);
  color: #fff;
  font-weight: 600;
  white-space: nowrap;
  z-index: 3;
`;
const TimelinePier = styled.div`
  display: flex;

  & {
    height: 18px;
    align-items: center;
    gap: 8px;
    padding: 0 10px;
    background: var(--bg-3);
    border-bottom: 1px solid var(--line);
    font-size: calc(10.5px * var(--fs));
    font-weight: 600;
    color: var(--fg-2);
  }
`;
