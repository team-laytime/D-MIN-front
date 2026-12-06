import HomeGanttBody from "./primitives/HomeGanttBody.jsx";
import HomeGanttHead from "./primitives/HomeGanttHead.jsx";
import HomeGantt from "./primitives/HomeGantt.jsx";
import HomeTimeDock from "./primitives/HomeTimeDock.jsx";
import HomeArrList from "./primitives/HomeArrList.jsx";
import HomeArrTitle from "./primitives/HomeArrTitle.jsx";
import HomeArrHead from "./primitives/HomeArrHead.jsx";
import HomeArrivals from "./primitives/HomeArrivals.jsx";
import HomeMapStage from "./primitives/HomeMapStage.jsx";
import HomeTop from "./primitives/HomeTop.jsx";
import HomeMapBody from "./primitives/HomeMapBody.jsx";
import HomeMain from "./primitives/HomeMain.jsx";
import HomeConsole from "./primitives/HomeConsole.jsx";
import styled from "@emotion/styled";
import Panel from "../common/Panel.jsx";
import { MAP_VIEWS, weekdayOf, WIND_ALERT_MS } from "../../utils/views/Home.js";
import { Icon, Button } from "@blueprintjs/core";
import { fmt, fmtDur, NOW } from "../../utils/time.js";
import { STEP_MIN } from "../../utils/vesselMotion.js";
import PlanGantt from "../timeline/PlanGantt.jsx";
import ScheduleTable from "./ScheduleTable.jsx";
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
  return <HomeConsole className={"home-console"}>
      <HomeMain className={"home-main v4"}>
        <HomeMapPanel title="접안 현황" className={"home-map-panel"} bodyClass="home-map-body" actions={<>
<HomeGanttSwitchHomeViewPresets className={"home-gantt-switch home-view-presets"} role="tablist" aria-label="지도 보기">
            {MAP_VIEWS.map(v => <button key={v.id} type="button" role="tab" aria-selected={viewId === v.id} className={viewId === v.id ? 'on' : ''} onClick={() => showView(v.id)}>{v.label}</button>)}
          </HomeGanttSwitchHomeViewPresets></>} bodyAs={HomeMapBody}>
          <HomeTop className={"home-top"}>
          <HomeMapStage className={"home-map-stage"}>
            <MapCanvas ref={mapElement} className={"home-map"} role="region" aria-label="울산항 선박 위치 지도" />
            <HomeMapContext className={"home-map-context"}>
              {windAhead && <HomeWxChip className={`home-wx-chip ${windAhead.now ? 'on' : ''}`}><Icon icon="warning-sign" size={12} />강풍 {windAhead.now ? '관측' : '예보'}, 최대 <span className={"num"}>{windAhead.ms.toFixed(1)}m/s</span> (<span className={"num"}>{fmt(windAhead.t)}</span>)</HomeWxChip>}
              {isNight && <HomeNight className={"home-night"}><Icon icon="moon" size={12} />야간 시간대 (20시~06시)</HomeNight>}
            </HomeMapContext>
          </HomeMapStage>
          <HomeArrivals className={"home-arrivals"} aria-label="입항 예정">
            <HomeArrHead className={"home-arr-head"}>
              <HomeArrTitle className={"home-arr-title"}>입항 예정</HomeArrTitle>
              <HomeArrCount className={"home-arr-count num"}>{coming.length}</HomeArrCount>
            </HomeArrHead>
            {isScheduler && incidents.length > 0 && <HomeArrIncidents className={"home-arr-incidents"} role="region" aria-label="조건 변경 요청">
              {incidents.map(a => <button type="button" key={a.id} onClick={() => {
                setMailFilter('incident');
                go('inbox');
              }}>
                <Icon icon="warning-sign" size={12} />
                <span><strong>{a.title.match(/^\[(.+?)\]/)?.[1] ?? '조건 변경'}</strong> {a.title.replace(/^\[.+?\]\s*/, '')}</span>
              </button>)}
            </HomeArrIncidents>}
            <HomeArrList className={"home-arr-list"}>
              {coming.length === 0 && <HomeArrEmpty className={"home-arr-empty"}>이 시각 뒤로 들어올 배가 없습니다</HomeArrEmpty>}
              {coming.map(({
                v,
                p
              }) => <HomeArr type="button" key={v.id} className={`home-arr ${selected === v.id ? 'on' : ''}`} onClick={() => openCard(v.id)}>
                <HomeArrTime className={"home-arr-time num"}><b>{fmt(v.eta).split(' ')[1]}</b> <small>{fmt(v.eta).split(' ')[0]}</small></HomeArrTime>
                <HomeArrName className={"home-arr-name"} title={v.fullName ?? v.name}>{v.name}</HomeArrName>
                <HomeArrCargo className={"home-arr-cargo"} title={`${v.product} ${v.dir}${v.ton ? `, ${v.ton.toLocaleString()}t` : ''}`}>{v.product} {v.dir}{v.ton ? <span className={"num"}>, {v.ton.toLocaleString()}t</span> : null}</HomeArrCargo>
                <HomeArrBerth className={"home-arr-berth"}>→ {bById[p.bid]?.label ?? p.bid}</HomeArrBerth>
                <HomeArrLeft className={"home-arr-left num"}>{fmtDur(v.eta - t)} 후</HomeArrLeft>
              </HomeArr>)}
            </HomeArrList>
          </HomeArrivals>
          </HomeTop>
          <HomeTimeDock className={"home-time-dock"} data-tour="time-dock">
            <HomeTimeControls className={"home-time-controls"}>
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
            </HomeTimeControls>
            <HomeClock className={"home-clock"}><time className={"num"}>{t === NOW ? '현재' : `+${Math.round((t - NOW) / 60)}h`}</time><span><span className={"num"}>{fmt(t)}</span> ({weekdayOf(t)})</span></HomeClock>
            <HomeTimeSlider className={"home-time-slider"}>
              <HomeTimeTrack className={"home-time-track"}>{bands.map(band => <HomeTimeBand key={band.key} className={`home-time-band ${band.kind}`} style={{
                left: `${band.left}%`,
                width: `${band.width}%`
              }} title={band.kind === 'night' ? '밤 20시~06시' : band.kind === 'weather' ? `강풍 ${WIND_ALERT_MS}m/s 이상` : '사용 불가'}>{band.width > 3 && <em>{band.kind === 'night' ? '야간' : band.kind === 'weather' ? '강풍' : '사용 불가'}</em>}</HomeTimeBand>)}</HomeTimeTrack>
              <input type="range" min={START} max={end} step={STEP_MIN} value={t} aria-label="시각" aria-valuetext={fmt(t)} onChange={event => {
              setPlaying(false);
              setT(Number(event.target.value));
            }} />
              <HomeTimeTicks className={"home-time-ticks"}>{dayTicks.map(tick => <span key={tick.key} className={"num"} style={{
                left: `${pct(tick.at)}%`
              }}>{tick.text}</span>)}</HomeTimeTicks>
            </HomeTimeSlider>
          </HomeTimeDock>
          {/* 11-25 지도 아래: 부두별 접안 일정. 그래프(G) = 선석마다 누가 언제 붙고 그 전에 얼마나 기다렸는지, 표(T) = 같은 내용을 접안 순으로 */}
          <HomeGantt className={"home-gantt"} aria-label="접안 일정">
            <HomeGanttHead className={"home-gantt-head"}>
              <HomeGanttTabs className={"home-gantt-tabs"} role="tablist" aria-label="일정 보기">
                <button type="button" role="tab" aria-selected={gTab === 'all'} className={gTab === 'all' ? 'on' : ''} onClick={() => setGTab('all')}>접안 일정</button>
                <button type="button" role="tab" aria-selected={gTab === 'pier'} className={gTab === 'pier' ? 'on' : ''} onClick={() => setGTab('pier')}>부두별 작업 현황</button>
              </HomeGanttTabs>
              <HomeGanttStat className={"home-gantt-stat busy"}><b className={"num"}>{busyNow}</b>척 작업 중</HomeGanttStat>
              <HomeGanttStat className={"home-gantt-stat"}><b className={"num"}>{waitNow}</b>척 정박지 대기</HomeGanttStat>
              {isScheduler && <HomeGanttStat className={"home-gantt-stat dem"}><b className={"num"}>{demCount}</b>척 체선</HomeGanttStat>}
              <HomeGanttSwitch className={"home-gantt-switch"} role="tablist" aria-label="보기">
                <button type="button" role="tab" aria-selected={gView === 'graph'} className={gView === 'graph' ? 'on' : ''} onClick={() => setGView('graph')}><Icon icon="timeline-bar-chart" size={13} />그래프</button>
                <button type="button" role="tab" aria-selected={gView === 'table'} className={gView === 'table' ? 'on' : ''} onClick={() => setGView('table')}><Icon icon="th" size={13} />표</button>
              </HomeGanttSwitch>
            </HomeGanttHead>
            {gTab === 'pier' && <HomeGanttPiers className={"home-gantt-piers"} role="tablist" aria-label="부두 고르기">
              {piers.map(pr => {
              const on = (gPier ?? piers[0]?.id) === pr.id;
              const busyN = pr.berths.filter(b => berthStatus(b).key === 'busy').length;
              return <button key={pr.id} type="button" role="tab" aria-selected={on} className={on ? 'on' : ''} onClick={() => setGPier(pr.id)} onMouseEnter={() => setHover(`pier:${pr.id}`)} onMouseLeave={() => setHover(h => h === `pier:${pr.id}` ? null : h)}>
                    {pr.id === 'BUOY' ? '부이' : pr.id === 'GAS' ? '가스부두' : `${pr.id}부두`}
                    <span className={busyN ? 'busy' : ''}>{busyN}/{pr.berths.length}</span>
                  </button>;
            })}
            </HomeGanttPiers>}
            <HomeGanttBody className={"home-gantt-body"}>
              {gView === 'graph' ? <PlanGantt sim={plan} scen={scen} range={ganttRange} fit cursor={t} activeVid={selected} onPick={openCard} berthIds={gTab === 'pier' ? gBerths : undefined} hlPier={hover?.startsWith('pier:') ? hover.slice(5) : null} hlBerth={hover?.startsWith('vessel:') ? states.find(st => st.v.id === hover.slice(7))?.p.bid : null} /> : <ScheduleTable plan={plan} scen={scen} t={t} bById={bById} selected={selected} onPick={openCard} showDem={isScheduler} berthIds={gTab === 'pier' ? gBerths : undefined} />}
            </HomeGanttBody>
          </HomeGantt>
        </HomeMapPanel>

      </HomeMain>

    </HomeConsole>;
}
export default HomeMapView;
const HomeMapPanel = styled(Panel)`
  isolation: isolate;

  & .leaflet-control-zoom {
    border: 1px solid var(--line-2);
    border-radius: 0;
    box-shadow: none;
  }
  & .leaflet-control-zoom a {
    width: 26px;
    height: 26px;
    line-height: 26px;
    border-radius: 0;
  }
  @media (max-width: 1360px) {
    & .panel-desc {
      display: none;
    }
  }
  & .leaflet-control-attribution {
    padding: 0 4px;
    font-size: calc(9px * var(--fs)) !important;
    opacity: 0.7;
  }
`;
const HomeGanttSwitchHomeViewPresets = styled.div`
  display: inline-flex;
  margin-left: auto;
  border: 1px solid var(--line-2);
  border-radius: 6px;
  overflow: hidden;

  & button {
    display: inline-flex;
    align-items: center;
    gap: 5px;
    height: 28px;
    padding: 0 10px;
    border: 0;
    background: var(--bg-2);
    color: var(--fg-2);
    font: inherit;
    font-size: calc(12px * var(--fs));
    cursor: pointer;
  }
  & button + button {
    border-left: 1px solid var(--line-2);
  }
  & button.on {
    background: var(--accent-wash);
    color: var(--accent);
    font-weight: 600;
  }
  & kbd {
    padding: 0 4px;
    border: 1px solid var(--line-2);
    border-radius: 3px;
    font: 600 calc(9calc (5px * var(--fs)) * var(--fs)) var(--mono);
    color: var(--fg-3);
  }
  & {
    margin-left: 0;
  }
  & button {
    height: 26px;
    padding: 0 12px;
  }
`;
const MapCanvas = styled.div`
  html:root:not([data-theme='light']) :where(&) .home-base-tiles {
    filter: invert(1) hue-rotate(180deg) brightness(0.9) contrast(0.85)
      saturate(0.35);
  }
  html:root[data-theme='light'] :where(&) .home-base-tiles {
    filter: none;
  }
  & {
    position: absolute;
    inset: 0;
  }
  :where(&) .home-map-legend {
    display: flex;
    justify-content: center;
    align-items: center;
    gap: 16px;
    flex: none;
    height: 27px;
    border-top: 1px solid var(--line);
    background: var(--bg-2);
    font-size: calc(10px * var(--fs));
    color: var(--fg-2);
  }
  :where(&) .home-map-legend .st {
    gap: 5px;
  }
  :where(&) .home-map-vessel-wrap {
    background: none;
    border: 0;
  }
  :where(&) .home-map-label-wrap {
    background: none;
    border: 0;
  }
  :where(&) .home-map-vessel {
    position: relative;
    color: var(--amber);
  }
  :where(&) .home-map-vessel.berthed {
    color: var(--accent);
  }
  :where(&) .home-map-vessel.selected {
    color: var(--accent);
  }
  :where(&) .home-map-vessel.legacy {
    color: var(--fg-3);
  }
  :where(&) .home-map-vessel.ticking {
    color: var(--red);
  }
  :where(&) .home-map-vessel svg {
    display: block;
    overflow: visible;
  }
  :where(&) .home-map-vessel path {
    fill: currentColor;
    stroke: var(--bg-0);
    stroke-width: 1.2;
    stroke-linejoin: round;
  }
  :where(&) .home-map-vessel rect {
    fill: var(--bg-2);
  }
  :where(&) .home-map-vessel.selected path {
    stroke: var(--accent-2);
    stroke-width: 1.8;
  }
  :where(&) .home-dem-ring {
    stroke: var(--red);
    stroke-width: 1.5;
  }
  :where(&) .home-map-vessel-label {
    position: absolute;
    top: 2px;
    left: 24px;
    padding: 1px 4px;
    background: var(--bg-1);
    border: 1px solid var(--line-2);
    color: var(--fg);
    font: 500 calc(10.5px * var(--fs)) var(--sans);
    white-space: nowrap;
    pointer-events: none;
    border-radius: 3px;
  }
  :where(&) .home-map-vessel.selected .home-map-vessel-label {
    color: var(--accent);
    border-color: var(--accent);
  }
  :where(&) .home-map-vessel-label em {
    color: var(--red);
    font-style: normal;
  }
  :where(&) .home-map-anchorage {
    position: absolute;
    transform: translate(-50%, -50%);
    padding: 0 4px;
    background: var(--bg-1);
    color: var(--amber);
    font-size: calc(10px * var(--fs));
    white-space: nowrap;
  }
  :where(&) .home-map-tip {
    background: var(--bg-3);
    color: var(--fg);
    border: 1px solid var(--line-3);
    border-radius: 0;
    box-shadow: none;
    padding: 7px 10px;
    font: calc(11px * var(--fs))/1.6 var(--sans);
  }
  :where(&) .home-map-tip.leaflet-tooltip-left::before {
    border-left-color: var(--line-3);
  }
  :where(&) .home-map-tip.leaflet-tooltip-right::before {
    border-right-color: var(--line-3);
  }
  @media (max-width: 1360px) {
    :where(&) .home-map-legend {
      gap: 10px;
      font-size: calc(9px * var(--fs));
    }
  }
  /* 12-05 지도 위 선석 이름표. 12-04 Emotion 이전 때 기본 규칙이 빠져 글자가 크고 두껍게 보였다(이전 home.css 그대로) */
  :where(&) .home-map-berth {
    position: absolute;
    transform: translate(-50%, -50%);
    padding: 1px 4px;
    border: 1px solid var(--line-3);
    background: var(--bg-2);
    color: var(--fg-2);
    font: 500 calc(10px * var(--fs)) var(--sans);
    white-space: nowrap;
  }
  :where(&) .home-map-berth.busy {
    color: var(--accent);
    border-color: var(--accent);
  }
  :where(&) .home-map-berth.context {
    font-size: calc(9px * var(--fs));
    color: var(--fg-3);
    border-color: var(--line-2);
  }
  :where(&) .home-map-berth.st-busy {
    color: #fff;
    background: var(--green);
    border-color: var(--green);
  }
  :where(&) .home-map-berth.st-idle {
    color: var(--fg-2);
    background: var(--bg-2);
    border-color: var(--line-3);
  }
  :where(&) .home-map-berth.st-maint {
    color: #fff;
    background: var(--violet);
    border-color: var(--violet);
  }
  :where(&) .home-map-berth.st-blocked {
    color: #fff;
    background: var(--red);
    border-color: var(--red);
  }
  :where(&) .home-map-berth.sel {
    outline: 2px solid var(--accent);
    outline-offset: 2px;
  }
  :where(&) .home-map-legend .home-map-berth {
    position: static;
    transform: none;
    display: inline-block;
    font-size: calc(10px * var(--fs));
  }
  :where(&) .home-route-label {
    position: absolute;
    transform: translate(-100%, -50%);
    padding: 1px 5px;
    background: var(--bg-1);
    border: 1px solid #c2410c;
    color: #c2410c;
    font: 600 calc(10px * var(--fs)) var(--sans);
    white-space: nowrap;
  }
  :where(&) .home-route-arrow-wrap {
    background: none;
    border: 0;
  }
  :where(&) .home-route-arrow {
    position: absolute;
    display: block;
    font-size: calc(11px * var(--fs));
    line-height: 1;
    text-shadow:
      0 0 2px #fff,
      0 0 2px #fff;
    pointer-events: none;
  }
  :where(&) .home-route-label.waiting {
    border-color: #c98a1f;
    color: #9a6510;
  }
  :where(&) .home-route-label.plan {
    border-style: dashed;
  }
  :where(&) .home-map-pier {
    font-weight: 600;
  }
  :where(&) .home-map-pier b {
    margin-left: 3px;
    font-weight: 500;
    opacity: 0.9;
  }
  :where(&) .home-map-pier-name {
    position: absolute;
    transform: translate(-50%, -100%);
    padding: 0 3px;
    background: var(--bg-1);
    color: var(--fg-2);
    font: 600 calc(9px * var(--fs)) var(--sans);
    white-space: nowrap;
    border: 1px solid var(--line-2);
    cursor: pointer;
  }
  &.zoom-far .home-map-vessel:not(.selected):not(.next) .home-map-vessel-label {
    display: none;
  }
  :where(&) .home-map-caption {
    position: absolute;
    top: 10px;
    left: 10px;
    z-index: 500;
    display: flex;
    align-items: baseline;
    gap: 8px;
    padding: 6px 10px;
    background: var(--bg-2);
    border: 1px solid var(--line-2);
    border-left: 3px solid var(--accent);
    box-shadow: 0 2px 8px rgba(0, 0, 0, 0.15);
    pointer-events: none;
  }
  :where(&) .home-map-caption strong {
    font-size: calc(13px * var(--fs));
    color: var(--fg);
  }
  :where(&) .home-map-caption span {
    font-size: calc(11.5px * var(--fs));
    color: var(--fg-2);
  }
  :where(&) .home-map-vessel.next .home-map-vessel-label {
    background: var(--bg-2);
    border: 1px solid var(--amber);
    color: var(--fg);
    font-weight: 600;
  }
  :where(&) .home-map-vessel-label em {
    font-style: normal;
    font-weight: 600;
    color: var(--amber);
  }
  :where(&) .home-map-vessel.selected .home-map-vessel-label em {
    color: var(--accent);
  }
  :where(&) .home-map-anchorage b {
    margin-left: 4px;
    color: var(--amber);
  }
  :where(&) .home-map-pier b {
    margin-left: 3px;
    font-weight: 600;
  }
  :where(&) .home-map-vessel-no {
    position: absolute;
    top: -8px;
    left: -6px;
    min-width: 16px;
    height: 16px;
    padding: 0 3px;
    border-radius: 8px;
    background: var(--amber);
    color: #111;
    font: 700 calc(10px * var(--fs)) / 16px var(--sans);
    text-align: center;
    box-shadow: 0 0 0 2px var(--bg-1);
  }
  :where(&) .home-map-vessel.next .home-map-vessel-label {
    display: none;
  }
  :where(&) .home-map-vessel.next.selected .home-map-vessel-label {
    display: block;
  }
  :where(&) .home-map-pier-group {
    display: inline-flex !important;
    flex-direction: column;
    align-items: flex-start;
    gap: 1px;
    padding: 4px 8px !important;
    transform: translate(0, -50%) !important;
    font-size: calc(11px * var(--fs)) !important;
    line-height: 1.3;
  }
  :where(&) .home-map-pier-group small {
    font-size: calc(9.5px * var(--fs));
    opacity: 0.75;
    font-weight: 400;
  }
  :where(&) .home-map-pier-group {
    white-space: nowrap;
  }
  :where(&) .home-map-pier-group * {
    white-space: nowrap;
  }
  :where(&) .home-map-caption {
    top: 12px;
    left: 12px;
    align-items: center;
    gap: 10px;
    padding: 7px 12px 7px 8px;
    border: 1px solid color-mix(in srgb, var(--fg) 12%, transparent);
    border-left: 1px solid color-mix(in srgb, var(--fg) 12%, transparent);
    border-radius: 10px;
    background: color-mix(in srgb, var(--bg-2) 78%, transparent);
    backdrop-filter: blur(8px);
    -webkit-backdrop-filter: blur(8px);
    box-shadow: 0 6px 18px rgba(0, 0, 0, 0.22);
  }
  :where(&) .home-map-pier.pier-col {
    transform: translate(0, -50%) !important;
    white-space: nowrap;
  }
  :where(&) .home-map-pier.pier-left {
    transform: translate(calc(-100% - 10px), -50%) !important;
    white-space: nowrap;
  }
  :where(&) .home-map-pier.pier-land {
    transform: translate(calc(-100% - 6px), -50%) !important;
    white-space: nowrap;
  }
  & .home-map-vessel:not(.selected) .home-map-vessel-label {
    display: none;
  }
  :where(&) .home-map-pier-mini {
    position: absolute;
    display: inline-flex;
    align-items: center;
    gap: 4px;
    padding: 1px 6px 1px 5px;
    border-radius: 9px;
    background: color-mix(in srgb, var(--bg-1) 88%, transparent);
    border: 1px solid var(--line-3);
    color: var(--fg);
    font: 700 calc(10px * var(--fs)) / 1.3 var(--sans);
    white-space: nowrap;
    cursor: pointer;
  }
  :where(&) .home-map-pier-mini.side-left {
    transform: translate(calc(-100% - 5px), -50%);
  }
  :where(&) .home-map-pier-mini.side-right {
    transform: translate(14px, -50%);
  }
  :where(&) .home-map-pier-mini i {
    width: 7px;
    height: 7px;
    border-radius: 50%;
    background: var(--fg-3);
  }
  :where(&) .home-map-pier-mini.st-busy i {
    background: var(--green);
  }
  :where(&) .home-map-pier-mini.st-blocked i {
    background: var(--red);
  }
  :where(&) .home-map-pier-mini {
    font-size: calc(9.5px * var(--fs));
    line-height: 1.15;
  }
  :where(&) .home-map-pier-mini.side-top {
    transform: translate(-50%, calc(-100% - 12px));
  }
  :where(&) .home-map-pier-mini.side-bottom {
    transform: translate(-50%, 12px);
  }
  :where(&) .home-map-pier.pier-land.side-top {
    transform: translate(-50%, calc(-100% - 12px)) !important;
  }
  :where(&) .home-map-pier.pier-land.side-bottom {
    transform: translate(-50%, 12px) !important;
  }
  :where(&) .home-map-pier.pier-land.side-right {
    transform: translate(14px, -50%) !important;
  }
  :where(&) .home-map-pier.pier-pos {
    left: 0;
    top: 0;
  }
  :where(&) .home-map-pier-mini {
    left: 0;
    top: 0;
  }
  :where(&) .home-map-pier.pier-pos {
    white-space: nowrap;
  }
  :where(&) .home-map-tip {
    padding: 0;
    border: 1px solid var(--line-2);
    border-radius: 10px;
    background: var(--bg-2);
    color: var(--fg);
    box-shadow: 0 10px 28px rgba(0, 0, 0, 0.35);
    font: calc(11.5px * var(--fs)) / 1.45 var(--sans);
    white-space: normal;
  }
  :where(&) .home-map-tip::before {
    display: none;
  }
  :where(&) .tip {
    min-width: 220px;
    max-width: 320px;
    padding: 10px 12px;
  }
  :where(&) .tip-head {
    display: flex;
    align-items: center;
    justify-content: space-between;
    gap: 10px;
  }
  :where(&) .tip-head b {
    font-size: calc(13px * var(--fs));
    font-weight: 700;
  }
  :where(&) .tip-chip {
    flex: none;
    padding: 1px 8px;
    border-radius: 999px;
    font-size: calc(10.5px * var(--fs));
    font-weight: 600;
    background: var(--bg-4);
    color: var(--fg-2);
  }
  :where(&) .tip-chip.ok {
    background: var(--green-wash);
    color: var(--green);
  }
  :where(&) .tip-chip.warn {
    background: var(--amber-wash);
    color: var(--amber);
  }
  :where(&) .tip-chip.bad {
    background: var(--red-wash);
    color: var(--red);
  }
  :where(&) .tip-sub {
    margin-top: 1px;
    font-size: calc(10.5px * var(--fs));
    color: var(--fg-3);
  }
  :where(&) .tip-rows {
    display: grid;
    grid-template-columns: auto 1fr;
    gap: 3px 12px;
    margin: 8px 0 0;
    padding-top: 8px;
    border-top: 1px solid var(--line);
  }
  :where(&) .tip-rows dt {
    color: var(--fg-3);
    white-space: nowrap;
  }
  :where(&) .tip-rows dd {
    margin: 0;
    color: var(--fg);
  }
  :where(&) .tip-rows dd.busy {
    color: var(--green);
  }
  :where(&) .tip-rows dd.blocked {
    color: var(--red);
  }
  :where(&) .tip-hint {
    margin-top: 8px;
    padding-top: 6px;
    border-top: 1px solid var(--line);
    font-size: calc(10.5px * var(--fs));
    color: var(--accent);
  }
  :where(&) .tip {
    max-width: none;
  }
  :where(&) .tip-rows dd {
    white-space: nowrap;
  }
  :where(&) .home-map-tip {
    border: 1px solid var(--line-3);
    border-radius: 3px;
    background: var(--bg-2);
    box-shadow: none;
  }
  :where(&) .tip {
    padding: 8px 10px;
    min-width: 200px;
  }
  :where(&) .tip-head b {
    font-size: calc(12.5px * var(--fs));
  }
  :where(&) .tip-chip {
    padding: 0;
    border-radius: 0;
    background: none !important;
    font-weight: 600;
  }
  :where(&) .tip-sub {
    color: var(--fg-3);
  }
  :where(&) .tip-rows {
    margin-top: 6px;
    padding-top: 6px;
  }
  :where(&) .tip-hint {
    display: none;
  }
  :where(&) .home-map-pier.hl {
    outline: 2px solid var(--accent);
    outline-offset: 1px;
    z-index: 5;
  }
  :where(&) .home-map-pier-mini.hl {
    outline: 2px solid var(--accent);
    outline-offset: 1px;
    z-index: 5;
  }
  :where(&) .home-map-pier.dim {
    opacity: 0.45;
  }
  :where(&) .home-map-pier-mini.dim {
    opacity: 0.45;
  }
  :where(&) .hud-tag {
    position: absolute;
    left: 0;
    top: 0;
    display: inline-flex;
    align-items: center;
    gap: 6px;
    height: auto;
    padding: 4px 9px 4px 7px;
    border: 1px solid rgba(160, 190, 220, 0.28);
    border-radius: 4px;
    background: rgba(8, 13, 19, 0.86);
    color: #e6edf4;
    font: 600 calc(11px * var(--fs)) / 1.25 var(--sans);
    white-space: nowrap;
    cursor: pointer;
    backdrop-filter: blur(3px);
    -webkit-backdrop-filter: blur(3px);
    transition:
      opacity 0.15s,
      border-color 0.15s;
  }
  :where(&) .hud-tag b {
    font-weight: 700;
    letter-spacing: 0.01em;
  }
  :where(&) .hud-tag em {
    font-style: normal;
    font-family: var(--mono);
    font-size: calc(10.5px * var(--fs));
    color: #9fb3c8;
    padding-left: 7px;
    border-left: 1px solid rgba(160, 190, 220, 0.25);
  }
  :where(&) .hud-tag i {
    width: 7px;
    height: 7px;
    border-radius: 50%;
    background: #6b7c8f;
    flex: none;
  }
  :where(&) .hud-tag.st-busy i {
    background: #3ccf91;
    box-shadow: 0 0 0 3px rgba(60, 207, 145, 0.18);
  }
  :where(&) .hud-tag.st-busy em {
    color: #6fe3b2;
  }
  :where(&) .hud-tag.st-blocked i {
    background: #f2555d;
  }
  :where(&) .hud-tag.st-blocked em {
    color: #ff8a90;
  }
  :where(&) .hud-tag.mini {
    padding: 3px 7px 3px 6px;
    font-size: calc(10px * var(--fs));
    gap: 5px;
  }
  :where(&) .hud-tag.hl {
    border-color: #ff7043;
    box-shadow: 0 0 0 1px #ff7043;
    z-index: 5;
  }
  :where(&) .hud-tag.dim {
    opacity: 0.35;
  }
  :where(&) .home-map-tip {
    padding: 0 !important;
    border: 1px solid rgba(160, 190, 220, 0.3) !important;
    border-radius: 4px !important;
    background: rgba(8, 13, 19, 0.94) !important;
    color: #e6edf4 !important;
    box-shadow: none !important;
  }
  :where(&) .home-map-tip .tip {
    min-width: 240px;
    padding: 10px 12px 11px;
  }
  :where(&) .home-map-tip .tip-head {
    gap: 14px;
  }
  :where(&) .home-map-tip .tip-head b {
    font-size: calc(13px * var(--fs));
    color: #fff;
  }
  :where(&) .home-map-tip .tip-chip {
    font-family: var(--mono);
    font-size: calc(11px * var(--fs));
    color: #9fb3c8;
  }
  :where(&) .home-map-tip .tip-chip.ok {
    color: #6fe3b2;
  }
  :where(&) .home-map-tip .tip-chip.warn {
    color: #f5c26b;
  }
  :where(&) .home-map-tip .tip-chip.bad {
    color: #ff8a90;
  }
  :where(&) .home-map-tip .tip-sub {
    color: #7f93a8;
  }
  :where(&) .tip-meter {
    display: flex;
    gap: 3px;
    margin-top: 8px;
  }
  :where(&) .tip-meter span {
    flex: 1;
    height: 6px;
    border-radius: 1px;
    background: rgba(160, 190, 220, 0.18);
  }
  :where(&) .tip-meter span.on {
    background: #3ccf91;
  }
  :where(&) .tip-meter span.bad {
    background: #f2555d;
  }
  :where(&) .home-map-tip .tip-rows {
    border-top-color: rgba(160, 190, 220, 0.18);
    grid-template-columns: auto 1fr auto;
    align-items: center;
  }
  :where(&) .home-map-tip .tip-rows dt {
    color: #7f93a8;
    font-family: var(--mono);
    font-size: calc(10.5px * var(--fs));
  }
  :where(&) .home-map-tip .tip-rows dd {
    color: #e6edf4;
  }
  :where(&) .home-map-tip .tip-rows dd.busy {
    color: #e6edf4;
  }
  :where(&) .home-map-tip .tip-rows dd.idle {
    color: #7f93a8;
  }
  :where(&) .home-map-tip .tip-rows .tip-bar {
    width: 54px;
    height: 5px;
    border-radius: 3px;
    background: rgba(160, 190, 220, 0.18);
    overflow: hidden;
  }
  :where(&) .home-map-tip .tip-rows .tip-bar i {
    display: block;
    height: 100%;
    background: #3ccf91;
  }
  :where(&) .home-map-tip .tip-rows .tip-pct {
    font-family: var(--mono);
    font-size: calc(10px * var(--fs));
    color: #6fe3b2;
    text-align: right;
  }
  :where(&) .home-map-tip .tip-big {
    margin-top: 8px;
    display: flex;
    align-items: baseline;
    gap: 6px;
  }
  :where(&) .home-map-tip .tip-big b {
    font-family: var(--mono);
    font-size: calc(18px * var(--fs));
    color: #f5c26b;
  }
  :where(&) .home-map-tip .tip-big span {
    color: #9fb3c8;
    font-size: calc(11px * var(--fs));
  }
  :where(&) .home-map-tip .tip-pct {
    display: inline-flex;
    align-items: center;
    gap: 6px;
  }
  :where(&) .home-map-tip .tip-bar {
    display: inline-block;
  }
  &.anim .leaflet-marker-icon.home-map-vessel-wrap {
    transition: none;
  }
  :where(&) .hud-tag {
    border-color: var(--line-3);
    background: color-mix(in srgb, var(--bg-2) 92%, transparent);
    color: var(--fg);
    box-shadow: 0 1px 3px rgba(0, 0, 0, 0.18);
  }
  :where(&) .hud-tag em {
    color: var(--fg-2);
    border-left-color: var(--line-2);
  }
  :where(&) .hud-tag i {
    background: var(--fg-3);
  }
  :where(&) .hud-tag.st-busy i {
    background: var(--green);
    box-shadow: 0 0 0 3px var(--green-wash);
  }
  :where(&) .hud-tag.st-busy em {
    color: var(--green);
  }
  :where(&) .hud-tag.st-blocked i {
    background: var(--red);
  }
  :where(&) .hud-tag.st-blocked em {
    color: var(--red);
  }
  :where(&) .hud-tag.hl {
    border-color: var(--accent);
    box-shadow: 0 0 0 1px var(--accent);
  }
  :where(&) .home-map-tip {
    border-color: var(--line-3) !important;
    background: var(--bg-2) !important;
    color: var(--fg) !important;
    box-shadow: 0 4px 14px rgba(0, 0, 0, 0.18) !important;
  }
  :where(&) .home-map-tip .tip-head b {
    color: var(--fg);
  }
  :where(&) .home-map-tip .tip-chip {
    color: var(--fg-2);
  }
  :where(&) .home-map-tip .tip-chip.ok {
    color: var(--green);
  }
  :where(&) .home-map-tip .tip-chip.warn {
    color: var(--amber);
  }
  :where(&) .home-map-tip .tip-chip.bad {
    color: var(--red);
  }
  :where(&) .home-map-tip .tip-sub {
    color: var(--fg-3);
  }
  :where(&) .home-map-tip .tip-rows dt {
    color: var(--fg-3);
  }
  :where(&) .home-map-tip .tip-rows dd.idle {
    color: var(--fg-3);
  }
  :where(&) .home-map-tip .tip-rows {
    border-top-color: var(--line);
  }
  :where(&) .home-map-tip .tip-rows dd {
    color: var(--fg);
  }
  :where(&) .home-map-tip .tip-rows dd.busy {
    color: var(--fg);
  }
  :where(&) .home-map-tip .tip-rows .tip-bar {
    background: var(--bg-4);
  }
  :where(&) .tip-meter span {
    background: var(--bg-4);
  }
  :where(&) .home-map-tip .tip-rows .tip-bar i {
    background: var(--green);
  }
  :where(&) .tip-meter span.on {
    background: var(--green);
  }
  :where(&) .tip-meter span.bad {
    background: var(--red);
  }
  :where(&) .home-map-tip .tip-rows .tip-pct {
    color: var(--green);
  }
  :where(&) .home-map-tip .tip-big b {
    color: var(--amber);
  }
  :where(&) .home-map-tip .tip-big span {
    color: var(--fg-2);
  }
`;
const HomeMapContext = styled.div`
  position: absolute;
  top: 10px;
  left: 10px;
  z-index: 500;
  display: flex;
  flex-direction: column;
  align-items: flex-start;
  gap: 5px;
  pointer-events: none;

  & .chip {
    background: var(--bg-2);
    font-family: var(--sans);
  }
  & {
    display: flex;
    gap: 6px;
    flex-wrap: wrap;
  }
`;
const HomeWxChip = styled.span`
  display: inline-flex;
  align-items: center;
  gap: 5px;
  padding: 3px 8px;
  font-size: calc(11.5px * var(--fs));
  background: var(--bg-1);
  border: 1px solid var(--amber);
  color: var(--amber);

  &.on {
    background: var(--red);
    border-color: var(--red);
    color: #fff;
  }
`;
const HomeNight = styled.span`
  display: inline-flex;
  align-items: center;
  gap: 6px;
  background: var(--bg-2);
  border: 1px solid var(--line-2);
  padding: 3px 7px;
  font-size: calc(10px * var(--fs));
  color: var(--fg-2);
`;
const HomeArrCount = styled.b`
  min-width: 22px;
  padding: 1px 7px;
  border-radius: 10px;
  background: var(--accent-wash);
  color: var(--accent);
  font-size: calc(11px * var(--fs));
  text-align: center;
`;
const HomeArrIncidents = styled.div`
  flex: none;
  display: flex;
  flex-direction: column;
  gap: 4px;
  padding: 6px 6px 0;

  & button {
    display: flex;
    align-items: flex-start;
    gap: 6px;
    padding: 7px 9px;
    border: 1px solid var(--amber);
    border-radius: 6px;
    background: var(--amber-wash);
    color: var(--fg);
    text-align: left;
    font-family: var(--sans);
    font-size: calc(11px * var(--fs));
    cursor: pointer;
  }
  & .bp6-icon {
    margin-top: 2px;
    color: var(--amber);
  }
  & strong {
    color: var(--amber);
  }
`;
const HomeArrEmpty = styled.div`
  padding: 16px 8px;
  text-align: center;
  font-size: calc(12px * var(--fs));
  color: var(--fg-3);
`;
const HomeArr = styled.button`
  display: grid;
  grid-template-columns: 52px minmax(0, 1fr) auto;
  align-items: center;
  gap: 10px;
  width: 100%;
  padding: 8px 10px;
  border: 1px solid var(--line);
  border-radius: 6px;
  background: var(--bg-1);
  color: var(--fg);
  text-align: left;
  font-family: var(--sans);
  cursor: pointer;
  transition:
    border-color 0.12s,
    background 0.12s;

  &:hover {
    border-color: var(--line-3);
    background: var(--bg-4);
  }
  &.on {
    border-color: var(--accent);
    background: var(--accent-wash);
  }
  & {
    display: flex !important;
    flex-wrap: wrap;
    align-items: baseline;
    column-gap: 14px;
    row-gap: 2px;
    padding: 9px 12px !important;
  }
  & {
    display: flex !important;
    flex-wrap: wrap;
  }
  @container arrivals (max-width: 560px) {
    & {
      row-gap: 4px;
      column-gap: 10px;
    }
  }
  @container arrivals (max-width: 560px) {
    &::after {
      content: '';
      order: 3;
      flex-basis: 100%;
      height: 0;
    }
  }
  @container arrivals (min-width: 561px) {
    & {
      flex-wrap: nowrap !important;
    }
  }
`;
const HomeArrTime = styled.span`
  display: flex;
  flex-direction: column;
  align-items: flex-start;
  padding-right: 8px;
  border-right: 1px solid var(--line);

  & b {
    font-size: calc(14px * var(--fs));
    font-weight: 600;
    color: var(--fg);
    line-height: 1.2;
  }
  & small {
    font-size: calc(10.5px * var(--fs));
    color: var(--fg-3);
  }
  & {
    flex: none;
    padding: 0 !important;
    border: 0 !important;
    display: inline !important;
  }
  & b {
    font-size: calc(14px * var(--fs));
    font-weight: 600;
    color: var(--fg);
  }
  & small {
    font-size: calc(10.5px * var(--fs));
    color: var(--fg-3);
  }
  @container arrivals (max-width: 560px) {
    & {
      order: 1;
    }
  }
  @container arrivals (max-width: 560px) {
    & small {
      display: none;
    }
  }
  & b {
    font-variant-numeric: tabular-nums;
  }
`;
const HomeArrName = styled.strong`
  flex: none;
  font-size: calc(13px * var(--fs));
  color: var(--fg);
  white-space: nowrap;

  @container arrivals (max-width: 560px) {
    & {
      order: 2;
      flex: 1 1 0;
      min-width: 0;
      overflow: hidden;
      text-overflow: ellipsis;
    }
  }
  @container arrivals (min-width: 561px) {
    & {
      flex: 0 1 auto;
      min-width: 0;
      overflow: hidden;
      text-overflow: ellipsis;
    }
  }
`;
const HomeArrCargo = styled.span`
  flex: 1 1 auto;
  font-size: calc(11.5px * var(--fs));
  color: var(--fg-2);
  white-space: nowrap;

  @container arrivals (max-width: 560px) {
    & {
      order: 4;
      flex: 1 1 0;
      min-width: 0;
      overflow: hidden;
      text-overflow: ellipsis;
    }
  }
  @container arrivals (min-width: 561px) {
    & {
      flex: 1 1 0;
      min-width: 0;
      overflow: hidden;
      text-overflow: ellipsis;
    }
  }
`;
const HomeArrBerth = styled.span`
  padding: 1px 7px;
  border: 1px solid var(--accent);
  border-radius: 4px;
  color: var(--accent);
  font-family: var(--mono);
  font-size: calc(11px * var(--fs));
  font-weight: 600;

  & {
    flex: none;
    font-family: var(--mono);
    font-size: calc(12px * var(--fs));
    font-weight: 600;
    color: var(--accent);
    white-space: nowrap;
  }
  @container arrivals (max-width: 560px) {
    & {
      order: 5;
      margin-left: 0;
    }
  }
`;
const HomeArrLeft = styled.span`
  flex: none;
  margin-left: auto;
  font-size: calc(11px * var(--fs));
  color: var(--fg-3);
  white-space: nowrap;

  @container arrivals (max-width: 560px) {
    & {
      order: 3;
      margin-left: 0;
    }
  }
  & {
    flex: none;
    min-width: 7.2em;
    text-align: right;
    font-variant-numeric: tabular-nums;
  }
`;
const HomeTimeControls = styled.div`
  display: flex;
  gap: 1px;
  flex: none;

  & .bp6-button {
    min-width: 25px;
    padding: 0 4px;
  }
  @media (max-width: 1360px) {
    & .bp6-button {
      min-width: 23px;
    }
  }
`;
const HomeClock = styled.div`
  display: flex;
  flex-direction: column;
  min-width: 67px;
  line-height: 1.15;
  flex: none;

  & time {
    font-size: calc(20px * var(--fs));
    color: var(--accent);
  }
  & > span {
    margin-top: 3px;
    color: var(--fg-2);
    font-size: calc(10px * var(--fs));
  }
`;
const HomeTimeSlider = styled.div`
  position: relative;
  flex: 1;
  min-width: 0;
  height: 36px;
  padding-top: 3px;
  margin: 0 4px;

  & input {
    position: relative;
    display: block;
    width: 100%;
    height: 20px;
    padding: 0;
    margin: 0;
    appearance: none;
    background: transparent;
    cursor: pointer;
  }
  & input::-webkit-slider-thumb {
    appearance: none;
    width: 10px;
    height: 18px;
    border: 1px solid var(--accent-2);
    border-radius: 0;
    background: var(--accent);
  }
  & input::-moz-range-thumb {
    width: 8px;
    height: 16px;
    border: 1px solid var(--accent-2);
    border-radius: 0;
    background: var(--accent);
  }
  & input {
    height: 24px;
  }
`;
const HomeTimeTrack = styled.div`
  position: absolute;
  left: 0;
  right: 0;
  top: 9px;
  height: 7px;
  overflow: hidden;
  background: var(--line-3);
  pointer-events: none;

  & {
    top: 4px;
    height: 16px;
    border-radius: 3px;
  }
`;
const HomeTimeBand = styled.span`
  position: absolute;
  top: 0;
  bottom: 0;

  &.night {
    background: var(--bg-0);
  }
  &.weather {
    top: 3px;
    background: var(--red);
  }
  &.block {
    top: 3px;
    background: var(--violet);
  }
  &.weather {
    top: 0;
  }
  & em {
    position: absolute;
    inset: 0;
    display: flex;
    align-items: center;
    justify-content: center;
    overflow: hidden;
    font: 600 calc(9.5px * var(--fs)) var(--sans);
    font-style: normal;
    white-space: nowrap;
    color: var(--fg-2);
  }
  &.weather em {
    color: #fff;
  }
  &.block em {
    color: #fff;
  }
  &.weather {
    top: auto;
    bottom: 0;
    height: 5px;
    border-radius: 0;
  }
  &.block {
    top: auto;
    bottom: 0;
    height: 5px;
    border-radius: 0;
  }
  &.weather em {
    display: none;
  }
  &.block em {
    display: none;
  }
`;
const HomeTimeTicks = styled.div`
  position: absolute;
  left: 0;
  right: 0;
  bottom: 0;
  height: 12px;

  & span {
    position: absolute;
    transform: translateX(-50%);
    font-size: calc(9px * var(--fs));
    color: var(--fg-2);
    white-space: nowrap;
  }
  & span:first-child {
    transform: none;
  }
`;
const HomeGanttTabs = styled.div`
  display: inline-flex;
  gap: 2px;
  margin-right: 6px;

  & button {
    height: 30px;
    padding: 0 12px;
    border: 0;
    border-bottom: 2px solid transparent;
    background: none;
    color: var(--fg-2);
    font: inherit;
    font-size: calc(13px * var(--fs));
    font-weight: 600;
    cursor: pointer;
  }
  & button:hover {
    color: var(--fg);
  }
  & button.on {
    color: var(--fg);
    border-bottom-color: var(--accent);
  }
`;
const HomeGanttStat = styled.span`
  padding: 2px 8px;
  border-radius: 10px;
  background: var(--amber-wash);
  color: var(--fg-2);
  font-size: calc(11px * var(--fs));

  & b {
    color: var(--amber);
    margin-right: 2px;
  }
  &.dem {
    background: var(--red-wash);
  }
  &.dem b {
    color: var(--red);
  }
  &.busy {
    background: var(--green-wash);
  }
  &.busy b {
    color: var(--green);
  }
`;
const HomeGanttSwitch = styled.div`
  display: inline-flex;
  margin-left: auto;
  border: 1px solid var(--line-2);
  border-radius: 6px;
  overflow: hidden;

  & button {
    display: inline-flex;
    align-items: center;
    gap: 5px;
    height: 28px;
    padding: 0 10px;
    border: 0;
    background: var(--bg-2);
    color: var(--fg-2);
    font: inherit;
    font-size: calc(12px * var(--fs));
    cursor: pointer;
  }
  & button + button {
    border-left: 1px solid var(--line-2);
  }
  & button.on {
    background: var(--accent-wash);
    color: var(--accent);
    font-weight: 600;
  }
  & kbd {
    padding: 0 4px;
    border: 1px solid var(--line-2);
    border-radius: 3px;
    font: 600 calc(9calc (5px * var(--fs)) * var(--fs)) var(--mono);
    color: var(--fg-3);
  }
`;
const HomeGanttPiers = styled.div`
  display: flex;
  flex-wrap: wrap;
  gap: 4px;
  flex: none;
  padding: 6px 12px 8px;
  border-bottom: 1px solid var(--line);

  & button {
    display: inline-flex;
    align-items: center;
    gap: 6px;
    height: 28px;
    padding: 0 10px;
    border: 1px solid var(--line-2);
    border-radius: 4px;
    background: var(--bg-2);
    color: var(--fg-2);
    font: inherit;
    font-size: calc(12px * var(--fs));
    font-weight: 600;
    cursor: pointer;
  }
  & button:hover {
    border-color: var(--line-3);
    color: var(--fg);
  }
  & button.on {
    border-color: var(--accent);
    background: var(--accent-wash);
    color: var(--accent);
  }
  & button span {
    font-family: var(--mono);
    font-size: calc(10.5px * var(--fs));
    color: var(--fg-3);
  }
  & button span.busy {
    color: var(--green);
  }
`;
