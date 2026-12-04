import Panel from "../common/Panel.jsx";
import { MAP_VIEWS, weekdayOf, WIND_ALERT_MS } from "../../utils/views/Home.js";
import { Icon, Button } from "@blueprintjs/core";
import { fmt, fmtDur, NOW } from "../../utils/time.js";
import { STEP_MIN } from "../../utils/vesselMotion.js";
import PlanGantt from "../timeline/PlanGantt.jsx";
import ScheduleTable from "./ScheduleTable.jsx";
import { withStyles, useCssClassNames } from "../../styles/StyleScope.jsx";
import styles from "./operations.module.css";
function HomeMapView({
  START,
  bById,
  bands,
  berthStatus,
  busyNow,
  coming,
  dayTicks,
  demCount,
  end,
  gBerths,
  gPier,
  gTab,
  gView,
  ganttRange,
  go,
  hover,
  incidents,
  isNight,
  isScheduler,
  mapElement,
  openCard,
  pct,
  piers,
  plan,
  playing,
  scen,
  selected,
  setGPier,
  setGTab,
  setGView,
  setHover,
  setMailFilter,
  setPlaying,
  setT,
  showView,
  states,
  step,
  t,
  viewId,
  waitNow,
  windAhead
}) {
  const cx = useCssClassNames([styles]);
  return <div className={cx("home-console")}>
      <div className={cx("home-main v4")}>
        <Panel title="접안 현황" className={cx("home-map-panel")} bodyClass="home-map-body" actions={<>
<div className={cx("home-gantt-switch home-view-presets")} role="tablist" aria-label="지도 보기">
            {MAP_VIEWS.map(v => <button key={v.id} type="button" role="tab" aria-selected={viewId === v.id} className={cx(viewId === v.id ? 'on' : '')} onClick={() => showView(v.id)}>{v.label}</button>)}
          </div></>}>
          <div className={cx("home-top")}>
          <div className={cx("home-map-stage")}>
            <div ref={mapElement} className={cx("home-map")} role="region" aria-label="울산항 선박 위치 지도" />
            <div className={cx("home-map-context")}>
              {windAhead && <span className={cx(`home-wx-chip ${windAhead.now ? 'on' : ''}`)}><Icon icon="warning-sign" size={12} />강풍 {windAhead.now ? '관측' : '예보'}, 최대 <span className={cx("num")}>{windAhead.ms.toFixed(1)}m/s</span> (<span className={cx("num")}>{fmt(windAhead.t)}</span>)</span>}
              {isNight && <span className={cx("home-night")}><Icon icon="moon" size={12} />야간 시간대 (20시~06시)</span>}
            </div>
          </div>
          <aside className={cx("home-arrivals")} aria-label="입항 예정">
            <header className={cx("home-arr-head")}>
              <span className={cx("home-arr-title")}>입항 예정</span>
              <b className={cx("home-arr-count num")}>{coming.length}</b>
            </header>
            {isScheduler && incidents.length > 0 && <div className={cx("home-arr-incidents")} role="region" aria-label="조건 변경 요청">
              {incidents.map(a => <button type="button" key={a.id} onClick={() => {
                setMailFilter('incident');
                go('inbox');
              }}>
                <Icon icon="warning-sign" size={12} />
                <span><strong>{a.title.match(/^\[(.+?)\]/)?.[1] ?? '조건 변경'}</strong> {a.title.replace(/^\[.+?\]\s*/, '')}</span>
              </button>)}
            </div>}
            <div className={cx("home-arr-list")}>
              {coming.length === 0 && <div className={cx("home-arr-empty")}>이 시각 뒤로 들어올 배가 없습니다</div>}
              {coming.map(({
                v,
                p
              }) => <button type="button" key={v.id} className={cx(`home-arr ${selected === v.id ? 'on' : ''}`)} onClick={() => openCard(v.id)}>
                <span className={cx("home-arr-time num")}><b>{fmt(v.eta).split(' ')[1]}</b> <small>{fmt(v.eta).split(' ')[0]}</small></span>
                <strong className={cx("home-arr-name")} title={v.fullName ?? v.name}>{v.name}</strong>
                <span className={cx("home-arr-cargo")} title={`${v.product} ${v.dir}${v.ton ? `, ${v.ton.toLocaleString()}t` : ''}`}>{v.product} {v.dir}{v.ton ? <span className={cx("num")}>, {v.ton.toLocaleString()}t</span> : null}</span>
                <span className={cx("home-arr-berth")}>→ {bById[p.bid]?.label ?? p.bid}</span>
                <span className={cx("home-arr-left num")}>{fmtDur(v.eta - t)} 후</span>
              </button>)}
            </div>
          </aside>
          </div>
          <div className={cx("home-time-dock")} data-tour="time-dock">
            <div className={cx("home-time-controls")}>
              <Button variant="minimal" size="small" icon="step-backward" aria-label="현재로" title="현재로" onClick={() => {
              setPlaying(false);
              setT(START);
            }} />
              <Button variant="minimal" size="small" icon="chevron-left" aria-label="1시간 전" title="1시간 전" disabled={t <= START} onClick={() => step(-60)} />
              <Button variant="minimal" size="small" icon={playing ? 'pause' : 'play'} aria-label={playing ? '멈춤' : '재생'} title={playing ? '멈춤' : '재생'} onClick={() => {
              if (!playing && t >= end) setT(START);
              setPlaying(!playing);
            }} />
              <Button variant="minimal" size="small" icon="chevron-right" aria-label="1시간 후" title="1시간 후" disabled={t >= end} onClick={() => step(60)} />
            </div>
            <div className={cx("home-clock")}><time className={cx("num")}>{t === NOW ? '현재' : `+${Math.round((t - NOW) / 60)}h`}</time><span><span className={cx("num")}>{fmt(t)}</span> ({weekdayOf(t)})</span></div>
            <div className={cx("home-time-slider")}>
              <div className={cx("home-time-track")}>{bands.map(band => <span key={band.key} className={cx(`home-time-band ${band.kind}`)} style={{
                left: `${band.left}%`,
                width: `${band.width}%`
              }} title={band.kind === 'night' ? '밤 20시~06시' : band.kind === 'weather' ? `강풍 ${WIND_ALERT_MS}m/s 이상` : '사용 불가'}>{band.width > 3 && <em>{band.kind === 'night' ? '야간' : band.kind === 'weather' ? '강풍' : '사용 불가'}</em>}</span>)}</div>
              <input type="range" min={START} max={end} step={STEP_MIN} value={t} aria-label="시각" aria-valuetext={fmt(t)} onChange={event => {
              setPlaying(false);
              setT(Number(event.target.value));
            }} />
              <div className={cx("home-time-ticks")}>{dayTicks.map(tick => <span key={tick.key} className={cx("num")} style={{
                left: `${pct(tick.at)}%`
              }}>{tick.text}</span>)}</div>
            </div>
          </div>
          {/* 11-25 지도 아래: 부두별 접안 일정. 그래프(G) = 선석마다 누가 언제 붙고 그 전에 얼마나 기다렸는지, 표(T) = 같은 내용을 접안 순으로 */}
          <section className={cx("home-gantt")} aria-label="접안 일정">
            <header className={cx("home-gantt-head")}>
              <div className={cx("home-gantt-tabs")} role="tablist" aria-label="일정 보기">
                <button type="button" role="tab" aria-selected={gTab === 'all'} className={cx(gTab === 'all' ? 'on' : '')} onClick={() => setGTab('all')}>접안 일정</button>
                <button type="button" role="tab" aria-selected={gTab === 'pier'} className={cx(gTab === 'pier' ? 'on' : '')} onClick={() => setGTab('pier')}>부두별 작업 현황</button>
              </div>
              <span className={cx("home-gantt-stat busy")}><b className={cx("num")}>{busyNow}</b>척 작업 중</span>
              <span className={cx("home-gantt-stat")}><b className={cx("num")}>{waitNow}</b>척 정박지 대기</span>
              {isScheduler && <span className={cx("home-gantt-stat dem")}><b className={cx("num")}>{demCount}</b>척 체선</span>}
              <div className={cx("home-gantt-switch")} role="tablist" aria-label="보기">
                <button type="button" role="tab" aria-selected={gView === 'graph'} className={cx(gView === 'graph' ? 'on' : '')} onClick={() => setGView('graph')}><Icon icon="timeline-bar-chart" size={13} />그래프</button>
                <button type="button" role="tab" aria-selected={gView === 'table'} className={cx(gView === 'table' ? 'on' : '')} onClick={() => setGView('table')}><Icon icon="th" size={13} />표</button>
              </div>
            </header>
            {gTab === 'pier' && <div className={cx("home-gantt-piers")} role="tablist" aria-label="부두 고르기">
              {piers.map(pr => {
              const on = (gPier ?? piers[0]?.id) === pr.id;
              const busyN = pr.berths.filter(b => berthStatus(b).key === 'busy').length;
              return <button key={pr.id} type="button" role="tab" aria-selected={on} className={cx(on ? 'on' : '')} onClick={() => setGPier(pr.id)} onMouseEnter={() => setHover(`pier:${pr.id}`)} onMouseLeave={() => setHover(h => h === `pier:${pr.id}` ? null : h)}>
                    {pr.id === 'BUOY' ? '부이' : pr.id === 'GAS' ? '가스부두' : `${pr.id}부두`}
                    <span className={cx(busyN ? 'busy' : '')}>{busyN}/{pr.berths.length}</span>
                  </button>;
            })}
            </div>}
            <div className={cx("home-gantt-body")}>
              {gView === 'graph' ? <PlanGantt sim={plan} scen={scen} range={ganttRange} fit cursor={t} activeVid={selected} onPick={openCard} berthIds={gTab === 'pier' ? gBerths : undefined} hlPier={hover?.startsWith('pier:') ? hover.slice(5) : null} hlBerth={hover?.startsWith('vessel:') ? states.find(st => st.v.id === hover.slice(7))?.p.bid : null} /> : <ScheduleTable plan={plan} scen={scen} t={t} bById={bById} selected={selected} onPick={openCard} showDem={isScheduler} berthIds={gTab === 'pier' ? gBerths : undefined} />}
            </div>
          </section>
        </Panel>

      </div>

    </div>;
}
export default withStyles(HomeMapView, [styles]);
