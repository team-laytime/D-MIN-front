import styled from "@emotion/styled";
import Panel from "../common/Panel.jsx";
import { Checkbox, Button } from "@blueprintjs/core";
import PrecedentCandidates from "./PrecedentCandidates.jsx";
import { candidateCosts } from "../../utils/precedentSituation.js";
import { describeValue, DECISION, extraCost } from "../../utils/views/SimilarCases.js";
import { money } from "../../utils/time.js";
function SimilarCasesView({
  blocked,
  confirmation,
  confirmationKey,
  confirmed,
  context,
  currentChecks,
  diagnosis,
  message,
  onReference,
  option,
  query,
  reference,
  result,
  selectId,
  setChoice,
  setConfirmedOption,
  setDiagnosis,
  whole
}) {
  return <Sc code="PRECEDENT" title="유사 과거 사례" pad className={"sc"}>
      <ScSub className={"sc-sub"}>비슷한 상황을 찾고 당시 후보와 선택을 비교합니다. 실적 기반 AI 모의 판단이며 현장 선택·정산 결과는 아닙니다.</ScSub>
      {!blocked && <ScNow className={"sc-now"}>
        <ScLabel className={"sc-label"} htmlFor={selectId}>찾을 상황</ScLabel>
        <div className={"bp6-html-select"}><select id={selectId} value={option?.id ?? ''} onChange={event => {
          setChoice(event.target.value);
          setDiagnosis(false);
          setConfirmedOption(null);
          onReference?.(null);
        }}>
          <option value="">전체 상황으로 찾기</option>
          {context.options.map(entry => <option key={entry.id} value={entry.id}>{entry.label}</option>)}
        </select></div>
        <p className={"sc-footnote"}>선박·입항 집중도, 시작 재고, 설비·고정·출하 조건을 비교합니다. 비용과 당시 선택은 검색 순위에 사용하지 않습니다.</p>
        {option?.intent === 'selection' && <Checkbox checked={diagnosis} onChange={event => {
        setDiagnosis(event.target.checked);
        setConfirmedOption(null);
        onReference?.(null);
      }}>보류·재계산 근거 보기</Checkbox>}
        {confirmation && <Checkbox checked={confirmed} onChange={event => {
        setConfirmedOption(event.target.checked ? confirmationKey : null);
        onReference?.(null);
      }}>{confirmation}</Checkbox>}
        {context.candidates?.length > 0 && <details><summary>현재 후보 A·B·C 비교</summary>
          <PrecedentCandidates candidates={context.candidates} selectedSlot={context.selectedSlot} selectedLabel="검토 중" caption="현재 후보" />
        </details>}
      </ScNow>}
      {currentChecks.length > 0 && <ScCurrentChecks className={"sc-current-checks"}><b>이번 확인</b> {currentChecks.join(' ')}</ScCurrentChecks>}
      {message && <ScMessage className={"sc-message"} role="status">{message}</ScMessage>}
      {result?.matches.length > 0 && <ScList className={"sc-list"}>
          {result.matches.map(card => {
        const attached = reference?.caseId === card.caseId;
        const actionChecks = card.currentChecks.filter(check => !currentChecks.includes(check));
        const selected = candidateCosts(card.candidates).find(row => row.slot === card.selected?.slot);
        const allowed = whole ? card.referenceAllowed : true;
        return <ScCase className={"sc-case"} key={card.caseId}>
                <ScTitle className={"sc-title"}><span className={"num"}>{card.asOf.slice(0, 10)}</span> {card.title}</ScTitle>
                <p><b>상황의 공통점</b> {card.common.join(', ')}</p>
                <p><b>현재와 차이</b> {card.differences.length ? card.differences.map(diff => `${diff.label} ${describeValue(diff.precedent, diff.unit)} → 현재 ${describeValue(diff.current, diff.unit)}`).join(', ') : '비교 항목의 수치가 같습니다.'}</p>
                {card.missing?.length > 0 && <p className={"sc-footnote"}>비교하지 못한 항목: {card.missing.join(' · ')}</p>}
                {card.candidates && <>
                  <PrecedentCandidates candidates={card.candidates} selectedSlot={card.selected?.slot} caption="당시 후보" />
                  {!card.candidateSetComplete && <p>일부 후보 미산출 — 세 안의 선택 비교가 아닌 보류·재계산 참고 사례입니다.</p>}
                </>}
                <p><b>당시 판단</b> {DECISION[card.decision]}{card.selected ? ` ${card.selected.slot}안 (${money(card.selected.expected_demurrage_cents)})` : ''} {card.reasoning}</p>
                {selected && <p><b>선택에 든 추가 비용</b> {extraCost(selected)}</p>}
                <p><b>비용·리스크 판단</b> {card.tradeoff}</p>
                {card.recheck && <p><b>재검토 조건</b> {card.recheck}</p>}
                {actionChecks.length > 0 && <p><b>이번 확인</b> {actionChecks.join(' ')}</p>}
                {onReference && <div>
                  {whole && !allowed && <p className={"sc-footnote"}>{card.intent === 'diagnosis' ? '보류·재계산 참고용이며 현재 후보의 선택 근거로 붙이지 않습니다.' : '이 조치의 현재 적용 가능 여부와 권한을 확인해야 판단 기록에 붙일 수 있습니다.'}</p>}
                  <Button size="small" active={attached} disabled={!attached && !allowed} onClick={() => onReference(attached ? null : {
              caseId: card.caseId,
              caseGroupId: card.caseGroupId,
              title: card.title,
              asOf: card.asOf,
              provenance: card.provenance,
              historicalSelection: card.selected ?? null,
              sourceEvidence: card.evidence,
              historicalCandidates: card.candidates ?? [],
              currentCandidates: candidateCosts(context.candidates),
              historicalSituation: card.situation ?? null,
              currentSituation: context.situation,
              tradeoff: card.tradeoff,
              decision: card.decision,
              comparisonConstraint: option?.constraint ?? null,
              retrieval: whole ? 'situation' : 'constraint',
              capabilities: query.capabilities,
              currentRiskId: option?.risk?.id ?? null,
              currentRiskSlot: option?.risk ? option.id.split(':')[0] : null,
              common: card.common,
              differences: card.differences,
              missing: card.missing ?? [],
              currentChecks: card.currentChecks
            })}>{attached ? '참고 취소' : '판단 기록에 참고'}</Button>
                </div>}
              </ScCase>;
      })}
        </ScList>}
    </Sc>;
}
export default SimilarCasesView;
const Sc = styled(Panel)`
  & .panel-body {
    font-size: calc(12px * var(--fs));
  }
  & .sc-footnote {
    margin: 4px 0;
    font-size: calc(10.5px * var(--fs));
    color: var(--fg-2);
    line-height: 1.5;
  }
`;
const ScSub = styled.p`
  margin: 0 0 8px;
  color: var(--fg-2);
`;
const ScNow = styled.div`
  display: grid;
  gap: 6px;
  padding-bottom: 10px;
  border-bottom: 1px solid var(--line-2);

  & > * {
    min-width: 0;
  }
  & select {
    max-width: 100%;
  }
  & .bp6-control {
    margin: 0;
    font-size: inherit;
  }
  & details summary {
    cursor: pointer;
  }
`;
const ScLabel = styled.label`
  color: var(--fg-2);
`;
const ScCurrentChecks = styled.p`
  margin: 8px 0;
  line-height: 1.5;
`;
const ScMessage = styled.p`
  margin: 0 0 8px;
  color: var(--fg-2);

  & {
    margin-top: 8px;
  }
`;
const ScList = styled.ul`
  list-style: none;
  margin: 0;
  padding: 0;
`;
const ScCase = styled.li`
  display: grid;
  gap: 6px;
  padding: 10px 0;
  border-bottom: 1px solid var(--line);

  &:last-child {
    border-bottom: 0;
  }
  & p {
    margin: 0;
    color: var(--fg-2);
    line-height: 1.5;
  }
  & p b {
    color: var(--fg);
  }
  & details summary {
    cursor: pointer;
  }
  & {
    min-width: 0;
  }
`;
const ScTitle = styled.b`
  font-size: calc(12.5px * var(--fs));
`;
