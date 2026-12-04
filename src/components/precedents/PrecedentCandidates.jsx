import Chip from "../common/Chip.jsx";
import DataTable from "../common/DataTable.jsx";
import styled from "@emotion/styled";
import { candidateCosts, finite } from "../../utils/precedentSituation.js";
import { money } from "../../utils/time.js";
import { extraCost } from "../../utils/views/SimilarCases.js";
import { SEV, KIND } from "../../utils/risk.js";
function PrecedentCandidates({
  candidates,
  selectedSlot,
  selectedLabel = '선택',
  caption
}) {
  const rows = candidateCosts(candidates);
  if (!rows.length) return <p>후보 비교 정보 미기록</p>;
  return <ScCandidates className={"sc-candidates"}>
    <ScTableScroll className={"sc-table-scroll"} tabIndex={0} role="region" aria-label={caption}>
      <ScTable className={"dt sc-table"}>
        <caption>{caption}</caption>
        <thead><tr><th>후보·조건</th><th>예상 체선료</th><th>최저안 대비</th><th>리스크</th></tr></thead>
        <tbody>{rows.map(row => <ScSelected key={row.slot} className={row.slot === selectedSlot ? 'sc-selected' : ''}>
          <th scope="row"><b>{row.slot} {row.slot === selectedSlot && <Chip className={"chip"}>{selectedLabel}</Chip>}</b>
            <ScPreset className={"sc-preset"}>{row.presetLabel ?? row.preset ?? '조건 미기록'}</ScPreset>
            {row.appliedPreset && row.appliedPreset !== row.preset && <small>실제 적용: {row.appliedPreset}</small>}
            {row.calculatedSlot && row.calculatedSlot !== row.slot && <small>산출 {row.calculatedSlot}안의 배치</small>}
          </th>
          <td className={"num"}>{finite(row.expectedDemurrageCents) ? money(row.expectedDemurrageCents) : '미산출'}
            {!row.eligible && <small>{row.available ? '제약 미충족 · 비교 제외' : row.status ?? '미산출'}</small>}</td>
          <td className={"num"}>{extraCost(row)}</td>
          <td>{row.riskState !== 'done' ? '미확인' : <>
            <span>{['HIGH', 'MEDIUM', 'LOW'].map(level => `${SEV[level].text} ${(row.risks ?? []).filter(r => r.severity === level).length}`).join(' · ')}</span>
            <details><summary>종류·근거</summary><ScRiskEvidence className={"sc-risk-evidence"}>{(row.risks ?? []).length ? row.risks.map((risk, index) => <li key={index}>{KIND[risk.kind] ?? risk.kind} · {SEV[risk.severity]?.text ?? risk.severity} — {risk.title}</li>) : <li>모델이 반환한 리스크 없음</li>}</ScRiskEvidence></details>
          </>}</td>
        </ScSelected>)}</tbody>
      </ScTable>
    </ScTableScroll>
    <p className={"sc-footnote"}>표시된 비교 가능 후보 중 최저 기준 · USD · 리스크 건수만으로 안전성을 보장하지 않습니다.</p>
  </ScCandidates>;
}
export default PrecedentCandidates;
const ScCandidates = styled.div`
  min-width: 0;
`;
const ScTableScroll = styled.div`
  max-width: 100%;
  overflow-x: auto;
`;
const ScTable = styled(DataTable)`
  min-width: 430px;
  font-size: calc(11px * var(--fs));

  & caption {
    text-align: left;
    font-weight: 600;
    padding: 6px 0;
  }
  & th {
    vertical-align: top;
  }
  & td {
    vertical-align: top;
  }
  & small {
    display: block;
    font-weight: 400;
    color: var(--fg-2);
  }
  & .num {
    white-space: nowrap;
  }
  & .sc-selected th {
    background: var(--accent-wash);
  }
`;
const ScSelected = styled.tr`
  &:where(.sc-selected) {
    background: var(--accent-wash);
  }
`;
const ScPreset = styled.span`
  display: block;
  font-weight: 400;
  color: var(--fg-2);
`;
const ScRiskEvidence = styled.ul`
  min-width: 140px;
  max-width: 280px;
  margin: 4px 0;
  padding-left: 16px;
  white-space: normal;

  & li {
    margin-bottom: 4px;
  }
`;
