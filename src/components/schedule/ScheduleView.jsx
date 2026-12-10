import Chip from "../common/Chip.jsx";
import DataTable from "../common/DataTable.jsx";
import SchedulePage from "../comparison/primitives/SchedulePage.jsx";
import styled from "@emotion/styled";
import Screen from "../common/Screen.jsx";
import St from "../common/St.jsx";
import Stats from "../common/Stats.jsx";
import { fmt, fmtDur, NOW } from "../../utils/time.js";
import { SegmentedControl } from "@blueprintjs/core";
import { pierShort, phase, teamOfPier, PHASE } from "../../utils/views/Schedule.js";
import { pierName, pierOf } from "../../utils/dataset.js";
import Panel from "../common/Panel.jsx";
import { isNight } from "../../utils/plan.js";
import { useEffect, useState } from "react";
import { Button } from "@blueprintjs/core";
import SofDialog from "./SofDialog.jsx";
import { getPastSofCalls, getSof } from "../../api/sof.js";
import { callOf, pastCallPlacement } from "../../utils/sof.js";
function ScheduleView({
  MY_PIER,
  X,
  day,
  days,
  inDay,
  mine,
  myNext,
  myNow,
  myTeam,
  pierSel,
  piers,
  plan,
  role,
  rows,
  setDay,
  setPierSel,
  setView,
  shownPiers,
  t0,
  view
}) {
  const [sofFor, setSofFor] = useState(null);
  // 우리 SOF는 부두 하역팀이 담당 부두 배만 남긴다(서버도 막음).
  const canSof = p => role?.id === 'user' && mine(p);
  // 이미 남긴 줄 수(배마다 한 번 읽고, 기록 창에서 저장하면 바로 고침)
  const [sofCounts, setSofCounts] = useState({});
  const sofVids = rows.filter(canSof).map(p => p.vid).join(',');
  useEffect(() => {
    for (const vid of sofVids ? sofVids.split(',') : []) {
      const call = callOf(vid);
      if (call) getSof(call).then(s => setSofCounts(c => ({ ...c, [vid]: s.entries.length })), () => {});
    }
  }, [sofVids]);
  // 지난 입항 건: 서버가 없거나 실패하면 빈 목록(목록 자체를 숨긴다)
  const [pastCalls, setPastCalls] = useState([]);
  const [pastOpen, setPastOpen] = useState(false);
  useEffect(() => {
    if (role?.id === 'user') getPastSofCalls().then(r => setPastCalls(Array.isArray(r) ? r : []), () => {});
  }, [role?.id]);
  return <Screen tab="ops" title="확정 접안 일정" actions={<St tone="live">확정 v{plan.no} 적용 중, {plan.at}</St>} bodyClass="schedule-page" bodyAs={SchedulePage}>
      <Stats items={[{
      label: '내 부두 다음 접안',
      value: myNext ? <ScheduleProse className={"schedule-prose"}>{myNext.name}</ScheduleProse> : '-',
      sub: myNext ? `${myNext.berth}, ${fmt(myNext.etb)}` : '예정 없음',
      tone: 'accent'
    }, {
      label: '접안까지',
      value: myNext ? <span className={"num"}>{fmtDur(myNext.etb - NOW)}</span> : '-',
      sub: `현재 ${fmt(NOW)} 기준`,
      tone: myNext && myNext.etb - NOW < 6 * 60 ? 'amber' : undefined
    }, {
      label: '내 부두 현재',
      value: <ScheduleProse className={"schedule-prose"}>{myNow ? myNow.name : '비어 있음'}</ScheduleProse>,
      sub: myNow ? `이안 ${fmt(myNow.etu)}` : ''
    }, {
      label: '내 담당',
      value: <ScheduleProse className={"schedule-prose"}>{role.team}</ScheduleProse>,
      sub: `${myTeam.lead}, ${myTeam.tel}`
    }]} />

      <SchBar className={"sch-bar"} style={{
      flexWrap: 'wrap',
      rowGap: 8
    }}>
        <SegmentedControl size="small" value={view} onValueChange={setView} options={[{
        value: 'list',
        label: '목록'
      }, {
        value: 'berth',
        label: '부두별'
      }, {
        value: 'chart',
        label: '차트'
      }]} />
        <SchDays className={"sch-days"} aria-label="부두">
          {[['all', '전체 부두'], ['mine', '내 부두'], ...piers.filter(pr => pr.id !== MY_PIER).map(pr => [pr.id, pierShort(pr.id)])].map(([id, label]) => <button type="button" key={id} className={pierSel === id ? 'on' : ''} onClick={() => setPierSel(id)}>{label}</button>)}
        </SchDays>
        <SchDays className={"sch-days"} aria-label="날짜">
          {[['all', '전체'], ...days.map(([d]) => [d, d])].map(([id, label]) => <button type="button" key={id} className={day === id ? 'on' : ''} onClick={() => setDay(id)}>{label}</button>)}
        </SchDays>
        <SchLegend className={"small muted sch-legend"}><SchMineKey className={"sch-mine-key"} />내 부두({pierName(MY_PIER)})</SchLegend>
      </SchBar>

      {view === 'list' && <Panel code="BERTH-ORDER" title="접안 순서">
          <ScheduleTable className={"dt schedule-table"}>
            <thead><tr><th>상태</th><th className={"c"}>순서</th><th>선박</th><th>화물</th><th>선석</th><th>담당 팀, 책임자</th><th>도착</th><th>접안</th><th>이안</th><th>주의</th><th>SOF</th></tr></thead>
            <tbody>{rows.map(p => {
            const ph = phase(p);
            const team = teamOfPier(pierOf(p.bid));
            return <tr key={p.vid} className={`${mine(p) ? 'sch-mine' : ''} sch-${ph}`}>
                  <td><St tone={PHASE[ph][0]}>{PHASE[ph][1]}</St></td>
                  <td className={"c num faint"}>{String(plan.placements.indexOf(p) + 1).padStart(2, '0')}</td>
                  <td className={"strong"}>{p.name}</td>
                  <ScheduleCargo className={"schedule-cargo"}>{p.product} {p.dir}, <span className={"num"}>{p.ton?.toLocaleString() ?? '-'}t</span></ScheduleCargo>
                  <td>{p.berth ?? p.bid}</td>
                  <td className={"small"}>{team?.team ?? '-'}<br /><span className={"muted"}>{team ? `${team.lead}, ${team.tel}` : ''}</span></td>
                  <td className={"num"}>{fmt(p.eta)}</td>
                  <td className={"num"}><span className={"c-accent strong"}>{fmt(p.etb)}</span></td>
                  <td className={"num"}>{fmt(p.etu)}</td>
                  <td>{isNight(p.etb) ? <ScheduleFlag className={"chip amber schedule-flag"}>야간 접안</ScheduleFlag> : <span className={"faint"}>-</span>}</td>
                  <td>{canSof(p) ? <span className={"schedule-sof"}><Button small text="SOF 기록" onClick={() => setSofFor(p)} /><span className={"tiny muted"}>{sofCounts[p.vid] ? `${sofCounts[p.vid]}건` : sofCounts[p.vid] === 0 ? '아직 없음' : ''}</span></span> : <span className={"faint"}>-</span>}</td>
                </tr>;
          })}</tbody>
          </ScheduleTable>
          {!rows.length && <p className={"small muted"} style={{
        padding: '12px 14px',
        margin: 0
      }}>고른 조건에 맞는 접안 일정이 없습니다.</p>}
        </Panel>}

      {view === 'berth' && <SchBerths className={"sch-berths"}>
          {shownPiers.map(pr => {
        const team = teamOfPier(pr.id);
        return <SchMinePanel key={pr.id} code={pr.id === MY_PIER ? 'MY-BERTH' : 'BERTH'} title={pr.name} desc={team ? `${team.team}, ${team.lead}` : ''} className={pr.id === MY_PIER ? 'sch-mine-panel' : ''} pad>
                {pr.berths.map(([bid, name]) => {
            const list = plan.placements.filter(p => p.bid === bid && inDay(p));
            return <div key={bid}>
                      <div className={"small strong"} style={{
                margin: '4px 0 6px'
              }}>{name} <span className={"muted num"}>{list.length}척</span></div>
                      {list.length ? list.map(p => <SchCard key={p.vid} className={`sch-card sch-${phase(p)}`}>
                          <div><St tone={PHASE[phase(p)][0]}>{PHASE[phase(p)][1]}</St> <b>{p.name}</b></div>
                          <div className={"num small"}>{fmt(p.etb)} → {fmt(p.etu)}</div>
                          <div className={"small muted"}>{p.product} {p.dir}, {p.ton?.toLocaleString() ?? '-'}t{phase(p) === 'next' ? `, ${fmtDur(p.etb - NOW)} 뒤 접안` : ''}</div>
                        </SchCard>) : <p className={"small muted"} style={{
                margin: '0 0 8px'
              }}>이 날짜에 접안 없음</p>}
                    </div>;
          })}
              </SchMinePanel>;
      })}
        </SchBerths>}

      {view === 'chart' && <Panel code="BERTH-GANTT" title="선석별 접안 차트" desc="막대 = 접안부터 이안까지, 세로선 = 현재, 부두 순서(내 부두 먼저)" pad>
          <SchGantt className={"sch-gantt"}>
            <SchGanttAxis className={"sch-gantt-axis"}>{days.map(([d, at]) => <span key={d} style={{
            left: X(Math.max(at, t0))
          }}>{d}</span>)}</SchGanttAxis>
            {shownPiers.flatMap(pr => pr.berths.map(([bid, name]) => <SchGanttRow key={bid} className={`sch-gantt-row ${pr.id === MY_PIER ? 'mine' : ''}`}>
                <SchGanttName className={"sch-gantt-name"} title={name}>{name.replace(/^SK /, '')}</SchGanttName>
                <SchGanttTrack className={"sch-gantt-track"}>
                  {plan.placements.filter(p => p.bid === bid).map(p => <SchBarItem key={p.vid} className={`sch-bar-item sch-${phase(p)}`} style={{
              left: X(p.etb),
              width: `calc(${X(p.etu)} - ${X(p.etb)})`
            }} title={`${p.name} ${fmt(p.etb)}~${fmt(p.etu)}`}>{p.name}</SchBarItem>)}
                  <SchNow className={"sch-now"} style={{
              left: X(NOW)
            }} />
                </SchGanttTrack>
              </SchGanttRow>))}
          </SchGantt>
        </Panel>}
      {pastCalls.length > 0 && <Panel code="SOF-PAST" title={`지난 입항 건 ${pastCalls.length}건`} desc="확정 일정에서 빠진 배의 SOF" pad>
          <Button small minimal icon={pastOpen ? 'chevron-down' : 'chevron-right'} text={pastOpen ? '접기' : '펼치기'} onClick={() => setPastOpen(o => !o)} />
          {pastOpen && <ul className={"small"} style={{ listStyle: 'none', margin: '8px 0 0', padding: 0 }}>
              {pastCalls.map(c => <li key={`${c.callSign}-${c.entryYear}-${c.entryCount}`} style={{ display: 'flex', gap: 8, alignItems: 'center', padding: '2px 0' }}>
                  <b>{c.vesselName}</b><span className={"muted"}>{c.berth}</span><span className={"muted num"}>{c.etd?.slice(0, 10)} 출항</span>
                  <Button small text="SOF 보기" onClick={() => setSofFor(pastCallPlacement(c))} />
                </li>)}
            </ul>}
        </Panel>}
      {sofFor && <SofDialog placement={sofFor} onClose={() => setSofFor(null)} onLoad={s => setSofCounts(c => ({ ...c, [sofFor.vid]: s.entries.length }))} />}
    </Screen>;
}
export default ScheduleView;
const ScheduleProse = styled.span`
  font-family: var(--sans);
  font-size: calc(16px * var(--fs));
`;
const SchBar = styled.div`
  display: flex;
  align-items: center;
  gap: 14px;
`;
const SchDays = styled.nav`
  display: flex;
  border: 1px solid var(--line-2);

  & button {
    height: 26px;
    padding: 0 12px;
    border: 0;
    border-right: 1px solid var(--line-2);
    background: var(--bg-1);
    color: var(--fg-2);
    font-size: calc(12px * var(--fs));
    cursor: pointer;
  }
  & button:last-child {
    border-right: 0;
  }
  & button.on {
    background: var(--accent-wash);
    color: var(--fg);
    font-weight: 600;
    box-shadow: inset 0 -2px 0 var(--accent);
  }
`;
const SchLegend = styled.span`
  margin-left: auto;
  display: inline-flex;
  align-items: center;
  gap: 6px;
`;
const SchMineKey = styled.i`
  width: 14px;
  height: 12px;
  background: var(--accent-wash);
  box-shadow: inset 3px 0 0 var(--accent);
`;
const ScheduleTable = styled(DataTable)`
  & td {
    height: 49px;
    white-space: nowrap;
  }
  & .schedule-sof { display: inline-flex; gap: 6px; align-items: center; }
  @media (max-width: 1340px) {
    & th {
      padding-left: 8px;
      padding-right: 8px;
    }
  }
  @media (max-width: 1340px) {
    & td {
      padding-left: 8px;
      padding-right: 8px;
    }
  }
  & tr.sch-mine td {
    background: var(--accent-wash);
  }
  & tr.sch-mine td:first-child {
    box-shadow: inset 3px 0 0 var(--accent);
  }
  & tr.sch-done td {
    color: var(--fg-3);
  }
  & td {
    height: 46px;
  }
`;
const ScheduleCargo = styled.td`
  font-size: calc(12px * var(--fs));
`;
const ScheduleFlag = styled(Chip)`
  &.chip {
    font-family: var(--sans);
    font-size: calc(10.5px * var(--fs));
  }
`;
const SchBerths = styled.div`
  display: grid;
  grid-template-columns: repeat(3, minmax(0, 1fr));
  gap: 10px;
  align-items: start;
`;
const SchMinePanel = styled(Panel)`
  &:where(.sch-mine-panel) {
    box-shadow: inset 0 3px 0 var(--accent);
  }
`;
const SchCard = styled.div`
  display: grid;
  gap: 3px;
  padding: 8px 10px;
  margin-bottom: 6px;
  border: 1px solid var(--line-2);
  background: var(--bg-1);

  &.sch-done {
    opacity: 0.55;
  }
`;
const SchGantt = styled.div`
  position: relative;
  display: grid;
  gap: 8px;
  padding-top: 18px;
`;
const SchGanttAxis = styled.div`
  position: absolute;
  left: 100px;
  right: 0;
  top: 0;
  height: 16px;
  font-size: calc(11px * var(--fs));
  color: var(--fg-3);

  & span {
    position: absolute;
  }
`;
const SchGanttRow = styled.div`
  display: grid;
  grid-template-columns: 100px 1fr;
  align-items: center;

  &.mine .sch-gantt-name {
    color: var(--accent);
    font-weight: 700;
  }
`;
const SchGanttName = styled.span`
  font-size: calc(12px * var(--fs));
`;
const SchGanttTrack = styled.div`
  position: relative;
  height: 34px;
  background: var(--bg-2);
  border: 1px solid var(--line);
`;
const SchBarItem = styled.span`
  position: absolute;
  top: 5px;
  bottom: 5px;
  padding: 0 6px;
  overflow: hidden;
  white-space: nowrap;
  font-size: calc(11px * var(--fs));
  line-height: 22px;
  color: #fff;
  background: var(--accent);

  &.sch-done {
    background: var(--fg-3);
  }
  &.sch-on {
    background: var(--green);
  }
`;
const SchNow = styled.i`
  position: absolute;
  top: -6px;
  bottom: -6px;
  border-left: 2px solid var(--red);
`;
