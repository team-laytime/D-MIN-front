import styled from "@emotion/styled";
import { Button, Icon } from "@blueprintjs/core";
import { fmt, fmtDur } from "../../utils/time.js";
import { tabLabel, H72, GROUPS } from "../../utils/views/SchedulePanel.js";
import Group from "./Group.jsx";
import Bar from "./Bar.jsx";
function SchedulePanelView({
  bById,
  berthSel,
  berthStatus,
  current,
  fixed,
  g0,
  go,
  groupOf,
  inWindow,
  onClose,
  onOpenVessel,
  onPickBerth,
  onPickPier,
  open,
  phaseOf,
  pier,
  pierBusy,
  pierKey,
  piers,
  plan,
  rows,
  setTab,
  t,
  tab,
  team,
  vById
}) {
  return <Schedule className={`sp ${open ? 'open' : ''}`} aria-hidden={!open} inert={!open}>
      <ScheduleInner className={"sp-inner"}>
        <ScheduleHead className={"sp-head"}>
          <Button variant="minimal" size="small" icon="drawer-right-filled" aria-label="패널 닫기" title="패널 닫기 ( ] )" onClick={onClose} />
          <h2>스케줄 현황</h2>
          <ScheduleBadge className={`sp-badge ${fixed ? 'ok' : ''}`}>{fixed ? `${current.status}, ${current.label}` : `확정 전, ${plan.label} 예상`}</ScheduleBadge>
          <ScheduleTime className={"sp-time num"}>{fmt(t)}</ScheduleTime>
        </ScheduleHead>
        <ScheduleTabs className={"sp-tabs"} aria-label="부두 거르기">
          <button type="button" className={tab === 'all' ? 'on' : ''} onClick={() => setTab('all')}>전체</button>
          {piers.map(p => <button type="button" key={p.id} className={tab === p.id ? 'on' : ''} onClick={() => onPickPier(p.id)} title={`${p.name}, 선석 ${p.berths.length}개`}>
              <HomeDot className={`home-dot st-${pierKey(p)}`} />{tabLabel(p.id)}
            </button>)}
        </ScheduleTabs>

        <ScheduleBody className={"sp-body"}>
          {pier && <ScheduleBerths className={"sp-berths"}>
              <ScheduleBerthsHead className={"sp-berths-head"}><b>{pier.name}</b><span className={"small muted"}>선석 {pier.berths.length}개, 작업 중 <b className={"num"}>{pierBusy(pier)}</b></span></ScheduleBerthsHead>
              {team && <ScheduleMeta className={"sp-meta"}>
                <span><Icon icon="people" size={11} />{team.team} (가상)</span>
                <span><Icon icon="person" size={11} />{team.lead}</span>
                <span><Icon icon="phone" size={11} /><span className={"num"}>{team.tel}</span> (가상)</span>
              </ScheduleMeta>}
              {pier.berths.map(b => {
            const st = berthStatus(b);
            const occ = st.occupant;
            return <ScheduleBrow type="button" key={b.id} className={`sp-brow ${berthSel === b.id ? 'sel' : ''}`} onClick={() => onPickBerth(berthSel === b.id ? null : b.id)} aria-pressed={berthSel === b.id}>
                    <ScheduleBrowCode className={"sp-brow-code"}>{b.code}</ScheduleBrowCode>
                    <span>{occ ? <>{occ.v?.name ?? occ.p.vid} <b className={"num"}>{Math.round(occ.progress * 100)}%</b></> : <span className={"muted"}>{st.text}</span>}</span>
                    <HomeMapBerth className={`home-map-berth st-${st.key}`}>{st.key === 'busy' ? '작업 중' : st.text}</HomeMapBerth>
                    <ScheduleBrowSub className={"sp-brow-sub"}>
                      {occ ? `${fmtDur(occ.p.etu - t)} 남음, 이안 ${fmt(occ.p.etu)}` : st.next ? `다음 ${vById[st.next.vid]?.name ?? st.next.vid} ${fmt(st.next.etb)}` : '이후 접안 예정 없음'}
                      {occ && st.next ? `, 다음 ${fmt(st.next.etb)}` : ''}
                    </ScheduleBrowSub>
                    {occ && <HomeBdetailBar className={"home-bdetail-bar"}><i style={{
                  width: `${Math.round(occ.progress * 100)}%`
                }} /></HomeBdetailBar>}
                    <ScheduleBrowSub className={"sp-brow-sub tiny"}>DWT {b.maxDwt?.toLocaleString() ?? '-'} 이하, 흘수 {b.maxDraft ?? '-'}m, LOA {b.maxLoa ?? '-'}m{b.products?.length ? `, ${b.products.slice(0, 4).join(', ')}${b.products.length > 4 ? ' 외' : ''}` : ''}{b.approxPos ? ', 지도 위치는 근사값' : ''}</ScheduleBrowSub>
                  </ScheduleBrow>;
          })}
            </ScheduleBerths>}

          {!fixed && <ScheduleEmpty className={"sp-empty"}>
              <Icon icon="calendar" size={20} />
              <p className={"strong"}>확정된 스케줄이 없습니다</p>
              <p className={"small muted"}>아래는 {plan.label}(체선료 최저) 기준 예상입니다. 「후보 비교·확정」에서 확정하면 {pier ? `${pier.name}의 ` : ''}확정 스케줄과 예정 경로로 바뀝니다.</p>
              <Button size="small" intent="primary" icon="comparison" onClick={() => go('compare')}>후보 비교·확정으로</Button>
            </ScheduleEmpty>}

          <Group label={pier ? `선석별 72시간 (${fmt(g0)}부터)` : `부두별 72시간 (${fmt(g0)}부터, 줄 하나 = 선석 하나)`} count={pier ? pier.berths.length : piers.length}>
            <HomeSchedGantt className={"home-sched-gantt"}>
              {pier ? pier.berths.map(b => <HomeSchedRow key={b.id} className={`home-sched-row ${berthSel === b.id ? 'sel' : ''}`}><HomeSchedName className={"home-sched-name"}>{b.code}</HomeSchedName><HomeSchedTrack className={"home-sched-track"}>
                  {plan.placements.filter(p => p.bid === b.id && inWindow(p)).map(p => <Bar key={p.vid} p={p} v={vById[p.vid]} g0={g0} t={t} />)}
                  <HomeSchedNow className={"home-sched-now"} style={{
                  left: `${(t - g0) / H72 * 100}%`
                }} />
                </HomeSchedTrack></HomeSchedRow>) : piers.map(pr => <HomeSchedRow key={pr.id} className={"home-sched-row pier"} role="button" tabIndex={0} onClick={() => onPickPier(pr.id)} onKeyDown={e => {
              if (e.key === 'Enter') onPickPier(pr.id);
            }} title={`${pr.name} 보기`}><HomeSchedName className={"home-sched-name"}>{tabLabel(pr.id)}</HomeSchedName><HomeSchedTrack className={"home-sched-track"}>
                  {pr.berths.map(b => <HomeSchedLane key={b.id} className={"home-sched-lane"}>
                    {plan.placements.filter(p => p.bid === b.id && inWindow(p)).map(p => <Bar key={p.vid} p={p} v={vById[p.vid]} g0={g0} t={t} label={false} />)}
                  </HomeSchedLane>)}
                  <HomeSchedNow className={"home-sched-now"} style={{
                  left: `${(t - g0) / H72 * 100}%`
                }} />
                </HomeSchedTrack></HomeSchedRow>)}
              <HomeSchedAxis className={"home-sched-axis"}>{[0, 24, 48, 72].map(h => <span key={h} className={"num"}>{fmt(g0 + h * 60)}</span>)}</HomeSchedAxis>
            </HomeSchedGantt>
          </Group>

          {GROUPS.map(g => {
          const list = rows.filter(p => groupOf(p) === g.key);
          if (!list.length) return null;
          return <Group key={`${tab}-${g.key}`} label={g.label} count={list.length} open={g.key === 'on' || g.key === 'next' || g.key === 'later' && !!pier}>
                {list.map(p => {
              const v = vById[p.vid];
              const ph = phaseOf(p);
              return <ScheduleItem type="button" key={p.vid} className={`sp-item ${g.key}`} onClick={() => onOpenVessel(p.vid)}>
                      <ScheduleCheck className={`sp-check ${g.key}`} aria-hidden="true" />
                      <ScheduleItemName className={"sp-item-name"}>{v?.name ?? p.vid}<span className={"muted"}>, {v?.product} {v?.dir}</span></ScheduleItemName>
                      <ScheduleMetaSpan className={"sp-meta"}>
                        <span><Icon icon="time" size={11} />접안 <span className={"num"}>{fmt(p.etb)}</span></span>
                        <ScheduleCode className={"sp-code"}>{bById[p.bid]?.code ?? p.bid}</ScheduleCode>
                        <ScheduleChip className={"sp-chip"}><Icon icon="flag" size={10} />이안 <span className={"num"}>{fmt(p.etu)}</span></ScheduleChip>
                        {ph === 'waiting' && <span className={"c-amber"}>정박지 대기 {fmtDur(t - (p.eta ?? v.eta))}</span>}
                        {g.key === 'next' && <span className={"c-accent"}>{fmtDur(p.etb - t)} 뒤</span>}
                        {p.night && <span className={"muted"}>야간 접안</span>}
                      </ScheduleMetaSpan>
                    </ScheduleItem>;
            })}
              </Group>;
        })}
          {!pier && <ScheduleNote className={"sp-note tiny muted"}>[제안] 우측 전체 스케줄은 팀 토의 중인 안입니다. 하역팀 연락처는 가상 값입니다.</ScheduleNote>}
        </ScheduleBody>
      </ScheduleInner>
    </Schedule>;
}
export default SchedulePanelView;
const Schedule = styled.aside`
  flex: none;
  width: 0;
  margin-left: 0;
  overflow: hidden;
  transition:
    width 0.28s cubic-bezier(0.2, 0.8, 0.2, 1),
    margin-left 0.28s cubic-bezier(0.2, 0.8, 0.2, 1);

  @media (prefers-reduced-motion: reduce) {
    & {
      transition: none;
    }
  }
`;
const ScheduleInner = styled.div`
  width: 440px;
  height: 100%;
  display: flex;
  flex-direction: column;
  border: 1px solid var(--line-2);
  background: var(--bg-1);
  transform: translateX(24px);
  opacity: 0;
  transition:
    transform 0.28s cubic-bezier(0.2, 0.8, 0.2, 1),
    opacity 0.2s ease;

  @media (prefers-reduced-motion: reduce) {
    & {
      transition: none;
    }
  }
`;
const ScheduleHead = styled.header`
  display: flex;
  align-items: center;
  gap: 6px;
  height: 36px;
  padding: 0 8px 0 4px;
  border-bottom: 1px solid var(--line);

  & h2 {
    margin: 0;
    font-size: calc(13px * var(--fs));
    font-weight: 700;
  }
`;
const ScheduleBadge = styled.span`
  padding: 1px 6px;
  font-size: calc(10.5px * var(--fs));
  border: 1px solid var(--line-3);
  color: var(--fg-2);

  &.ok {
    border-color: var(--green);
    color: var(--green);
  }
`;
const ScheduleTime = styled.span`
  margin-left: auto;
  font-size: calc(11px * var(--fs));
  color: var(--fg-3);
`;
const ScheduleTabs = styled.nav`
  display: flex;
  gap: 2px;
  padding: 0 10px;
  border-bottom: 1px solid var(--line);

  & button {
    display: inline-flex;
    align-items: center;
    height: 30px;
    padding: 0 10px;
    border: 0;
    background: none;
    color: var(--fg-2);
    font-size: calc(12px * var(--fs));
    cursor: pointer;
    box-shadow: inset 0 -2px 0 transparent;
  }
  & button.on {
    color: var(--fg);
    font-weight: 700;
    box-shadow: inset 0 -2px 0 var(--fg);
  }
  & {
    flex-wrap: wrap;
    padding: 0 6px;
  }
  & button {
    padding: 0 7px;
    font-size: calc(11.5px * var(--fs));
  }
`;
const HomeDot = styled.i`
  display: inline-block;
  width: 8px;
  height: 8px;
  margin-right: 6px;
  border: 1px solid var(--line-3);
  background: var(--bg-2);

  &.st-busy {
    background: var(--green);
    border-color: var(--green);
  }
  &.st-maint {
    background: var(--violet);
    border-color: var(--violet);
  }
  &.st-blocked {
    background: var(--red);
    border-color: var(--red);
  }
`;
const ScheduleBody = styled.div`
  flex: 1;
  min-height: 0;
  overflow: auto;
  padding: 6px 0 10px;
`;
const ScheduleBerths = styled.div`
  margin: 6px 12px 8px;
  border: 1px solid var(--line-2);

  & .sp-meta {
    padding: 6px 10px;
    border-bottom: 1px solid var(--line);
  }
`;
const ScheduleBerthsHead = styled.div`
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 8px;
  padding: 7px 10px;
  border-bottom: 1px solid var(--line);
  font-size: calc(13px * var(--fs));
`;
const ScheduleMeta = styled.div`
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  gap: 4px 10px;
  font-size: calc(11px * var(--fs));
  color: var(--fg-2);

  & > span {
    display: inline-flex;
    align-items: center;
    gap: 4px;
  }
  & .bp6-icon {
    color: var(--fg-3);
  }
`;
const ScheduleBrow = styled.button`
  display: grid;
  grid-template-columns: 46px 1fr auto;
  align-items: center;
  gap: 2px 8px;
  width: 100%;
  padding: 6px 10px;
  border: 0;
  border-bottom: 1px solid var(--line);
  background: none;
  color: var(--fg);
  text-align: left;
  font: calc(11.5px * var(--fs)) var(--sans);
  cursor: pointer;

  &:last-child {
    border-bottom: 0;
  }
  &:hover {
    background: var(--bg-3);
  }
  &.sel {
    background: var(--accent-wash);
    box-shadow: inset 3px 0 0 var(--accent);
  }
  & .home-map-berth {
    position: static;
    transform: none;
    font-size: calc(10px * var(--fs));
  }
  & .home-bdetail-bar {
    display: block;
    grid-column: 2 / -1;
  }
`;
const ScheduleBrowCode = styled.span`
  font-weight: 700;
`;
const HomeMapBerth = styled.span`
  position: absolute;
  transform: translate(-50%, -50%);
  padding: 1px 4px;
  border: 1px solid var(--line-3);
  background: var(--bg-2);
  color: var(--fg-2);
  font: 500 calc(10px * var(--fs)) var(--sans);
  white-space: nowrap;

  &.busy {
    color: var(--accent);
    border-color: var(--accent);
  }
  &.context {
    font-size: calc(9px * var(--fs));
    color: var(--fg-3);
    border-color: var(--line-2);
  }
  &.st-busy {
    color: #fff;
    background: var(--green);
    border-color: var(--green);
  }
  &.st-idle {
    color: var(--fg-2);
    background: var(--bg-2);
    border-color: var(--line-3);
  }
  &.st-maint {
    color: #fff;
    background: var(--violet);
    border-color: var(--violet);
  }
  &.st-blocked {
    color: #fff;
    background: var(--red);
    border-color: var(--red);
  }
  &.sel {
    outline: 2px solid var(--accent);
    outline-offset: 2px;
  }
`;
const ScheduleBrowSub = styled.span`
  grid-column: 2 / -1;
  color: var(--fg-2);
  font-size: calc(10.5px * var(--fs));
`;
const HomeBdetailBar = styled.span`
  height: 5px;
  background: var(--bg-3);

  & i {
    display: block;
    height: 100%;
    background: var(--green);
  }
`;
const ScheduleEmpty = styled.div`
  margin: 18px 16px;
  padding: 18px;
  border: 1px dashed var(--line-3);
  display: grid;
  justify-items: start;
  gap: 8px;
  color: var(--fg-2);

  & p {
    margin: 0;
  }
`;
const HomeSchedGantt = styled.div`
  padding: 10px 10px 4px;
  display: grid;
  gap: 6px;
`;
const HomeSchedRow = styled.div`
  display: grid;
  grid-template-columns: 36px 1fr;
  align-items: center;

  &.pier .home-sched-track {
    height: auto;
    min-height: 24px;
    display: grid;
    gap: 1px;
    padding: 2px 0;
  }
  & {
    grid-template-columns: 44px 1fr;
  }
  &.sel .home-sched-name {
    color: var(--accent);
  }
`;
const HomeSchedName = styled.span`
  font-size: calc(11px * var(--fs));
  font-weight: 600;
`;
const HomeSchedTrack = styled.div`
  position: relative;
  height: 24px;
  background: var(--bg-2);
  border: 1px solid var(--line);
`;
const HomeSchedNow = styled.i`
  position: absolute;
  top: -4px;
  bottom: -4px;
  border-left: 2px solid var(--red);
`;
const HomeSchedLane = styled.div`
  position: relative;
  height: 5px;

  & .home-sched-bar {
    top: 0;
    bottom: 0;
    padding: 0;
    font-size: 0;
  }
`;
const HomeSchedAxis = styled.div`
  display: flex;
  justify-content: space-between;
  margin-left: 36px;
  font-size: calc(10px * var(--fs));
  color: var(--fg-3);

  & {
    margin-left: 44px;
  }
`;
const ScheduleItem = styled.button`
  display: grid;
  grid-template-columns: 18px 1fr;
  gap: 2px 8px;
  padding: 7px 8px;
  border: 0;
  background: none;
  color: var(--fg);
  text-align: left;
  cursor: pointer;

  &:hover {
    background: var(--bg-3);
  }
  &.on {
    background: var(--accent-wash);
  }
  &.done .sp-item-name {
    color: var(--fg-3);
    text-decoration: line-through;
  }
`;
const ScheduleCheck = styled.i`
  grid-row: 1 / span 2;
  margin-top: 2px;
  width: 14px;
  height: 14px;
  border: 1.5px solid var(--line-3);

  &.on {
    border-color: var(--green);
    background: var(--green-wash);
  }
  &.next {
    border-color: var(--accent);
  }
  &.done {
    border-color: var(--fg-3);
    background: var(--fg-3);
  }
`;
const ScheduleItemName = styled.span`
  font-size: calc(12.5px * var(--fs));
  font-weight: 600;
`;
const ScheduleMetaSpan = styled.span`
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  gap: 4px 10px;
  font-size: calc(11px * var(--fs));
  color: var(--fg-2);

  & > span {
    display: inline-flex;
    align-items: center;
    gap: 4px;
  }
  & .bp6-icon {
    color: var(--fg-3);
  }
`;
const ScheduleCode = styled.span`
  padding: 0 4px;
  border: 1px solid var(--line-2);
  font-size: calc(10.5px * var(--fs));
`;
const ScheduleChip = styled.span`
  padding: 0 5px;
  border: 1px solid var(--line-2);
`;
const ScheduleNote = styled.p`
  padding: 4px 14px;
  margin: 0;
`;
