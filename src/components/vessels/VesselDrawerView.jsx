import { Drawer, Icon, Button } from "@blueprintjs/core";
import St from "../common/St.jsx";
import { PHASE } from "../../utils/views/VesselDrawer.js";
import { notesOf, historyOf } from "../../stores/workspace.js";
import { fmtDur, fmt, money, fmtFull } from "../../utils/time.js";
import Panel from "../common/Panel.jsx";
import Details from "./Details.jsx";
import VesselNotes from "./VesselNotes.jsx";
import VesselHistory from "./VesselHistory.jsx";
import { withStyles, useCssClassNames } from "../../styles/StyleScope.jsx";
import styles from "./vessels.module.css";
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
  const cx = useCssClassNames([styles]);
  return <Drawer isOpen position="right" size="460px" onClose={closeDrawer} className={cx(`${dark} vessel-drawer`)} portalClassName="vessel-drawer-portal" hasBackdrop={false} autoFocus={!tourActive} enforceFocus={!tourActive} canEscapeKeyClose={!tourActive} canOutsideClickClose={!tourActive}>
      <section className={cx("vessel-drawer-root")} data-tour="drawer" data-mode={view} role="dialog" aria-modal={!tourActive} aria-labelledby="vessel-drawer-title">
        <header className={cx("vessel-drawer-head")}>
          <Icon icon="cargo-ship" size={15} className={cx("muted")} />
          <div>
            <h2 id="vessel-drawer-title">{v.fullName ?? v.name}{view === 'evidence' && <span>계획 일정</span>}</h2>
            <span className={cx("vessel-drawer-ident")}>{live && <St tone={PHASE[me.phase].tone}>{PHASE[me.phase].label}</St>}<span className={cx("muted")}>{v.nameEn ?? v.callSign}</span></span>
          </div>
          <Button icon="cross" variant="minimal" aria-label="닫기" onClick={closeDrawer} />
        </header>
        <nav className={cx("vessel-drawer-tabs")} aria-label="선박 카드 보기">
          {[['card', '요약'], ['contract', '계약'], ['evidence', '계획 일정'], ['notes', `메모 ${notesOf(scenarioId, v.id).length}`], ['history', `변경 이력 ${historyOf(scenarioId, v.id).length}`]].map(([id, label]) => <button key={id} type="button" className={cx(view === id ? 'on' : '')} aria-current={view === id ? 'page' : undefined} onClick={() => setView(id)}>{label}</button>)}
        </nav>

        <div className={cx("vessel-drawer-scroll")} ref={scrollRef}>
          {view === 'card' ? <>
            {/* 11-25 한눈에: 도착 → 대기 → 접안, 작업 → 이안 흐름 위에 지금 어디인지. 제원과 갈 수 있는 부두는 접어 둔다 */}
            <div className={cx("vc-flow")} role="list" aria-label="입항 흐름">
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
              return <div key={step.k} role="listitem" className={cx(`vc-step ${state}`)}>
                    <span className={cx("vc-dot")} />
                    <span className={cx("vc-label")}>{step.label}</span>
                    <b className={cx("num")}>{step.at != null ? fmt(step.at) : step.sub}</b>
                    {step.at != null && <small>{step.sub}</small>}
                  </div>;
            })}
            </div>

            <div className={cx("vc-facts")}>
              <div><span>화물</span><b>{v.product}</b><small>{v.dir}</small><small className={cx("num")}>{v.ton.toLocaleString()} t</small></div>
              <div><span>배정 선석</span><b>{berth?.name ?? p.bid}</b></div>
              {isScheduler && <div className={cx(d.cents > 0 ? 'dem' : 'ok')}><span>예상 체선</span><b className={cx("num")}>{d.cents > 0 ? money(d.cents) : '없음'}</b><small>{d.cents > 0 ? fmtDur(d.excessMin) : '허용 시간 안'}</small></div>}
            </div>

            <details className={cx("vc-more")}>
              <summary>선박 정보</summary>
              <dl className={cx("vc-grid")}>
                <div><dt>영문 선명</dt><dd>{v.nameEn ?? '-'}</dd></div>
                <div><dt>호출부호, 항차</dt><dd className={cx("mono")}>{v.callSign}, {Number(v.voyage)}항차</dd></div>
                <div><dt>선종</dt><dd>{v.cls ?? v.vtype ?? '-'}</dd></div>
                <div><dt>선적</dt><dd>{v.flag ?? '-'}</dd></div>
                <div><dt>DWT</dt><dd className={cx("num")}>{v.dwt?.toLocaleString() ?? '-'} t</dd></div>
                <div><dt>GT</dt><dd className={cx("num")}>{v.grt?.toLocaleString() ?? '-'}</dd></div>
                <div><dt>LOA, 폭</dt><dd className={cx("num")}>{v.loa ?? '-'} m{v.web?.beam ? `, ${v.web.beam} m` : ''}</dd></div>
                <div><dt>흘수</dt><dd className={cx("num")}>{v.draft ?? '-'} m</dd></div>
                {v.web?.built && <div><dt>건조</dt><dd className={cx("num")}>{v.web.built}년</dd></div>}
                {v.web?.imo && <div><dt>IMO</dt><dd className={cx("mono")}>{v.web.imo}</dd></div>}
              </dl>
            </details>

            <details className={cx("vc-more")}>
              <summary>접안 가능한 선석 <span className={cx("num")}>{v.compat.length}</span></summary>
              <div className={cx("vc-berths")}>{v.compat.map(id => <span key={id} className={cx(`vc-berth ${id === p.bid ? 'on' : ''}`)} title={v.rates[id] ? `하역 속도 ${Math.round(v.rates[id]).toLocaleString()} t/h` : ''}>
                  {berthOf(id)?.label ?? id}{id === p.bid && <em>배정</em>}
                </span>)}</div>
            </details>
          </> : view === 'contract' ? <>
            <Panel code="CONTRACT" title="계약 조건">
              <Details rows={[['허용 시간', <span className={cx("num")}>{v.contract.laytimeH} h</span>], ['일 체선료', rateText], ['NOR 제출', v.nor != null ? <span className={cx("num")}>{fmtFull(v.nor)}</span> : <span className={cx("muted")}>자료 없음</span>], ['LayCan', v.laycan ? <><span className={cx("num")}>{fmt(v.laycan.from)} ~ {fmt(v.laycan.to)}</span>{v.laycan.case && <span className={cx("muted")}> ({v.laycan.case})</span>}</> : <span className={cx("muted")}>없음</span>], ['NOR 뒤 개시', raw?.notice_hours != null ? <span className={cx("num")}>{raw.notice_hours} h</span> : <span className={cx("muted")}>자료 없음</span>], ['기상 공제', raw?.weather_deduct_pct != null ? <span className={cx("num")}>{raw.weather_deduct_pct}%</span> : <span className={cx("muted")}>자료 없음</span>], ['CFR', v.contract.cfr ? '예' : '아니오']]} />
            </Panel>
          </> : view === 'evidence' ? <>
            {/* 11-26 주변 패널과 같은 모양(각진 테두리 · 왼쪽 색 줄). 체선이 없으면 한 줄만 */}
            <div className={cx(`vd-verdict ${d.cents > 0 ? 'dem' : 'ok'}`)}>
              <span className={cx("vd-verdict-k")}>{d.cents > 0 ? '예상 체선료' : '예상 체선 없음'}</span>
              {d.cents > 0 && <>
                <b className={cx("num")}>{isScheduler ? money(d.cents) : fmtDur(d.excessMin)}</b>
                <p>호스 분리가 허용 시간 끝보다 <b className={cx("num")}>{fmtDur(d.excessMin)}</b> 늦을 예정입니다.{d.weatherMin > 0 && ` 기상 ${fmtDur(d.weatherMin)}은 공제됩니다.`}</p>
              </>}
            </div>

            {/* 11-25 구간별 일정: 범례 없이 줄 이름과 칸 안의 글로 읽힌다 */}
            <Panel title="구간별 일정" pad>
              <div className={cx("tf")} role="img" aria-label={`도착 ${fmt(eta)}, 접안 ${fmt(p.etb)}, 정박시간 개시 ${fmt(p.ls)}, 호스 분리 ${fmt(p.hose)}, 체선 ${fmtDur(d.excessMin)}`}>
                <div className={cx("tf-guides")} aria-hidden="true" style={{
                bottom: ticks.h
              }}>{[eta, p.etb, p.hose, p.etu].map((at, i) => <span key={i} className={cx("tf-guide")} style={{
                  left: X(at)
                }} />)}</div>
                <div className={cx("tf-lane")}>
                  <span className={cx("tf-name")}>배 위치</span>
                  <div className={cx("tf-track")}>
                    {eta < p.etb && <div className={cx("tf-seg wait")} style={{
                    left: X(eta),
                    width: W(eta, p.etb)
                  }}><em>정박지 대기 {fmtDur(p.etb - eta)}</em></div>}
                    <div className={cx("tf-seg work")} style={{
                    left: X(p.etb),
                    width: W(p.etb, p.etu)
                  }}><em>부두 작업 {fmtDur(p.etu - p.etb)}</em></div>
                  </div>
                </div>
                <div className={cx("tf-lane")}>
                  <span className={cx("tf-name")}>허용 시간</span>
                  <div className={cx("tf-track")}>
                    <div className={cx("tf-seg lay")} style={{
                    left: X(p.ls),
                    width: W(p.ls, p.le)
                  }}><em>{v.contract.laytimeH}시간, {fmt(p.ls).split(' ')[1]} 시작</em></div>
                  </div>
                </div>
                <div className={cx("tf-lane")}>
                  <span className={cx("tf-name")}>체선</span>
                  <div className={cx("tf-track")}>
                    {d.excessMin > 0 ? <div className={cx("tf-seg dem")} style={{
                    left: X(p.le),
                    width: W(p.le, p.hose)
                  }}><em>{fmtDur(d.excessMin)} 초과</em></div> : <span className={cx("tf-none")}>없음</span>}
                  </div>
                </div>
                <div className={cx("tf-axis")}>
                  <span className={cx("tf-name")} />
                  <div className={cx("tf-track")} style={{
                  height: ticks.h
                }}>
                    {ticks.ms.map(m => <span key={m.k} className={cx(`tf-tick ${m.x > 88 ? 'end' : m.x < 12 ? 'start' : ''}`)} style={{
                    left: `${m.x.toFixed(2)}%`,
                    top: 2 + m.row * TICK_ROW_PX
                  }}><b>{m.k}</b><span className={cx("num")}>{fmt(m.at)}</span></span>)}
                  </div>
                </div>
              </div>
            </Panel>

            <Panel title="단계별 예정 시각">
              <ol className={cx("vessel-drawer-calc")}>
                {steps.map((s, i) => <li key={s.k}>
                  <div className={cx("vessel-drawer-step-head")}><span className={cx("vessel-drawer-step-no num")}>{i + 1}</span><b>{s.k}</b><strong className={cx("num")}>{s.at == null ? '-' : fmt(s.at)}</strong></div>
                  <p>{s.f}</p>
                </li>)}
              </ol>
              <Details rows={[['체선 시간', <><b className={cx(d.excessMin > 0 ? 'c-red' : '')}>{fmtDur(d.excessMin)}</b></>], ['기상체선 시간', <>{d.weatherMin > 0 ? fmtDur(d.weatherMin) : '없음'}</>], ['일 체선료', rateText], ['체선료', <><b className={cx(`num ${d.cents > 0 ? 'c-red' : 'c-green'}`)}>{amt(d.cents)}</b></>]]} />
            </Panel>

            {bestP && <Panel title="최저안과 비교">
                <Details rows={[[sim.label, <>{bname(p.bid)}, 접안 <span className={cx("num")}>{fmt(p.etb)}</span>, 체선료 {amt(d.cents)}</>], bestP && [`최저안 ${best.label}`, <>{bname(bestP.bid)}, 접안 <span className={cx("num")}>{fmt(bestP.etb)}</span>, 체선료 {amt(bestP.dem.cents)}</>]]} />
              </Panel>}
          </> : view === 'notes' ? <VesselNotes scenarioId={scenarioId} vessel={v} canWrite={isScheduler} /> : <VesselHistory scenarioId={scenarioId} vessel={v} />}
        </div>
      </section>
    </Drawer>;
}
export default withStyles(VesselDrawerView, [styles]);
