import styled from "@emotion/styled";
import Panel from "../common/Panel.jsx";
import DataTable from "../common/DataTable.jsx";
import { Button } from "@blueprintjs/core";
import PrecedentCandidates from "./PrecedentCandidates.jsx";
import { candidateCosts } from "../../utils/precedentSituation.js";
import { describeValue, DECISION, extraCost } from "../../utils/views/SimilarCases.js";
import { money } from "../../utils/time.js";

/** 사례 하나를 현재와 나란히: 제목, 「▶ 상황 비교」(기본 접힘) 요약, 과거 · 현재 후보 표, 당시 판단 */
function SimilarCasesView({
  blocked,
  context,
  infoOpen,
  match,
  message,
  notes,
  setInfoOpen,
  setVsOpen,
  vsOpen
}) {
  return <Sc code="PRECEDENT" title="유사 과거 사례" pad className={"sc"} actions={<Button variant="minimal" size="small" icon="info-sign" active={infoOpen} aria-expanded={infoOpen} aria-label="유사 과거 사례 설명" title="설명 보기" onClick={() => setInfoOpen(open => !open)} />}>
      {infoOpen && <ScInfo>{notes.map(note => <li key={note}>{note}</li>)}</ScInfo>}
      {!blocked && context.candidates?.length > 0 && !match && <details><summary>현재 후보 A·B·C 비교</summary>
        <PrecedentCandidates candidates={context.candidates} selectedSlot={context.selectedSlot} selectedLabel="검토 중" caption="현재 후보" />
      </details>}
      {message && <ScMessage role="status">{message}</ScMessage>}
      {match && <MatchCase card={match} context={context} setVsOpen={setVsOpen} vsOpen={vsOpen} />}
    </Sc>;
}
export default SimilarCasesView;

function MatchCase({
  card,
  context,
  setVsOpen,
  vsOpen
}) {
  const selected = candidateCosts(card.candidates).find(row => row.slot === card.selected?.slot);
  const rows = card.rows ?? [];
  const same = rows.filter(row => row.delta === 0);
  const shared = card.common.filter(text => !same.some(row => text === `${row.label} ${row.current}${row.unit}`));
  return <ScCase>
      <ScTitle><span className={"num"}>{card.asOf.slice(0, 10)}</span> {card.title}</ScTitle>
      <p>{rows.length > 0 && <ScVsToggle type="button" aria-expanded={vsOpen} onClick={() => setVsOpen(open => !open)}>{vsOpen ? '▼' : '▶'} 상황 비교</ScVsToggle>}
        {shared.join(', ')}{shared.length ? '. ' : ''}
        비교한 {rows.length}개 항목 중 {same.length}개가 같고 {rows.length - same.length}개가 다릅니다
        {Number.isFinite(card.score) && ` · 유사도 ${Math.round(Math.min(card.score, 1) * 100)}점(규칙 기반)`}.</p>
      {rows.length > 0 && vsOpen && <ScTableScroll tabIndex={0} role="region" aria-label="과거 사례와 현재 비교">
        <ScVsTable>
          <thead><tr><th>항목</th><th>과거 사례 <span className={"num"}>{card.asOf.slice(0, 10)}</span></th>
            <th>현재 <span className={"num"}>{context.asOf?.slice(0, 10)}</span></th><th>차이</th></tr></thead>
          <tbody>{rows.map(row => <tr key={row.key} className={row.delta === 0 ? 'same' : ''}>
            <th scope="row">{row.label}</th>
            <td className={"num"}>{describeValue(row.precedent, row.unit)}</td>
            <td className={"num"}>{describeValue(row.current, row.unit)}</td>
            <td className={"num"}>{row.delta === 0 ? '같음' : row.delta == null ? '다름' : `현재 ${row.delta > 0 ? '+' : ''}${describeValue(row.delta, row.unit === '%' ? '%p' : row.unit)}`}</td>
          </tr>)}</tbody>
        </ScVsTable>
      </ScTableScroll>}
      <ScSides>
        <div>{card.candidates ? <PrecedentCandidates candidates={card.candidates} selectedSlot={card.selected?.slot} caption="과거 사례 후보" /> : <p>과거 후보 정보 미기록</p>}</div>
        <div>{context.candidates?.length > 0 ? <PrecedentCandidates candidates={context.candidates} selectedSlot={context.selectedSlot} selectedLabel="검토 중" caption="현재 후보" /> : <p>현재 후보 미산출</p>}</div>
      </ScSides>
      <p><b>당시 판단</b> {DECISION[card.decision]}{card.selected ? ` ${card.selected.slot}안 (${money(card.selected.expected_demurrage_cents)})` : ''} {card.reasoning}</p>
      {selected && <p><b>선택에 든 추가 비용</b> {extraCost(selected)}</p>}
      <p><b>비용·리스크 판단</b> {card.tradeoff}</p>
      {card.recheck && <p><b>재검토 조건</b> {card.recheck}</p>}
      {card.currentChecks.length > 0 && <p><b>이번 확인</b> {card.currentChecks.join(' ')}</p>}
    </ScCase>;
}
const Sc = styled(Panel)`
  & .panel-body {
    font-size: calc(12px * var(--fs));
  }
  & details summary {
    cursor: pointer;
  }
`;
const ScInfo = styled.ul`
  margin: 0 0 8px;
  padding: 8px 12px 8px 26px;
  border: 1px solid var(--line);
  background: var(--bg-3);
  font-size: calc(11px * var(--fs));
  line-height: 1.55;
  color: var(--fg-2);

  & li + li {
    margin-top: 4px;
  }
`;
const ScMessage = styled.p`
  margin: 8px 0;
  color: var(--fg-2);
`;
const ScCase = styled.div`
  display: grid;
  gap: 6px;
  padding: 10px 0;
  min-width: 0;

  & p {
    margin: 0;
    color: var(--fg-2);
    line-height: 1.5;
  }
  & p b {
    color: var(--fg);
  }
`;
const ScTitle = styled.b`
  font-size: calc(12.5px * var(--fs));
`;
const ScVsToggle = styled.button`
  margin: 0 6px 0 0;
  padding: 0;
  font: inherit;
  font-weight: 700;
  color: var(--fg);
  background: none;
  border: 0;
  cursor: pointer;
  white-space: nowrap;

  &:hover {
    text-decoration: underline;
  }
`;
const ScTableScroll = styled.div`
  max-width: 100%;
  overflow-x: auto;
`;
const ScVsTable = styled(DataTable)`
  min-width: 430px;
  font-size: calc(11px * var(--fs));

  & th, & td {
    vertical-align: top;
  }
  & .num {
    white-space: nowrap;
  }
  & th:nth-child(2), & td:nth-child(2) {
    border-right: 1px solid var(--line-2);
  }
  & tbody tr:not(.same) td:last-child {
    color: var(--amber);
    font-weight: 600;
  }
  & tbody tr.same td:last-child {
    color: var(--green);
  }
`;
const ScSides = styled.div`
  display: grid;
  grid-template-columns: repeat(auto-fit, minmax(430px, 1fr));
  gap: 12px;
  align-items: start;

  & > * {
    min-width: 0;
  }
`;
