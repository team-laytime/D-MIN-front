import GanttClose from "./primitives/GanttClose.jsx";
import Sev from "../precedents/primitives/Sev.jsx";
import styled from "@emotion/styled";
import { demCentsOf, demMinOf, hm } from "../../utils/views/PlanGantt.js";
import { fmt, money } from "../../utils/time.js";
import { Icon, Button } from "@blueprintjs/core";
import { SEV, riskLabel } from "../../utils/risk.js";
/** 배 상세: 시각 · 체선 · 이유 · 이 배의 리스크 */
function Detail({
  p,
  v,
  bById,
  name,
  risks,
  onClose,
  onOpenCard
}) {
  const berth = bid => bById[bid]?.label ?? bid;
  const cents = demCentsOf(p),
    dmin = demMinOf(p);
  const c = v?.contract;
  const reasons = [];
  if (p.fixed) reasons.push('고정한 배 — 이 부두 · 접안 시각 그대로');
  if (cents > 0 && p.le != null) {
    reasons.push(p.le < p.etb ? `체선 — 허용 정박시간(${c?.laytimeH ?? '-'}h)이 ${fmt(p.le)}에 끝났는데 접안은 ${fmt(p.etb)} → 정박지 대기부터 호스 분리까지 체선` : `체선 — 작업 중 허용 정박시간(${c?.laytimeH ?? '-'}h)이 ${fmt(p.le)}에 끝나 호스 분리(${fmt(p.hose)})까지 체선`);
  } else if (cents > 0) reasons.push(`체선 ${money(cents)}`);
  if (p.dem?.weatherMin) reasons.push(`기상 공제 ${hm(p.dem.weatherMin)}`);
  if (!reasons.length) reasons.push('체선 없음 — 허용 정박시간 안에 호스 분리');
  const range = (a, b) => <GanttRange className={"pg-range"}><span>{fmt(a)}</span><span>→ {fmt(b)}</span></GanttRange>;
  return <GanttShip className={"pg-ship"}>
      <h3><GanttShipbox className={"pg-shipbox"}>{name(p.vid)}</GanttShipbox>
        <GanttClose type="button" className={"pg-close"} aria-label="닫기" onClick={onClose}><Icon icon="cross" size={14} /></GanttClose></h3>
      <GanttSub className={"pg-sub"}>{p.vid}{v ? ` · ${v.product} ${v.dir} · ${v.cls ?? ''}` : ''}</GanttSub>
      <dl>
        <div><dt>배정 부두</dt><dd>{berth(p.bid)}</dd></div>
        <div><dt>도착 (ETA)</dt><dd>{fmt(p.eta ?? v?.eta)}</dd></div>
        <div><dt>접안 → 이안</dt>{range(p.etb, p.etu)}</div>
        <div><dt>작업 시작 → 완료</dt>{range(p.ws, p.wf)}</div>
        <div><dt>정박 개시 → 허용 끝</dt>{range(p.ls, p.le)}</div>
        <div><dt>호스 분리</dt><dd>{fmt(p.hose)}</dd></div>
        <div><dt>체선 시간 · 하루 단가</dt><dd>{hm(dmin)} · ${(c?.rateUsd ?? 0).toLocaleString()}</dd></div>
        <div><dt>예상 체선료</dt><dd className={cents ? 'c-red' : ''}>{money(cents)}</dd></div>
      </dl>
      <GanttReasons className={"pg-reasons"}>{reasons.map(r => <li key={r}>{r}</li>)}</GanttReasons>
      {risks.length > 0 && <GanttRisks className={"pg-risks"}>{risks.map(r => <li key={r.id} title={r.title}><Sev className={`sev ${SEV[r.severity].tone}`}>{SEV[r.severity].text}</Sev>{riskLabel(r, name)}</li>)}</GanttRisks>}
      {onOpenCard && <GanttActions className={"pg-actions"}>
          <Button size="small" variant="minimal" icon="document-open" onClick={() => onOpenCard(p.vid)}>선박 카드</Button>
        </GanttActions>}
    </GanttShip>;
}
export default Detail;
const GanttRange = styled.dd`
  & span + span {
    color: var(--fg-2);
  }
`;
const GanttShip = styled.div`
  & + * {
    margin-top: 0;
  }
`;
const GanttShipbox = styled.span`
  font: 600 calc(13px * var(--fs)) var(--sans);
  border: 1.5px solid var(--fg);
  padding: 2px 8px;
`;
const GanttSub = styled.p`
  margin: 0 0 10px;
  font: calc(11.5px * var(--fs)) var(--mono);
  color: var(--fg-3);
`;
const GanttReasons = styled.ul`
  margin: 0 0 8px;
  padding: 8px 12px 8px 26px;
  font-size: calc(12.5px * var(--fs));
  background: var(--bg-3);
  border: 1px solid var(--line);

  & li + li {
    margin-top: 3px;
  }
`;
const GanttRisks = styled.ul`
  margin: 0 0 8px;
  padding: 8px 12px 8px 26px;
  font-size: calc(12.5px * var(--fs));
  background: var(--bg-3);
  border: 1px solid var(--line);

  & li + li {
    margin-top: 3px;
  }
  & {
    list-style: none;
    padding-left: 12px;
  }
  & li {
    display: flex;
    gap: 6px;
    align-items: flex-start;
  }
`;
const GanttActions = styled.div`
  display: flex;
  gap: 6px;
  margin-top: 10px;
`;
