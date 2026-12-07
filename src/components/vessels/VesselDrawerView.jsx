import styled from "@emotion/styled";
import { Drawer, Icon, Button } from "@blueprintjs/core";
import St from "../common/St.jsx";
import { PHASE } from "../../utils/views/VesselDrawer.js";
import { notesOf, historyOf } from "../../stores/workspace.js";
import { fmtDur, fmt, money, fmtFull } from "../../utils/time.js";
import { contractSourceFields } from "../../utils/contract.js";
import Panel from "../common/Panel.jsx";
import Details from "./Details.jsx";
import VesselNotes from "./VesselNotes.jsx";
import VesselHistory from "./VesselHistory.jsx";
function VesselDrawerView({
  TICK_ROW_PX,
  W,
  X,
  amt,
  berth,
  berthOf,
  best,
  bestP,
  bname,
  closeDrawer,
  d,
  dark,
  eta,
  isScheduler,
  live,
  me,
  p,
  rateText,
  raw,
  scenarioId,
  scrollRef,
  setView,
  sim,
  steps,
  ticks,
  tourActive,
  v,
  view
}) {
  return <VesselDrawer isOpen position="right" size="460px" onClose={closeDrawer} className={`${dark} vessel-drawer`} portalClassName="vessel-drawer-portal" hasBackdrop={false} autoFocus={!tourActive} enforceFocus={!tourActive} canEscapeKeyClose={!tourActive} canOutsideClickClose={!tourActive}>
      <VesselDrawerRoot className={"vessel-drawer-root"} data-tour="drawer" data-mode={view} role="dialog" aria-modal={!tourActive} aria-labelledby="vessel-drawer-title">
        <VesselDrawerHead className={"vessel-drawer-head"}>
          <Icon icon="cargo-ship" size={15} className={"muted"} />
          <div>
            <h2 id="vessel-drawer-title">{v.fullName ?? v.name}{view === 'evidence' && <span>계획 일정</span>}</h2>
            <VesselDrawerIdent className={"vessel-drawer-ident"}>{live && <St tone={PHASE[me.phase].tone}>{PHASE[me.phase].label}</St>}<span className={"muted"}>{v.nameEn ?? v.callSign}</span></VesselDrawerIdent>
          </div>
          <Button icon="cross" variant="minimal" aria-label="닫기" onClick={closeDrawer} />
        </VesselDrawerHead>
        <VesselDrawerTabs className={"vessel-drawer-tabs"} aria-label="선박 카드 보기">
          {[['card', '요약'], ['contract', '계약'], ['evidence', '계획 일정'], ['notes', `메모 ${notesOf(scenarioId, v.id).length}`], ['history', `변경 이력 ${historyOf(scenarioId, v.id).length}`]].map(([id, label]) => <button key={id} type="button" className={view === id ? 'on' : ''} aria-current={view === id ? 'page' : undefined} onClick={() => setView(id)}>{label}</button>)}
        </VesselDrawerTabs>

        <VesselDrawerScroll className={"vessel-drawer-scroll"} ref={scrollRef}>
          {view === 'card' ? <>
            {/* 11-25 한눈에: 도착 → 대기 → 접안, 작업 → 이안 흐름 위에 지금 어디인지. 제원과 갈 수 있는 부두는 접어 둔다 */}
            <VcFlow className={"vc-flow"} role="list" aria-label="입항 흐름">
              {[{
              k: 'arrive',
              label: '도착',
              at: eta,
              sub: '정박지'
            }, {
              k: 'wait',
              label: '대기',
              dur: Math.max(0, p.etb - eta),
              sub: p.etb > eta ? fmtDur(p.etb - eta) : '없음'
            }, {
              k: 'berth',
              label: '접안, 작업',
              at: p.etb,
              sub: berth?.label ?? p.bid
            }, {
              k: 'leave',
              label: '이안',
              at: p.etu,
              sub: fmtDur(p.etu - p.etb) + ' 머묾'
            }].map((step, i) => {
              const order = {
                coming: -1,
                waiting: 1,
                berthed: 2,
                left: 4
              }[me.phase] ?? -1;
              const state = !live ? 'todo' : i < order ? 'done' : i === order ? 'now' : 'todo';
              return <VcStep key={step.k} role="listitem" className={`vc-step ${state}`}>
                    <VcDot className={"vc-dot"} />
                    <VcLabel className={"vc-label"}>{step.label}</VcLabel>
                    <b className={"num"}>{step.at != null ? fmt(step.at) : step.sub}</b>
                    {step.at != null && <small>{step.sub}</small>}
                  </VcStep>;
            })}
            </VcFlow>

            <VcFacts className={"vc-facts"}>
              <div><span>화물</span><b>{v.product}</b><small>{v.dir}</small><small className={"num"}>{v.ton.toLocaleString()} t</small></div>
              <div><span>배정 선석</span><b>{berth?.name ?? p.bid}</b></div>
              {isScheduler && <div className={d.cents > 0 ? 'dem' : 'ok'}><span>예상 체선</span><b className={"num"}>{d.cents > 0 ? money(d.cents) : '없음'}</b><small>{d.cents > 0 ? fmtDur(d.excessMin) : '허용 시간 안'}</small></div>}
            </VcFacts>

            <VcMore className={"vc-more"}>
              <summary>선박 정보</summary>
              <VcGrid className={"vc-grid"}>
                <div><dt>영문 선명</dt><dd>{v.nameEn ?? '-'}</dd></div>
                <div><dt>호출부호, 항차</dt><dd className={"mono"}>{v.callSign}, {Number(v.voyage)}항차</dd></div>
                <div><dt>선종</dt><dd>{v.cls ?? v.vtype ?? '-'}</dd></div>
                <div><dt>선적</dt><dd>{v.flag ?? '-'}</dd></div>
                <div><dt>DWT</dt><dd className={"num"}>{v.dwt?.toLocaleString() ?? '-'} t</dd></div>
                <div><dt>GT</dt><dd className={"num"}>{v.grt?.toLocaleString() ?? '-'}</dd></div>
                <div><dt>LOA, 폭</dt><dd className={"num"}>{v.loa ?? '-'} m{v.web?.beam ? `, ${v.web.beam} m` : ''}</dd></div>
                <div><dt>흘수</dt><dd className={"num"}>{v.draft ?? '-'} m</dd></div>
                {v.web?.built && <div><dt>건조</dt><dd className={"num"}>{v.web.built}년</dd></div>}
                {v.web?.imo && <div><dt>IMO</dt><dd className={"mono"}>{v.web.imo}</dd></div>}
              </VcGrid>
            </VcMore>

            <VcMore className={"vc-more"}>
              <summary>접안 가능한 선석 <span className={"num"}>{v.compat.length}</span></summary>
              <VcBerths className={"vc-berths"}>{v.compat.map(id => <VcBerth key={id} className={`vc-berth ${id === p.bid ? 'on' : ''}`} title={v.rates[id] ? `하역 속도 ${Math.round(v.rates[id]).toLocaleString()} t/h` : ''}>
                  {berthOf(id)?.label ?? id}{id === p.bid && <em>배정</em>}
                </VcBerth>)}</VcBerths>
            </VcMore>
          </> : view === 'contract' ? <>
            <Panel code="CONTRACT" title="계약 조건">
              <Details rows={[['값 출처', v.contract.source ? <><span className={"keep"}>계약 {v.contract.source.label}</span><br /><span className={"muted keep"}>{contractSourceFields(v.contract.source)} 반영</span></> : '데이터셋'], ['허용 시간', <span className={"num"}>{v.contract.laytimeH} h</span>], ['일 체선료', rateText], ['NOR 제출', v.nor != null ? <span className={"num"}>{fmtFull(v.nor)}</span> : <span className={"muted"}>자료 없음</span>], ['LayCan', v.laycan ? <><span className={"num"}>{fmt(v.laycan.from)} ~ {fmt(v.laycan.to)}</span>{v.laycan.case && <span className={"muted"}> ({v.laycan.case})</span>}</> : <span className={"muted"}>없음</span>], ['NOR 뒤 개시', raw?.notice_hours != null ? <span className={"num"}>{raw.notice_hours} h</span> : <span className={"muted"}>자료 없음</span>], ['기상 공제', raw?.weather_deduct_pct != null ? <span className={"num"}>{raw.weather_deduct_pct}%</span> : <span className={"muted"}>자료 없음</span>], ['CFR', v.contract.cfr ? '예' : '아니오']]} />
            </Panel>
          </> : view === 'evidence' ? <>
            {/* 11-26 주변 패널과 같은 모양(각진 테두리 · 왼쪽 색 줄). 체선이 없으면 한 줄만 */}
            <VdVerdict className={`vd-verdict ${d.cents > 0 ? 'dem' : 'ok'}`}>
              <VdVerdictK className={"vd-verdict-k"}>{d.cents > 0 ? '예상 체선료' : '예상 체선 없음'}</VdVerdictK>
              {d.cents > 0 && <>
                <b className={"num"}>{isScheduler ? money(d.cents) : fmtDur(d.excessMin)}</b>
                <p>호스 분리가 허용 시간 끝보다 <b className={"num"}>{fmtDur(d.excessMin)}</b> 늦을 예정입니다.{d.weatherMin > 0 && ` 기상 ${fmtDur(d.weatherMin)}은 공제됩니다.`}</p>
              </>}
            </VdVerdict>

            {/* 11-25 구간별 일정: 범례 없이 줄 이름과 칸 안의 글로 읽힌다 */}
            <Panel title="구간별 일정" pad>
              <VesselTimeline className={"tf"} role="img" aria-label={`도착 ${fmt(eta)}, 접안 ${fmt(p.etb)}, 정박시간 개시 ${fmt(p.ls)}, 호스 분리 ${fmt(p.hose)}, 체선 ${fmtDur(d.excessMin)}`}>
                <VesselTimelineGuides className={"tf-guides"} aria-hidden="true" style={{
                bottom: ticks.h
              }}>{[eta, p.etb, p.hose, p.etu].map((at, i) => <VesselTimelineGuide key={i} className={"tf-guide"} style={{
                  left: X(at)
                }} />)}</VesselTimelineGuides>
                <VesselTimelineLane className={"tf-lane"}>
                  <VesselTimelineName className={"tf-name"}>배 위치</VesselTimelineName>
                  <VesselTimelineTrack className={"tf-track"}>
                    {eta < p.etb && <VesselTimelineSeg className={"tf-seg wait"} style={{
                    left: X(eta),
                    width: W(eta, p.etb)
                  }}><em>정박지 대기 {fmtDur(p.etb - eta)}</em></VesselTimelineSeg>}
                    <VesselTimelineSegWork className={"tf-seg work"} style={{
                    left: X(p.etb),
                    width: W(p.etb, p.etu)
                  }}><em>부두 작업 {fmtDur(p.etu - p.etb)}</em></VesselTimelineSegWork>
                  </VesselTimelineTrack>
                </VesselTimelineLane>
                <VesselTimelineLane className={"tf-lane"}>
                  <VesselTimelineName className={"tf-name"}>허용 시간</VesselTimelineName>
                  <VesselTimelineTrack className={"tf-track"}>
                    <VesselTimelineSeg className={"tf-seg lay"} style={{
                    left: X(p.ls),
                    width: W(p.ls, p.le)
                  }}><em>{v.contract.laytimeH}시간, {fmt(p.ls).split(' ')[1]} 시작</em></VesselTimelineSeg>
                  </VesselTimelineTrack>
                </VesselTimelineLane>
                <VesselTimelineLane className={"tf-lane"}>
                  <VesselTimelineName className={"tf-name"}>체선</VesselTimelineName>
                  <VesselTimelineTrack className={"tf-track"}>
                    {d.excessMin > 0 ? <VesselTimelineSeg className={"tf-seg dem"} style={{
                    left: X(p.le),
                    width: W(p.le, p.hose)
                  }}><em>{fmtDur(d.excessMin)} 초과</em></VesselTimelineSeg> : <VesselTimelineNone className={"tf-none"}>없음</VesselTimelineNone>}
                  </VesselTimelineTrack>
                </VesselTimelineLane>
                <VesselTimelineAxis className={"tf-axis"}>
                  <VesselTimelineName className={"tf-name"} />
                  <VesselTimelineTrack className={"tf-track"} style={{
                  height: ticks.h
                }}>
                    {ticks.ms.map(m => <VesselTimelineTick key={m.k} className={`tf-tick ${m.x > 88 ? 'end' : m.x < 12 ? 'start' : ''}`} style={{
                    left: `${m.x.toFixed(2)}%`,
                    top: 2 + m.row * TICK_ROW_PX
                  }}><b>{m.k}</b><span className={"num"}>{fmt(m.at)}</span></VesselTimelineTick>)}
                  </VesselTimelineTrack>
                </VesselTimelineAxis>
              </VesselTimeline>
            </Panel>

            <Panel title="단계별 예정 시각">
              <VesselDrawerCalc className={"vessel-drawer-calc"}>
                {steps.map((s, i) => <li key={s.k}>
                  <VesselDrawerStepHead className={"vessel-drawer-step-head"}><VesselDrawerStepNo className={"vessel-drawer-step-no num"}>{i + 1}</VesselDrawerStepNo><b>{s.k}</b><strong className={"num"}>{s.at == null ? '-' : fmt(s.at)}</strong></VesselDrawerStepHead>
                  <p>{s.f}</p>
                </li>)}
              </VesselDrawerCalc>
              <Details rows={[['체선 시간', <><b className={d.excessMin > 0 ? 'c-red' : ''}>{fmtDur(d.excessMin)}</b></>], ['기상체선 시간', <>{d.weatherMin > 0 ? fmtDur(d.weatherMin) : '없음'}</>], ['일 체선료', rateText], ['체선료', <><b className={`num ${d.cents > 0 ? 'c-red' : 'c-green'}`}>{amt(d.cents)}</b></>]]} />
            </Panel>

            {bestP && <Panel title="최저안과 비교">
                <Details rows={[[sim.label, <>{bname(p.bid)}, 접안 <span className={"num"}>{fmt(p.etb)}</span>, 체선료 {amt(d.cents)}</>], bestP && [`최저안 ${best.label}`, <>{bname(bestP.bid)}, 접안 <span className={"num"}>{fmt(bestP.etb)}</span>, 체선료 {amt(bestP.dem.cents)}</>]]} />
              </Panel>}
          </> : view === 'notes' ? <VesselNotes scenarioId={scenarioId} vessel={v} canWrite={isScheduler} /> : <VesselHistory scenarioId={scenarioId} vessel={v} />}
        </VesselDrawerScroll>
      </VesselDrawerRoot>
    </VesselDrawer>;
}
export default VesselDrawerView;
const VesselDrawer = styled(Drawer)`
  &.bp6-drawer {
    max-width: calc(100vw - 32px);
    background: var(--bg-1);
    border-left: 1px solid var(--line-3);
    box-shadow: none;
  }
`;
const VesselDrawerRoot = styled.section`
  display: flex;
  flex-direction: column;
  height: 100%;
  min-height: 0;
  color: var(--fg);
  font-family: var(--sans);
`;
const VesselDrawerHead = styled.header`
  display: flex;
  align-items: center;
  gap: 10px;
  flex: none;
  min-height: 67px;
  padding: 11px 12px 11px 16px;
  border-bottom: 1px solid var(--line-2);
  background: var(--bg-3);

  & > div {
    flex: 1;
    min-width: 0;
  }
  & h2 {
    font-size: calc(15px * var(--fs));
    overflow-wrap: anywhere;
    line-height: 1.4;
  }
  & h2 > span {
    display: block;
    color: var(--fg-2);
    font-size: calc(12px * var(--fs));
    font-weight: 400;
  }
`;
const VesselDrawerIdent = styled.span`
  display: flex;
  align-items: center;
  gap: 12px;
  margin-top: 3px;
  font-size: calc(10.5px * var(--fs));

  & > .mono {
    color: var(--accent);
  }
  & {
    display: inline-flex;
    align-items: center;
    gap: 8px;
  }
`;
const VesselDrawerTabs = styled.nav`
  display: flex;
  flex: none;
  gap: 2px;
  padding: 0 12px;
  border-bottom: 1px solid var(--line-2);
  background: var(--bg-2);

  & button {
    height: 34px;
    padding: 0 10px;
    border: 0;
    border-bottom: 2px solid transparent;
    background: none;
    color: var(--fg-2);
    font-size: calc(12.5px * var(--fs));
    cursor: pointer;
  }
  & button:hover {
    color: var(--fg);
  }
  & button.on {
    color: var(--accent);
    border-bottom-color: var(--accent);
  }
`;
const VesselDrawerScroll = styled.div`
  flex: 1;
  min-height: 0;
  overflow: auto;
  overscroll-behavior: contain;
  padding: 12px 14px 16px;

  & > .panel {
    flex: none;
    margin-bottom: 12px;
  }
  & .panel-body {
    flex: none;
    overflow: visible;
  }
  & .panel-head {
    gap: 7px;
    flex-wrap: wrap;
    padding: 7px 10px;
    min-height: 34px;
  }
  & .panel-code {
    font-size: calc(9.5px * var(--fs));
  }
  & .panel-desc {
    white-space: normal;
    font-size: calc(10.5px * var(--fs));
    color: var(--fg-2);
  }
`;
const VcFlow = styled.div`
  display: grid;
  grid-template-columns: repeat(4, 1fr);
  margin: 14px 14px 12px;
  position: relative;

  &::before {
    content: '';
    position: absolute;
    top: 7px;
    left: 12.5%;
    right: 12.5%;
    height: 2px;
    background: var(--line-2);
  }
`;
const VcStep = styled.div`
  position: relative;
  display: flex;
  flex-direction: column;
  align-items: center;
  gap: 3px;
  text-align: center;

  &.done .vc-dot {
    border-color: var(--fg-3);
    background: var(--fg-3);
  }
  &.now .vc-dot {
    border-color: var(--accent);
    background: var(--accent);
    box-shadow: 0 0 0 4px var(--accent-wash);
  }
  &.now .vc-label {
    color: var(--accent);
    font-weight: 600;
  }
  & b {
    font-size: calc(12px * var(--fs));
    color: var(--fg);
  }
  & small {
    font-size: calc(10.5px * var(--fs));
    color: var(--fg-3);
  }
`;
const VcDot = styled.span`
  width: 16px;
  height: 16px;
  border-radius: 50%;
  border: 2px solid var(--line-3);
  background: var(--bg-2);
  z-index: 1;
`;
const VcLabel = styled.span`
  margin-top: 2px;
  font-size: calc(11px * var(--fs));
  color: var(--fg-2);
`;
const VcFacts = styled.div`
  display: grid;
  grid-template-columns: repeat(auto-fit, minmax(0, 1fr));
  gap: 8px;
  margin: 0 14px 12px;

  & > div {
    display: flex;
    flex-direction: column;
    gap: 2px;
    padding: 10px 12px;
    border: 1px solid var(--line-2);
    border-radius: 8px;
    background: var(--bg-1);
    min-width: 0;
  }
  & span {
    font-size: calc(10.5px * var(--fs));
    color: var(--fg-3);
  }
  & b {
    font-size: calc(13px * var(--fs));
    color: var(--fg);
    overflow: hidden;
    text-overflow: ellipsis;
    white-space: nowrap;
  }
  & small {
    font-size: calc(10.5px * var(--fs));
    color: var(--fg-2);
  }
  & .dem {
    border-color: var(--red);
    background: var(--red-wash);
  }
  & .dem b {
    color: var(--red);
  }
  & .ok b {
    color: var(--green);
  }
`;
const VcMore = styled.details`
  margin: 0 14px 8px;
  border: 1px solid var(--line-2);
  border-radius: 8px;
  background: var(--bg-2);

  & summary {
    display: flex;
    align-items: center;
    gap: 6px;
    padding: 10px 12px;
    font-size: calc(12px * var(--fs));
    font-weight: 600;
    color: var(--fg);
    cursor: pointer;
    list-style: none;
  }
  & summary::-webkit-details-marker {
    display: none;
  }
  & summary::after {
    content: '▾';
    margin-left: auto;
    color: var(--fg-3);
    transition: transform 0.15s;
  }
  &[open] summary::after {
    transform: rotate(180deg);
  }
  & summary .num {
    padding: 0 6px;
    border-radius: 8px;
    background: var(--bg-4);
    font-size: calc(10.5px * var(--fs));
    color: var(--fg-2);
  }
`;
const VcGrid = styled.dl`
  display: grid;
  grid-template-columns: 1fr 1fr;
  gap: 8px 14px;
  margin: 0;
  padding: 4px 12px 12px;

  & div {
    min-width: 0;
  }
  & dt {
    font-size: calc(10.5px * var(--fs));
    color: var(--fg-3);
  }
  & dd {
    margin: 1px 0 0;
    font-size: calc(12px * var(--fs));
    color: var(--fg);
    overflow: hidden;
    text-overflow: ellipsis;
    white-space: nowrap;
  }
`;
const VcBerths = styled.div`
  display: flex;
  flex-wrap: wrap;
  gap: 6px;
  padding: 4px 12px 12px;
`;
const VcBerth = styled.span`
  display: inline-flex;
  align-items: center;
  gap: 4px;
  padding: 3px 9px;
  border: 1px solid var(--line-2);
  border-radius: 12px;
  font-family: var(--mono);
  font-size: calc(11px * var(--fs));
  color: var(--fg-2);

  &.on {
    border-color: var(--accent);
    background: var(--accent-wash);
    color: var(--accent);
    font-weight: 600;
  }
  & em {
    font-family: var(--sans);
    font-style: normal;
    font-size: calc(10px * var(--fs));
  }
`;
const VdVerdict = styled.div`
  margin: 12px 14px 8px;
  padding: 10px 12px;
  border: 1px solid var(--line);
  border-left: 3px solid var(--line-3);
  background: var(--bg-2);

  &.ok {
    border-left-color: var(--green);
  }
  &.dem {
    border-left-color: var(--red);
  }
  &.ok .vd-verdict-k {
    color: var(--green);
  }
  & > b {
    display: block;
    margin: 2px 0;
    font-size: calc(18px * var(--fs));
    font-weight: 600;
    line-height: 1.2;
    color: var(--red);
  }
  & p {
    margin: 0;
    font-size: calc(12px * var(--fs));
    color: var(--fg);
  }
`;
const VdVerdictK = styled.span`
  display: block;
  font-size: calc(12px * var(--fs));
  font-weight: 600;
  color: var(--fg);
`;
const VesselTimeline = styled.div`
  position: relative;
  display: grid;
  gap: 8px;
  padding: 4px 0 2px;
`;
const VesselTimelineGuides = styled.div`
  position: absolute;
  left: 62px;
  right: 0;
  top: 0;
  bottom: 40px;
  pointer-events: none;
  z-index: 1;
`;
const VesselTimelineGuide = styled.span`
  position: absolute;
  top: 0;
  bottom: 0;
  width: 0;
  border-left: 1px dashed var(--line-3);
`;
const VesselTimelineLane = styled.div`
  display: grid;
  grid-template-columns: 62px 1fr;
  align-items: center;
`;
const VesselTimelineName = styled.span`
  font-size: calc(11px * var(--fs));
  font-weight: 600;
  color: var(--fg-2);
`;
const VesselTimelineTrack = styled.div`
  position: relative;
  height: 26px;
  border-radius: 4px;
  background: var(--bg-1);
`;
const VesselTimelineSeg = styled.div`
  position: absolute;
  top: 3px;
  bottom: 3px;
  min-width: 4px;
  border-radius: 3px;
  overflow: hidden;
  display: flex;
  align-items: center;

  & em {
    padding: 0 7px;
    font-style: normal;
    font-size: calc(10.5px * var(--fs));
    font-weight: 600;
    white-space: nowrap;
  }
  &.wait {
    background: var(--amber-wash);
    border: 1px dashed var(--amber);
  }
  &.wait em {
    color: var(--amber);
  }
  &.work {
    background: color-mix(in srgb, var(--blue) 28%, var(--bg-2));
    border: 1px solid var(--blue);
  }
  &.work em {
    color: var(--fg);
  }
  &.lay {
    background: var(--green-wash);
    border: 1px solid var(--green);
  }
  &.lay em {
    color: var(--green);
  }
  &.dem {
    background: var(--red);
    border: 1px solid var(--red);
  }
  &.dem em {
    color: #fff;
  }
  &.dem {
    overflow: visible;
  }
  &.dem em {
    position: absolute;
    right: calc(100% + 4px);
    top: 50%;
    transform: translateY(-50%);
    padding: 1px 6px;
    border-radius: 3px;
    background: var(--red);
    color: #fff;
  }
  & em {
    min-width: 0;
    overflow: hidden;
    text-overflow: ellipsis;
  }
`;
const VesselTimelineSegWork = styled.div`
  grid-area: work;
  min-width: 0;
  min-height: 0;
  overflow: hidden;
  background: var(--bg-1);

  & {
    position: absolute;
    top: 3px;
    bottom: 3px;
    min-width: 4px;
    border-radius: 3px;
    overflow: hidden;
    display: flex;
    align-items: center;
  }
  & em {
    padding: 0 7px;
    font-style: normal;
    font-size: calc(10.5px * var(--fs));
    font-weight: 600;
    white-space: nowrap;
  }
  &.wait {
    background: var(--amber-wash);
    border: 1px dashed var(--amber);
  }
  &.wait em {
    color: var(--amber);
  }
  &.work {
    background: color-mix(in srgb, var(--blue) 28%, var(--bg-2));
    border: 1px solid var(--blue);
  }
  &.work em {
    color: var(--fg);
  }
  &.lay {
    background: var(--green-wash);
    border: 1px solid var(--green);
  }
  &.lay em {
    color: var(--green);
  }
  &.dem {
    background: var(--red);
    border: 1px solid var(--red);
  }
  &.dem em {
    color: #fff;
  }
  &.dem {
    overflow: visible;
  }
  &.dem em {
    position: absolute;
    right: calc(100% + 4px);
    top: 50%;
    transform: translateY(-50%);
    padding: 1px 6px;
    border-radius: 3px;
    background: var(--red);
    color: #fff;
  }
  & em {
    min-width: 0;
    overflow: hidden;
    text-overflow: ellipsis;
  }
`;
const VesselTimelineNone = styled.span`
  position: absolute;
  left: 8px;
  top: 50%;
  transform: translateY(-50%);
  font-size: calc(11px * var(--fs));
  color: var(--green);
  font-weight: 600;
`;
const VesselTimelineAxis = styled.div`
  display: grid;
  grid-template-columns: 62px 1fr;
  align-items: center;

  & .tf-track {
    height: 40px;
    background: none;
  }
  & .tf-track {
    overflow: visible;
  }
`;
const VesselTimelineTick = styled.span`
  position: absolute;
  top: 2px;
  transform: translateX(-50%);
  display: flex;
  flex-direction: column;
  align-items: center;
  line-height: 1.2;
  white-space: nowrap;

  & b {
    font-size: calc(10.5px * var(--fs));
    color: var(--fg);
  }
  & span {
    font-size: calc(10px * var(--fs));
    color: var(--fg-3);
  }
  &.end {
    transform: translateX(-100%);
    align-items: flex-end;
  }
  &.start {
    transform: none;
    align-items: flex-start;
  }
`;
const VesselDrawerCalc = styled.ol`
  margin: 0;
  padding: 0;
  list-style: none;

  & > li {
    padding: 9px 10px;
  }
  & > li + li {
    border-top: 1px solid var(--line);
  }
  & li > p {
    margin: 5px 0 0 20px;
    color: var(--fg-2);
    font-size: calc(11px * var(--fs));
    line-height: 1.6;
  }
  & li.total {
    background: var(--bg-3);
  }
`;
const VesselDrawerStepHead = styled.div`
  display: flex;
  align-items: center;
  gap: 6px;
  font-size: calc(11px * var(--fs));

  & b {
    flex: none;
    font-weight: 500;
  }
  & .chip {
    font-size: calc(9px * var(--fs));
    height: 17px;
    padding: 0 4px;
    color: var(--fg-2);
  }
  & > strong {
    margin-left: auto;
    text-align: right;
    font-size: calc(11px * var(--fs));
    font-weight: 500;
  }
`;
const VesselDrawerStepNo = styled.span`
  width: 14px;
  flex: none;
  color: var(--fg-2);
  font-size: calc(10px * var(--fs));
`;
