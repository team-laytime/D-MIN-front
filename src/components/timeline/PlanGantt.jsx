import { PgPopAnimation } from "../../styles/animations.js";
import styled from "@emotion/styled";
import { useRef, useState, useLayoutEffect, useMemo, useEffect, Fragment } from "react";
import { LABEL_W, PX_PER_H, demCentsOf, demMinOf, WAIT_PX, hm } from "../../utils/views/PlanGantt.js";
import { dayStart, hourOf, NOW, fmt, money } from "../../utils/time.js";
import { berthRowLabel } from "../../utils/dataset.js";
import { Icon } from "@blueprintjs/core";
import RiskContext from "../risks/RiskContext.jsx";
import Detail from "./Detail.jsx";
function PlanGantt({
  sim,
  sims,
  scen,
  range,
  focus,
  onFocus,
  changed,
  loading = false,
  risks = [],
  refId,
  onPick,
  activeVid,
  berthIds,
  cursor,
  showWait = false,
  hlPier = null,
  hlBerth = null,
  fit = false
}) {
  // 11-26 fit: 영역 폭에 맞춰 1시간 폭을 정한다 (창 크기가 바뀌면 다시)
  const areaRef = useRef(null);
  const [areaW, setAreaW] = useState(0);
  useLayoutEffect(() => {
    if (!fit || !areaRef.current) return;
    const ro = new ResizeObserver(([e]) => setAreaW(e.contentRect.width));
    ro.observe(areaRef.current);
    return () => ro.disconnect();
  }, [fit]);
  const hours = (range.end - range.start) / 60;
  const pxh = fit && areaW ? Math.max(2, (areaW - LABEL_W - 2) / hours) : PX_PER_H;
  const W = Math.round(hours * pxh);
  const x = t => (Math.min(Math.max(t, range.start), range.end) - range.start) / 60 * pxh;
  const vById = useMemo(() => Object.fromEntries(scen.vessels.map(v => [v.id, v])), [scen]);
  const bById = useMemo(() => Object.fromEntries(scen.berths.map(b => [b.id, b])), [scen]);
  const name = vid => vById[vid]?.name ?? sim.placements.find(p => p.vid === vid)?.name ?? scen.nameByCall?.[vid.split('-')[0]] ?? vid.split('-')[0];
  const groups = useMemo(() => {
    const byBerth = {};
    for (const p of sim.placements) (byBerth[p.bid] ??= []).push(p);
    const gs = [];
    for (const b of scen.berths) {
      if (berthIds && !berthIds.includes(b.id)) continue;
      const row = {
        berth: b,
        bars: (byBerth[b.id] ?? []).filter(p => p.etu > range.start && p.etb < range.end).sort((p, q) => p.etb - q.etb)
      };
      if (gs.at(-1)?.pier === b.pier) gs.at(-1).rows.push(row);else gs.push({
        pier: b.pier,
        name: b.pierName,
        rows: [row]
      });
    }
    return gs;
  }, [sim, scen, range, berthIds]);

  const showNow = NOW >= range.start && NOW <= range.end;
  // 눈금 6시간, 0시에 날짜. 야간 20~06시 띠
  const {
    ticks,
    nights
  } = useMemo(() => {
    const ticks = [],
      nights = [];
    for (let t = dayStart(range.start); t <= range.end; t += 360) if (t >= range.start) ticks.push({
      t,
      day: hourOf(t) === 0
    });
    for (let d = dayStart(range.start) - 1440; d < range.end; d += 1440) {
      const s = Math.max(d + 20 * 60, range.start),
        e = Math.min(d + 30 * 60, range.end);
      if (e > s) nights.push({
        key: d,
        s,
        e
      });
    }
    return {
      ticks,
      nights
    };
  }, [range]);
  const dayNearNow = showNow && ticks.some(k => k.day && Math.abs(x(NOW) - x(k.t)) < 44);

  // FLIP: 다시 그리기 전 자리에서 새 자리로 미끄러지듯 이동
  const boxRef = useRef(null);
  const last = useRef(new Map());
  useLayoutEffect(() => {
    const box = boxRef.current;
    if (!box) return;
    const c = box.getBoundingClientRect();
    const next = new Map();
    for (const el of box.querySelectorAll('.pg-bar')) {
      const r = el.getBoundingClientRect();
      const pos = {
        x: r.left - c.left,
        y: r.top - c.top
      };
      const prev = last.current.get(el.dataset.vid);
      if (prev && (Math.abs(prev.x - pos.x) > 1 || Math.abs(prev.y - pos.y) > 1)) {
        el.animate([{
          transform: `translate(${prev.x - pos.x}px, ${prev.y - pos.y}px)`
        }, {
          transform: 'none'
        }], {
          duration: 650,
          easing: 'cubic-bezier(.2,.7,.2,1)'
        });
      }
      next.set(el.dataset.vid, pos);
    }
    last.current = next;
  }, [sim]);

  // 밖(표 · 리스크)에서 배를 짚으면 그 막대로 화면을 옮긴다
  useEffect(() => {
    if (!focus?.scroll || !focus.vid) return;
    const bar = boxRef.current?.querySelector(`.pg-bar[data-vid="${CSS.escape(focus.vid)}"]`);
    // 후보를 바꾸며 짚으면 막대가 미끄러지는 중(FLIP)이라 옛 자리로 스크롤된다. 그 막대의 미끄러짐은 끝낸 뒤 옮긴다
    bar?.getAnimations?.().forEach(a => a.finish());
    bar?.scrollIntoView({
      block: 'center',
      inline: 'center',
      behavior: 'smooth'
    });
  }, [focus?.seq]); // eslint-disable-line react-hooks/exhaustive-deps

  useEffect(() => {
    const onKey = e => {
      if (e.key === 'Escape' && focus?.vid) onFocus(null);
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [focus?.vid, onFocus]);
  const showCursor = cursor != null && cursor > range.start && cursor <= range.end;
  const focusVid = onPick ? activeVid : focus?.vid;
  const bg = <>
      {nights.map(n => <GanttNight key={n.key} className={"pg-night"} style={{
      left: x(n.s),
      width: x(n.e) - x(n.s)
    }} />)}
      {ticks.map(k => <GanttVline key={k.t} className={`pg-vline ${k.day ? 'day' : ''}`} style={{
      left: x(k.t)
    }} />)}
      {NOW >= range.start && NOW <= range.end && <GanttNow className={"pg-now"} style={{
      left: x(NOW)
    }} />}
      {showCursor && <GanttCursor className={"pg-cursor"} style={{
      left: x(cursor)
    }} />}
    </>;
  const row = ({
    berth,
    bars
  }) => {
    let prevEnd = 0;
    const waits = [],
      labels = [];
    const els = bars.map(p => {
      const left = x(p.etb),
        width = Math.max(x(p.etu) - left - 2, 4);
      const cents = demCentsOf(p),
        dmin = demMinOf(p);
      let hatch = null;
      if (cents > 0 && p.le != null && p.hose != null) {
        const s = Math.max(p.le, p.etb),
          e = Math.min(p.hose, p.etu);
        if (e > s) hatch = <GanttDem className={"pg-dem"} style={{
          left: x(s) - left - 1.5,
          width: x(e) - x(s)
        }} />;
        if (p.le < p.etb && p.etb > range.start) {
          const len = Math.min(WAIT_PX, left - prevEnd);
          if (len >= 3) waits.push(<GanttDemWait key={`w-${p.vid}`} className={"pg-dem-wait"} style={{
            left: left - len,
            width: len
          }} title={`${name(p.vid)} 정박지 대기 중 체선 시작 ${fmt(p.le)}`} />);
        }
      }
      if (cents > 0) labels.push(<GanttDemLabel key={`l-${p.vid}`} className={"pg-dem-label"} style={{
        width: left + width
      }}><span>{dmin ? `${hm(dmin)} · ` : ''}{money(cents)}</span></GanttDemLabel>);
      if (showWait) {
        const eta = p.eta ?? vById[p.vid]?.eta;
        if (eta != null && eta < p.etb && p.etb > range.start) {
          const a = x(eta),
            len = left - a;
          if (len >= 4) waits.push(<GanttWait key={`q-${p.vid}`} className={"pg-wait"} style={{
            left: a,
            width: len - 1
          }} title={`${name(p.vid)} 정박지 대기 ${fmt(eta)} ~ ${fmt(p.etb)}`}>{len >= 60 && <em>대기 {hm(p.etb - eta)}</em>}</GanttWait>);
        }
      }
      prevEnd = Math.max(prevEnd, left + width + 2);
      const on = focusVid === p.vid;
      const cls = ['pg-bar', p.fixed && 'pinned', cents > 0 && !hatch && 'dem', changed?.has(p.vid) && 'chg', on ? 'focus' : !onPick && focusVid ? 'dim' : ''].filter(Boolean).join(' ');
      const tip = `${vById[p.vid]?.fullName ?? name(p.vid)} · ${berth.label ?? berth.code} · ${fmt(p.etb)} ~ ${fmt(p.etu)}${cents ? ` · 체선 ${hm(dmin)} ${money(cents)}` : ''}${changed?.has(p.vid) ? ` · 후보 ${refId}와 부두가 다름` : ''}`;
      return <GanttBar type="button" key={p.vid} data-vid={p.vid} className={cls} style={{
        left,
        width
      }} title={tip} onClick={e => {
        e.stopPropagation();
        if (onPick) onPick(p.vid);else onFocus(on ? null : p.vid);
      }} aria-label={tip} aria-pressed={on}>
          {hatch}
          <GanttBarT className={"pg-bar-t"}>{p.fixed && <Icon icon="lock" size={11} />}{name(p.vid)}</GanttBarT>
        </GanttBar>;
    });
    return <GanttRow className={`pg-row ${labels.length ? 'has-dem' : ''} ${hlPier === berth.pier || hlBerth === berth.id ? 'hl' : ''}`} key={berth.id}>
        <GanttLabel className={"pg-label"}><GanttBerth className={"pg-berth"} title={`${berth.name}, 최대 ${berth.maxDwt?.toLocaleString() ?? '-'} DWT`}>{berthRowLabel(berth)}</GanttBerth><GanttCnt className={"pg-cnt"}>{bars.length || ''}</GanttCnt></GanttLabel>
        <GanttTrack className={"pg-track"} style={{
        width: W
      }}>{bg}{waits}{els}{labels}</GanttTrack>
      </GanttRow>;
  };
  const fp = !onPick && focus?.vid && sim.placements.find(p => p.vid === focus.vid);
  const rk = !onPick && focus?.risk && focus.riskSim === sim.id ? focus.risk : null; // 다른 후보로 바꾸면 그 리스크 카드는 닫는다
  return <GanttArea className={"pg-area"} ref={areaRef}>
      <GanttWrap className={"pg-wrap"}>
        <GanttCanvas className={`pg ${loading ? 'loading' : ''}`} ref={boxRef} style={{
        width: W + LABEL_W
      }} onClick={() => !onPick && focus?.vid && onFocus(null)}>
          <GanttRowGanttAxis className={"pg-row pg-axis"}>
            <GanttLabel className={"pg-label"}><span className={"faint"}>KST</span></GanttLabel>
            <GanttTrack className={"pg-track"} style={{
            width: W
          }}>
              {/* 12-05 '현재' 글자 자리(오른쪽 약 34px)에 걸리는 시각 숫자는 빼서 '현재12'처럼 겹치지 않게 한다.
                  12-07 날짜는 빼지 않고 '현재' 글자 뒤로 민다(현재가 0시 근처면 '03/04'와 겹치던 것). 밀린 날짜에 걸리는 시각 숫자도 뺀다 */}
              {ticks.filter(k => k.day || !showNow || x(k.t) - x(NOW) < -10 || x(k.t) - x(NOW) > (dayNearNow ? 84 : 44)).map(k => <GanttTick key={k.t} className={`pg-tick ${k.day ? 'day' : ''}`} style={{
              left: x(k.t),
              paddingLeft: k.day && dayNearNow && Math.abs(x(NOW) - x(k.t)) < 44 ? Math.max(6, x(NOW) - x(k.t) + 36) : undefined
            }}>{k.day ? fmt(k.t).slice(0, 5) : String(hourOf(k.t)).padStart(2, '0')}</GanttTick>)}
              {showNow && <GanttNowLabel className={"pg-now-label"} style={{
              left: x(NOW)
            }}>현재</GanttNowLabel>}
              {showCursor && <GanttCursorLabel className={"pg-cursor-label"} style={{
              left: x(cursor)
            }}>{fmt(cursor)}</GanttCursorLabel>}
            </GanttTrack>
          </GanttRowGanttAxis>
          {groups.map(g => <Fragment key={g.rows[0].berth.id}>
              <GanttRowGanttPier className={"pg-row pg-pier"}>
                <GanttLabel className={"pg-label"}><b>{g.name}</b><small>{g.rows.reduce((s, r) => s + r.bars.length, 0)}척</small></GanttLabel>
                <GanttTrack className={"pg-track"} style={{
              width: W
            }} />
              </GanttRowGanttPier>
              {g.rows.map(row)}
            </Fragment>)}
        </GanttCanvas>
      </GanttWrap>
      <GanttDetail className={`pg-detail ${fp || rk ? 'open' : ''}`} aria-hidden={!(fp || rk)}>
        {(fp || rk) && <GanttDetailIn className={"pg-detail-in"} key={`${focus.seq}`} onClick={e => e.stopPropagation()}>
            {/* 11-25 리스크를 눌러 왔으면 그 리스크를 그림으로 먼저 보이고, 그 배의 산출 근거를 아래에 */}
            {rk && <RiskContext risk={rk} sim={sim} scen={scen} name={name} onClose={() => onFocus(null)} />}
            {fp && <Detail p={fp} v={vById[fp.vid]} bById={bById} name={name} risks={risks.filter(r => r.vessel_ids?.includes(fp.vid) && r.id !== rk?.id)} onClose={() => onFocus(null)} />}
          </GanttDetailIn>}
      </GanttDetail>
    </GanttArea>;
}
export default PlanGantt;
const GanttNight = styled.i`
  position: absolute;
  top: 0;
  bottom: 0;
  background: var(--night);
  pointer-events: none;
`;
const GanttVline = styled.i`
  position: absolute;
  top: 0;
  bottom: 0;
  width: 1px;
  background: var(--line);
  pointer-events: none;

  &.day {
    background: var(--line-3);
  }
`;
const GanttNow = styled.i`
  position: absolute;
  top: 0;
  bottom: 0;
  width: 2px;
  background: var(--accent);
  z-index: 3;
  pointer-events: none;
`;
const GanttCursor = styled.i`
  position: absolute;
  top: 0;
  bottom: 0;
  width: 0;
  border-left: 2px dashed var(--accent);
  z-index: 3;
  pointer-events: none;
`;
const GanttDem = styled.i`
  position: absolute;
  top: 0;
  bottom: 0;
  background: var(--dem-hatch);
  border-left: 2px solid var(--red);
`;
const GanttDemWait = styled.i`
  position: absolute;
  top: 6px;
  height: 27px;
  z-index: 1;
  pointer-events: none;
  background:
    linear-gradient(to left, transparent 0 12px, var(--red) 12px 16px),
    linear-gradient(var(--red), var(--red)) right center / 100% 2px no-repeat;
`;
const GanttDemLabel = styled.span`
  position: absolute;
  left: 0;
  top: 37px;
  z-index: 2;
  display: flex;
  justify-content: safe flex-end;
  padding-left: 6px;
  white-space: nowrap;
  font: calc(11.5px * var(--fs)) var(--mono);
  color: var(--red);
  pointer-events: none;
`;
const GanttWait = styled.span`
  position: absolute;
  top: 19px;
  height: 0;
  border-top: 1.5px dashed var(--fg-3);
  z-index: 1;

  & em {
    position: absolute;
    left: 50%;
    top: -8px;
    transform: translateX(-50%);
    padding: 0 4px;
    background: var(--bg-2);
    color: var(--fg-3);
    font: calc(10.5px * var(--fs))/14px var(--sans);
    font-style: normal;
    white-space: nowrap;
  }
`;
const GanttBar = styled.button`
  position: absolute;
  top: 6px;
  height: 27px;
  z-index: 2;
  display: flex;
  align-items: center;
  gap: 4px;
  padding: 0 8px;
  border: 1.5px solid var(--fg-2);
  border-radius: 0;
  background: var(--bg-2);
  color: var(--fg);
  overflow: hidden;
  font: 600 calc(12.5px * var(--fs))/1 var(--sans);
  white-space: nowrap;
  cursor: pointer;
  text-align: left;
  transition:
    box-shadow 0.12s,
    opacity 0.15s;

  &:hover {
    box-shadow: 0 2px 8px rgba(0, 0, 0, 0.35);
    z-index: 4;
    border-color: var(--fg);
  }
  &.dem {
    border-color: var(--red);
  }
  &.pinned {
    border-style: dashed;
    border-color: var(--fg);
  }
  &.chg {
    border-color: var(--accent);
    box-shadow: inset 0 0 0 1px var(--accent);
  }
  &.focus {
    outline: 2px solid var(--fg);
    outline-offset: 2px;
    z-index: 5;
    box-shadow: 0 0 0 6px color-mix(in srgb, var(--fg) 14%, transparent);
  }
  &.dim {
    opacity: 0.35;
  }
  &.night {
    box-shadow: inset 0 3px 0 var(--amber);
  }
  &.night.chg {
    box-shadow:
      inset 0 3px 0 var(--amber),
      inset 0 0 0 1px var(--accent);
  }
`;
const GanttBarT = styled.span`
  position: relative;
  z-index: 1;
  display: inline-flex;
  align-items: center;
  gap: 4px;
  overflow: hidden;
  text-overflow: ellipsis;
  text-shadow:
    0 0 2px var(--bg-2),
    0 0 2px var(--bg-2),
    0 0 3px var(--bg-2);
`;
const GanttRow = styled.div`
  display: flex;
  height: 40px;
  border-bottom: 1px solid var(--line);

  &.has-dem {
    height: 58px;
  }
  &.hl .pg-label {
    background: var(--accent-wash);
  }
  &.hl .pg-berth {
    border-color: var(--accent);
    color: var(--accent);
    font-weight: 700;
  }
  &.hl .pg-track {
    background: color-mix(in srgb, var(--accent) 7%, transparent);
  }
`;
const GanttLabel = styled.div`
  position: sticky;
  left: 0;
  z-index: 6;
  flex: 0 0 132px;
  display: flex;
  align-items: flex-start;
  justify-content: space-between;
  gap: 6px;
  padding: 9px 10px 0;
  background: var(--bg-2);
  border-right: 1px solid var(--line-2);
  font: calc(12px * var(--fs)) var(--mono);
  color: var(--fg-2);
  white-space: nowrap;
`;
const GanttBerth = styled.span`
  border: 1px dashed var(--line-3);
  padding: 1px 7px;
  line-height: 18px;
  color: var(--fg);
`;
const GanttCnt = styled.span`
  line-height: 22px;
  color: var(--fg-3);
`;
const GanttTrack = styled.div`
  position: relative;
  flex: 0 0 auto;
`;
const GanttArea = styled.div`
  position: relative;
  overflow: clip;
`;
const GanttWrap = styled.div`
  overflow-x: auto;
`;
const GanttCanvas = styled.div`
  position: relative;
  --dem-hatch: repeating-linear-gradient(
    135deg,
    color-mix(in srgb, var(--red) 85%, transparent) 0 3px,
    color-mix(in srgb, var(--red) 18%, transparent) 3px 7px
  );

  &.loading {
    opacity: 0.45;
    transition: opacity 0.2s;
  }
`;
const GanttRowGanttAxis = styled.div`
  display: flex;
  height: 40px;
  border-bottom: 1px solid var(--line);

  &.has-dem {
    height: 58px;
  }
  & {
    height: 30px;
    border-bottom-color: var(--line-2);
    position: sticky;
    top: 0;
    z-index: 7;
    background: var(--bg-2);
  }
  & .pg-label {
    align-items: center;
    padding-top: 0;
  }
  &.hl .pg-label {
    background: var(--accent-wash);
  }
  &.hl .pg-berth {
    border-color: var(--accent);
    color: var(--accent);
    font-weight: 700;
  }
  &.hl .pg-track {
    background: color-mix(in srgb, var(--accent) 7%, transparent);
  }
`;
const GanttTick = styled.span`
  position: absolute;
  top: 8px;
  transform: translateX(-50%);
  font: calc(11.5px * var(--fs)) var(--mono);
  color: var(--fg-3);
  white-space: nowrap;

  &.day {
    transform: none;
    top: 0;
    bottom: 0;
    padding: 7px 0 0 6px;
    border-left: 1px solid var(--line-3);
    color: var(--fg);
    font-weight: 600;
  }
`;
const GanttNowLabel = styled.span`
  position: absolute;
  top: 0;
  bottom: 0;
  border-left: 2px solid var(--accent);
  padding: 7px 0 0 4px;
  font: 600 calc(11px * var(--fs)) var(--sans);
  color: var(--accent);
`;
const GanttCursorLabel = styled.span`
  position: absolute;
  top: 5px;
  transform: translateX(-50%);
  padding: 1px 5px;
  background: var(--accent);
  color: #fff;
  font: 600 calc(11px * var(--fs)) var(--mono);
  white-space: nowrap;
  z-index: 2;
`;
const GanttRowGanttPier = styled.div`
  display: flex;
  height: 40px;
  border-bottom: 1px solid var(--line);

  &.has-dem {
    height: 58px;
  }
  & {
    height: 24px;
    background: var(--bg-3);
    border-bottom-color: var(--line-2);
  }
  & .pg-label {
    align-items: center;
    padding-top: 0;
    background: var(--bg-3);
    font: 600 calc(12px * var(--fs)) var(--sans);
    color: var(--fg);
    justify-content: flex-start;
  }
  & .pg-label small {
    font: calc(11px * var(--fs)) var(--mono);
    color: var(--fg-3);
  }
  &.hl .pg-label {
    background: var(--accent-wash);
  }
  &.hl .pg-berth {
    border-color: var(--accent);
    color: var(--accent);
    font-weight: 700;
  }
  &.hl .pg-track {
    background: color-mix(in srgb, var(--accent) 7%, transparent);
  }
`;
const GanttDetail = styled.aside`
  position: absolute;
  top: 0;
  right: 0;
  bottom: 0;
  z-index: 10;
  width: min(460px, 94%);
  padding: 10px;
  pointer-events: none;

  & h3 {
    margin: 0 0 3px;
    display: flex;
    align-items: center;
    gap: 8px;
    font-size: calc(14px * var(--fs));
    font-weight: 600;
  }
  & dl {
    display: grid;
    grid-template-columns: 1fr 1fr;
    gap: 9px 14px;
    margin: 0 0 8px;
    padding: 10px 12px;
    background: var(--bg-3);
    border: 1px solid var(--line);
  }
  & dt {
    font-size: calc(11px * var(--fs));
    color: var(--fg-3);
  }
  & dd {
    margin: 1px 0 0;
    font: calc(12.5px * var(--fs)) var(--mono);
  }
  & dd.pg-range {
    display: flex;
    flex-direction: column;
    gap: 1px;
  }
`;
const GanttDetailIn = styled.div`
  & {
    position: sticky;
    top: 10px;
    max-height: calc(100vh - 140px);
    overflow-y: auto;
    padding: 14px 14px 12px;
    pointer-events: auto;
    background: color-mix(in srgb, var(--bg-2) 90%, transparent);
    -webkit-backdrop-filter: saturate(160%) blur(16px);
    backdrop-filter: saturate(160%) blur(16px);
    border: 1px solid var(--line-2);
    box-shadow: 0 14px 40px rgba(0, 0, 0, 0.35);
    animation: ${PgPopAnimation} 0.35s cubic-bezier(0.32, 0.72, 0, 1);
  }
`;
