import { useMemo } from "react";
import { PIER_TEAMS } from "../../utils/teams.js";
import { NOW } from "../../utils/time.js";
import { H72 } from "../../utils/views/SchedulePanel.js";
import SchedulePanelView from "./SchedulePanelView.jsx";
function SchedulePanel({
  open,
  tab,
  setTab,
  onClose,
  fixed,
  current,
  plan,
  scen,
  states,
  t,
  berthSel,
  berthStatus,
  onOpenVessel,
  onPickBerth,
  onPickPier,
  go
}) {
  const vById = useMemo(() => Object.fromEntries(scen.vessels.map(v => [v.id, v])), [scen]);
  const bById = useMemo(() => Object.fromEntries(scen.berths.map(b => [b.id, b])), [scen]);
  // 부두(묶음): 선석이 있는 부두만, 데이터셋 순서대로
  const piers = useMemo(() => {
    const out = new Map();
    for (const b of scen.berths) {
      if (!out.has(b.pier)) out.set(b.pier, {
        id: b.pier,
        name: b.pierName,
        berths: []
      });
      out.get(b.pier).berths.push(b);
    }
    return [...out.values()];
  }, [scen]);
  const pier = tab !== 'all' ? piers.find(p => p.id === tab) : null;
  const inPier = bid => !pier || bById[bid]?.pier === pier.id;
  const rows = [...plan.placements].filter(p => inPier(p.bid)).sort((a, b) => a.etb - b.etb);
  const groupOf = p => p.etu <= t ? 'done' : p.etb <= t ? 'on' : p.etb <= t + 24 * 60 ? 'next' : 'later';
  const phaseOf = p => states.find(s => s.v.id === p.vid)?.phase;
  const team = pier && PIER_TEAMS[pier.id];
  // 72시간 차트의 왼쪽 끝: 처음 하루는 지금부터, 그 뒤로는 지도 시각 하루 전부터
  const g0 = t <= NOW + 24 * 60 ? NOW : t - 24 * 60;
  const pierBusy = p => p.berths.filter(b => berthStatus(b).key === 'busy').length;
  const pierKey = p => p.berths.some(b => berthStatus(b).key === 'blocked') ? 'blocked' : pierBusy(p) ? 'busy' : 'idle';
  const inWindow = p => p.etu > g0 && p.etb < g0 + H72;
  return <SchedulePanelView bById={bById} berthSel={berthSel} berthStatus={berthStatus} current={current} fixed={fixed} g0={g0} go={go} groupOf={groupOf} inWindow={inWindow} onClose={onClose} onOpenVessel={onOpenVessel} onPickBerth={onPickBerth} onPickPier={onPickPier} open={open} phaseOf={phaseOf} pier={pier} pierBusy={pierBusy} pierKey={pierKey} piers={piers} plan={plan} rows={rows} setTab={setTab} t={t} tab={tab} team={team} vById={vById} />;
}
export default SchedulePanel;
