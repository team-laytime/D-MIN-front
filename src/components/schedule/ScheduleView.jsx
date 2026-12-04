import Screen from "../common/Screen.jsx";
import St from "../common/St.jsx";
import Stats from "../common/Stats.jsx";
import { fmt, fmtDur, NOW } from "../../utils/time.js";
import { SegmentedControl } from "@blueprintjs/core";
import { pierShort, phase, teamOfPier, PHASE } from "../../utils/views/Schedule.js";
import { pierName, pierOf } from "../../utils/dataset.js";
import Panel from "../common/Panel.jsx";
import { isNight } from "../../utils/plan.js";
import { withStyles, useCssClassNames } from "../../styles/StyleScope.jsx";
import styles from "../comparison/comparison.module.css";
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
  const cx = useCssClassNames([styles]);
  return <Screen tab="ops" title="확정 접안 일정" actions={<St tone="live">확정 v{plan.no} 적용 중, {plan.at}</St>} bodyClass="schedule-page">
      <Stats items={[{
      label: '내 부두 다음 접안',
      value: myNext ? <span className={cx("schedule-prose")}>{myNext.name}</span> : '-',
      sub: myNext ? `${myNext.berth}, ${fmt(myNext.etb)}` : '예정 없음',
      tone: 'accent'
    }, {
      label: '접안까지',
      value: myNext ? <span className={cx("num")}>{fmtDur(myNext.etb - NOW)}</span> : '-',
      sub: `현재 ${fmt(NOW)} 기준`,
      tone: myNext && myNext.etb - NOW < 6 * 60 ? 'amber' : undefined
    }, {
      label: '내 부두 현재',
      value: <span className={cx("schedule-prose")}>{myNow ? myNow.name : '비어 있음'}</span>,
      sub: myNow ? `작업 종료 ${fmt(myNow.etu)}` : ''
    }, {
      label: '내 담당',
      value: <span className={cx("schedule-prose")}>{role.team}</span>,
      sub: `${myTeam.lead}, ${myTeam.tel} (가상)`
    }]} />

      <div className={cx("sch-bar")} style={{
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
        <nav className={cx("sch-days")} aria-label="부두">
          {[['all', '전체 부두'], ['mine', '내 부두'], ...piers.filter(pr => pr.id !== MY_PIER).map(pr => [pr.id, pierShort(pr.id)])].map(([id, label]) => <button type="button" key={id} className={cx(pierSel === id ? 'on' : '')} onClick={() => setPierSel(id)}>{label}</button>)}
        </nav>
        <nav className={cx("sch-days")} aria-label="날짜">
          {[['all', '전체'], ...days.map(([d]) => [d, d])].map(([id, label]) => <button type="button" key={id} className={cx(day === id ? 'on' : '')} onClick={() => setDay(id)}>{label}</button>)}
        </nav>
        <span className={cx("small muted sch-legend")}><i className={cx("sch-mine-key")} />내 부두({pierName(MY_PIER)})</span>
      </div>

      {view === 'list' && <Panel code="BERTH-ORDER" title="접안 순서" desc={`접안 시각 순, 확정본만, ${rows.length}척`}>
          <table className={cx("dt schedule-table")}>
            <thead><tr><th>상태</th><th className={cx("c")}>순서</th><th>선박</th><th>화물</th><th>선석</th><th>담당 팀, 책임자 (가상)</th><th>도착</th><th>접안</th><th className={cx("r")}>접안까지</th><th>작업 종료</th><th>주의</th></tr></thead>
            <tbody>{rows.map(p => {
            const ph = phase(p);
            const team = teamOfPier(pierOf(p.bid));
            return <tr key={p.vid} className={cx(`${mine(p) ? 'sch-mine' : ''} sch-${ph}`)}>
                  <td><St tone={PHASE[ph][0]}>{PHASE[ph][1]}</St></td>
                  <td className={cx("c num faint")}>{String(plan.placements.indexOf(p) + 1).padStart(2, '0')}</td>
                  <td className={cx("strong")}>{p.name}</td>
                  <td className={cx("schedule-cargo")}>{p.product} {p.dir}, <span className={cx("num")}>{p.ton?.toLocaleString() ?? '-'}t</span></td>
                  <td>{p.berth ?? p.bid}</td>
                  <td className={cx("small")}>{team?.team ?? '-'}<br /><span className={cx("muted")}>{team ? `${team.lead}, ${team.tel}` : ''}</span></td>
                  <td className={cx("num")}>{fmt(p.eta)}</td>
                  <td className={cx("num")}><span className={cx("c-accent strong")}>{fmt(p.etb)}</span></td>
                  <td className={cx(`r num ${ph === 'next' && p.etb - NOW < 6 * 60 ? 'c-amber strong' : ''}`)}>{ph === 'next' ? fmtDur(p.etb - NOW) : ph === 'on' ? '작업 중' : '-'}</td>
                  <td className={cx("num")}>{fmt(p.etu)}</td>
                  <td>{isNight(p.etb) ? <span className={cx("chip amber schedule-flag")}>야간 접안</span> : <span className={cx("faint")}>-</span>}</td>
                </tr>;
          })}</tbody>
          </table>
          {!rows.length && <p className={cx("small muted")} style={{
        padding: '12px 14px',
        margin: 0
      }}>고른 조건에 맞는 접안 일정이 없습니다.</p>}
        </Panel>}

      {view === 'berth' && <div className={cx("sch-berths")}>
          {shownPiers.map(pr => {
        const team = teamOfPier(pr.id);
        return <Panel key={pr.id} code={pr.id === MY_PIER ? 'MY-BERTH' : 'BERTH'} title={pr.name} desc={team ? `${team.team}, ${team.lead}` : ''} className={cx(pr.id === MY_PIER ? 'sch-mine-panel' : '')} pad>
                {pr.berths.map(([bid, name]) => {
            const list = plan.placements.filter(p => p.bid === bid && inDay(p));
            return <div key={bid}>
                      <div className={cx("small strong")} style={{
                margin: '4px 0 6px'
              }}>{name} <span className={cx("muted num")}>{list.length}척</span></div>
                      {list.length ? list.map(p => <div key={p.vid} className={cx(`sch-card sch-${phase(p)}`)}>
                          <div><St tone={PHASE[phase(p)][0]}>{PHASE[phase(p)][1]}</St> <b>{p.name}</b></div>
                          <div className={cx("num small")}>{fmt(p.etb)} → {fmt(p.etu)}</div>
                          <div className={cx("small muted")}>{p.product} {p.dir}, {p.ton?.toLocaleString() ?? '-'}t{phase(p) === 'next' ? `, ${fmtDur(p.etb - NOW)} 뒤 접안` : ''}</div>
                        </div>) : <p className={cx("small muted")} style={{
                margin: '0 0 8px'
              }}>이 날짜에 접안 없음</p>}
                    </div>;
          })}
              </Panel>;
      })}
        </div>}

      {view === 'chart' && <Panel code="BERTH-GANTT" title="선석별 접안 차트" desc="막대 = 접안부터 작업 종료까지, 세로선 = 현재, 부두 순서(내 부두 먼저)" pad>
          <div className={cx("sch-gantt")}>
            <div className={cx("sch-gantt-axis")}>{days.map(([d, at]) => <span key={d} style={{
            left: X(Math.max(at, t0))
          }}>{d}</span>)}</div>
            {shownPiers.flatMap(pr => pr.berths.map(([bid, name]) => <div key={bid} className={cx(`sch-gantt-row ${pr.id === MY_PIER ? 'mine' : ''}`)}>
                <span className={cx("sch-gantt-name")} title={name}>{name.replace(/^SK /, '')}</span>
                <div className={cx("sch-gantt-track")}>
                  {plan.placements.filter(p => p.bid === bid).map(p => <span key={p.vid} className={cx(`sch-bar-item sch-${phase(p)}`)} style={{
              left: X(p.etb),
              width: `calc(${X(p.etu)} - ${X(p.etb)})`
            }} title={`${p.name} ${fmt(p.etb)}~${fmt(p.etu)}`}>{p.name}</span>)}
                  <i className={cx("sch-now")} style={{
              left: X(NOW)
            }} />
                </div>
              </div>))}
          </div>
        </Panel>}
      <p className={cx("schedule-snapshot small muted")}>확정 당시 일정입니다. 스케줄러가 새로 확정하기 전까지 바뀌지 않습니다. 검토 중인 후보와 체선료 금액은 보이지 않습니다. 하역팀 연락처는 가상 값입니다.</p>
    </Screen>;
}
export default withStyles(ScheduleView, [styles]);
