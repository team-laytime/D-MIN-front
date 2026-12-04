import { useRef, useState, useLayoutEffect, useMemo, useEffect, Fragment } from "react";
import { LABEL_W, PX_PER_H, demCentsOf, demMinOf, WAIT_PX, hm } from "../../utils/views/PlanGantt.js";
import { dayStart, hourOf, NOW, fmt, money } from "../../utils/time.js";
import { Icon } from "@blueprintjs/core";
import RiskContext from "../risks/RiskContext.jsx";
import Detail from "./Detail.jsx";
import { withStyles, useCssClassNames } from "../../styles/StyleScope.jsx";
import styles from "./gantt.module.css";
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
  onOpenCard,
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
  const cx = useCssClassNames([styles]);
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
    boxRef.current?.querySelector(`.pg-bar[data-vid="${CSS.escape(focus.vid)}"]`)?.scrollIntoView({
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
      {nights.map(n => <i key={n.key} className={cx("pg-night")} style={{
      left: x(n.s),
      width: x(n.e) - x(n.s)
    }} />)}
      {ticks.map(k => <i key={k.t} className={cx(`pg-vline ${k.day ? 'day' : ''}`)} style={{
      left: x(k.t)
    }} />)}
      {NOW >= range.start && NOW <= range.end && <i className={cx("pg-now")} style={{
      left: x(NOW)
    }} />}
      {showCursor && <i className={cx("pg-cursor")} style={{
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
        if (e > s) hatch = <i className={cx("pg-dem")} style={{
          left: x(s) - left - 1.5,
          width: x(e) - x(s)
        }} />;
        if (p.le < p.etb && p.etb > range.start) {
          const len = Math.min(WAIT_PX, left - prevEnd);
          if (len >= 3) waits.push(<i key={`w-${p.vid}`} className={cx("pg-dem-wait")} style={{
            left: left - len,
            width: len
          }} title={`${name(p.vid)} 정박지 대기 중 체선 시작 ${fmt(p.le)}`} />);
        }
      }
      if (cents > 0) labels.push(<span key={`l-${p.vid}`} className={cx("pg-dem-label")} style={{
        width: left + width
      }}><span>{dmin ? `${hm(dmin)} · ` : ''}{money(cents)}</span></span>);
      if (showWait) {
        const eta = p.eta ?? vById[p.vid]?.eta;
        if (eta != null && eta < p.etb && p.etb > range.start) {
          const a = x(eta),
            len = left - a;
          if (len >= 4) waits.push(<span key={`q-${p.vid}`} className={cx("pg-wait")} style={{
            left: a,
            width: len - 1
          }} title={`${name(p.vid)} 정박지 대기 ${fmt(eta)} ~ ${fmt(p.etb)}`}>{len >= 60 && <em>대기 {hm(p.etb - eta)}</em>}</span>);
        }
      }
      prevEnd = Math.max(prevEnd, left + width + 2);
      const on = focusVid === p.vid;
      const cls = ['pg-bar', p.fixed && 'pinned', cents > 0 && !hatch && 'dem', changed?.has(p.vid) && 'chg', on ? 'focus' : !onPick && focusVid ? 'dim' : ''].filter(Boolean).join(' ');
      const tip = `${vById[p.vid]?.fullName ?? name(p.vid)} · ${berth.label ?? berth.code} · ${fmt(p.etb)} ~ ${fmt(p.etu)}${cents ? ` · 체선 ${hm(dmin)} ${money(cents)}` : ''}${changed?.has(p.vid) ? ` · 후보 ${refId}와 부두가 다름` : ''}`;
      return <button type="button" key={p.vid} data-vid={p.vid} className={cx(cls)} style={{
        left,
        width
      }} title={tip} onClick={e => {
        e.stopPropagation();
        if (onPick) onPick(p.vid);else onFocus(on ? null : p.vid);
      }} aria-label={tip} aria-pressed={on}>
          {hatch}
          <span className={cx("pg-bar-t")}>{p.fixed && <Icon icon="lock" size={11} />}{name(p.vid)}</span>
        </button>;
    });
    return <div className={cx(`pg-row ${labels.length ? 'has-dem' : ''} ${hlPier === berth.pier || hlBerth === berth.id ? 'hl' : ''}`)} key={berth.id}>
        <div className={cx("pg-label")}><span className={cx("pg-berth")} title={`${berth.name}, 최대 ${berth.maxDwt?.toLocaleString() ?? '-'} DWT`}>{berth.label ?? berth.code}</span><span className={cx("pg-cnt")}>{bars.length || ''}</span></div>
        <div className={cx("pg-track")} style={{
        width: W
      }}>{bg}{waits}{els}{labels}</div>
      </div>;
  };
  const fp = !onPick && focus?.vid && sim.placements.find(p => p.vid === focus.vid);
  const rk = !onPick && focus?.risk && focus.riskSim === sim.id ? focus.risk : null; // 다른 후보로 바꾸면 그 리스크 카드는 닫는다
  return <div className={cx("pg-area")} ref={areaRef}>
      <div className={cx("pg-wrap")}>
        <div className={cx(`pg ${loading ? 'loading' : ''}`)} ref={boxRef} style={{
        width: W + LABEL_W
      }} onClick={() => !onPick && focus?.vid && onFocus(null)}>
          <div className={cx("pg-row pg-axis")}>
            <div className={cx("pg-label")}><span className={cx("faint")}>KST</span></div>
            <div className={cx("pg-track")} style={{
            width: W
          }}>
              {ticks.map(k => <span key={k.t} className={cx(`pg-tick ${k.day ? 'day' : ''}`)} style={{
              left: x(k.t)
            }}>{k.day ? fmt(k.t).slice(0, 5) : String(hourOf(k.t)).padStart(2, '0')}</span>)}
              {NOW >= range.start && NOW <= range.end && <span className={cx("pg-now-label")} style={{
              left: x(NOW)
            }}>현재</span>}
              {showCursor && <span className={cx("pg-cursor-label")} style={{
              left: x(cursor)
            }}>{fmt(cursor)}</span>}
            </div>
          </div>
          {groups.map(g => <Fragment key={g.rows[0].berth.id}>
              <div className={cx("pg-row pg-pier")}>
                <div className={cx("pg-label")}><b>{g.name}</b><small>{g.rows.reduce((s, r) => s + r.bars.length, 0)}척</small></div>
                <div className={cx("pg-track")} style={{
              width: W
            }} />
              </div>
              {g.rows.map(row)}
            </Fragment>)}
        </div>
      </div>
      <aside className={cx(`pg-detail ${fp || rk ? 'open' : ''}`)} aria-hidden={!(fp || rk)}>
        {(fp || rk) && <div className={cx("pg-detail-in")} key={`${focus.seq}`} onClick={e => e.stopPropagation()}>
            {/* 11-25 리스크를 눌러 왔으면 그 리스크를 그림으로 먼저 보이고, 그 배의 산출 근거를 아래에 */}
            {rk && <RiskContext risk={rk} sim={sim} scen={scen} name={name} onClose={() => onFocus(null)} />}
            {fp && <Detail p={fp} v={vById[fp.vid]} bById={bById} name={name} risks={risks.filter(r => r.vessel_ids?.includes(fp.vid) && r.id !== rk?.id)} onClose={() => onFocus(null)} onOpenCard={onOpenCard} />}
          </div>}
      </aside>
    </div>;
}
export default withStyles(PlanGantt, [styles]);
