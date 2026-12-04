import SchedulePage from "../comparison/primitives/SchedulePage.jsx";
import styled from "@emotion/styled";
import { useApp } from "../../stores/AppProvider.jsx";
import { useWorkspace, activePlan } from "../../stores/workspace.js";
import { myPier, teamOfPier, dayOf, pierRank, byBerth, phase } from "../../utils/views/Schedule.js";
import { useState, useMemo } from "react";
import { dayStart, NOW } from "../../utils/time.js";
import { pierOf, pierName } from "../../utils/dataset.js";
import Screen from "../common/Screen.jsx";
import St from "../common/St.jsx";
import { Callout } from "@blueprintjs/core";
import Panel from "../common/Panel.jsx";
import ScheduleView from "./ScheduleView.jsx";
function Schedule() {
  const {
    role
  } = useApp();
  useWorkspace();
  const plan = activePlan();
  const MY_PIER = myPier();
  const myTeam = teamOfPier(MY_PIER);
  const [view, setView] = useState('list');
  const [day, setDay] = useState('all');
  const [pierSel, setPierSel] = useState('all');
  const days = useMemo(() => plan ? [...new Map(plan.placements.map(p => [dayOf(p.etb), dayStart(p.etb)])).entries()].sort((a, b) => a[1] - b[1]) : [], [plan]);
  // 확정본에 나오는 부두와 그 선석: 내 부두 먼저, 그다음 부두 번호 순
  const piers = useMemo(() => {
    if (!plan) return [];
    const m = new Map();
    for (const p of plan.placements) {
      const pr = pierOf(p.bid);
      if (!m.has(pr)) m.set(pr, new Map());
      m.get(pr).set(p.bid, p.berth ?? p.bid);
    }
    return [...m.entries()].sort((a, b) => pierRank(a[0]) - pierRank(b[0])).map(([id, berths]) => ({
      id,
      name: pierName(id),
      berths: [...berths.entries()].sort((a, b) => byBerth(a[0], b[0]))
    }));
  }, [plan]);
  if (!plan) {
    return <Screen tab="ops" title="확정 접안 일정" actions={<St tone="idle">확정 대기</St>} bodyClass="schedule-page" bodyAs={SchedulePage}>
        <ScheduleEmptyCallout className={"schedule-empty"} icon="info-sign" title="아직 확정된 접안 계획이 없습니다.">
          스케줄러가 계획을 확정하면 이 화면과 메일함으로 바로 알려 드립니다. 확정 전 후보 일정은 보여 드리지 않습니다.
        </ScheduleEmptyCallout>
        <Panel code="MY-BERTH" title="내 담당" pad>
          <p className={"small"}>{role.team}, {myTeam.lead}, 담당 부두 {pierName(MY_PIER)} (연락처 <span className={"num"}>{myTeam.tel}</span>, 가상)</p>
        </Panel>
      </Screen>;
  }
  const mine = p => pierOf(p.bid) === MY_PIER;
  const inDay = p => day === 'all' || dayOf(p.etb) === day;
  const inPier = p => pierSel === 'all' || (pierSel === 'mine' ? mine(p) : pierOf(p.bid) === pierSel);
  const rows = plan.placements.filter(p => inDay(p) && inPier(p));
  const shownPiers = piers.filter(pr => pierSel === 'all' || (pierSel === 'mine' ? pr.id === MY_PIER : pr.id === pierSel));
  const myNext = plan.placements.filter(p => mine(p) && p.etb > NOW).sort((a, b) => a.etb - b.etb)[0];
  const myNow = plan.placements.find(p => mine(p) && phase(p) === 'on');
  const t0 = Math.min(NOW, ...plan.placements.map(p => p.etb)) - 60;
  const t1 = Math.max(...plan.placements.map(p => p.etu)) + 60;
  const X = m => `${(m - t0) / (t1 - t0) * 100}%`;
  return <ScheduleView MY_PIER={MY_PIER} X={X} day={day} days={days} inDay={inDay} mine={mine} myNext={myNext} myNow={myNow} myTeam={myTeam} pierSel={pierSel} piers={piers} plan={plan} role={role} rows={rows} setDay={setDay} setPierSel={setPierSel} setView={setView} shownPiers={shownPiers} t0={t0} view={view} />;
}
export default Schedule;
const ScheduleEmptyCallout = styled(Callout)`
  &.bp6-callout {
    margin-top: 4px;
    padding: 18px 18px 18px 44px;
    border: 1px solid var(--line-2);
    border-radius: 0;
    background: var(--bg-2);
  }
  & .bp6-heading {
    font-family: var(--sans);
    font-size: calc(14px * var(--fs));
  }
`;
