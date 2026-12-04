import Panel from "../common/Panel.jsx";
import { Checkbox, Button } from "@blueprintjs/core";
import PrecedentCandidates from "./PrecedentCandidates.jsx";
import { candidateCosts } from "../../utils/precedentSituation.js";
import { describeValue, DECISION, extraCost } from "../../utils/views/SimilarCases.js";
import { money } from "../../utils/time.js";
import { withStyles, useCssClassNames } from "../../styles/StyleScope.jsx";
import styles from "./precedents.module.css";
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
  const cx = useCssClassNames([styles]);
  return <Panel code="PRECEDENT" title="유사 과거 사례" pad className={cx("sc")}>
      <p className={cx("sc-sub")}>비슷한 상황을 찾고 당시 후보와 선택을 비교합니다. 실적 기반 AI 모의 판단이며 현장 선택·정산 결과는 아닙니다.</p>
      {!blocked && <div className={cx("sc-now")}>
        <label className={cx("sc-label")} htmlFor={selectId}>찾을 상황</label>
        <div className={cx("bp6-html-select")}><select id={selectId} value={option?.id ?? ''} onChange={event => {
          setChoice(event.target.value);
          setDiagnosis(false);
          setConfirmedOption(null);
          onReference?.(null);
        }}>
          <option value="">전체 상황으로 찾기</option>
          {context.options.map(entry => <option key={entry.id} value={entry.id}>{entry.label}</option>)}
        </select></div>
        <p className={cx("sc-footnote")}>선박·입항 집중도, 시작 재고, 설비·고정·출하 조건을 비교합니다. 비용과 당시 선택은 검색 순위에 사용하지 않습니다.</p>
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
      </div>}
      {currentChecks.length > 0 && <p className={cx("sc-current-checks")}><b>이번 확인</b> {currentChecks.join(' ')}</p>}
      {message && <p className={cx("sc-message")} role="status">{message}</p>}
      {result?.matches.length > 0 && <ul className={cx("sc-list")}>
          {result.matches.map(card => {
        const attached = reference?.caseId === card.caseId;
        const actionChecks = card.currentChecks.filter(check => !currentChecks.includes(check));
        const selected = candidateCosts(card.candidates).find(row => row.slot === card.selected?.slot);
        const allowed = whole ? card.referenceAllowed : true;
        return <li className={cx("sc-case")} key={card.caseId}>
                <b className={cx("sc-title")}><span className={cx("num")}>{card.asOf.slice(0, 10)}</span> {card.title}</b>
                <p><b>상황의 공통점</b> {card.common.join(', ')}</p>
                <p><b>현재와 차이</b> {card.differences.length ? card.differences.map(diff => `${diff.label} ${describeValue(diff.precedent, diff.unit)} → 현재 ${describeValue(diff.current, diff.unit)}`).join(', ') : '비교 항목의 수치가 같습니다.'}</p>
                {card.missing?.length > 0 && <p className={cx("sc-footnote")}>비교하지 못한 항목: {card.missing.join(' · ')}</p>}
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
                  {whole && !allowed && <p className={cx("sc-footnote")}>{card.intent === 'diagnosis' ? '보류·재계산 참고용이며 현재 후보의 선택 근거로 붙이지 않습니다.' : '이 조치의 현재 적용 가능 여부와 권한을 확인해야 판단 기록에 붙일 수 있습니다.'}</p>}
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
              </li>;
      })}
        </ul>}
    </Panel>;
}
export default withStyles(SimilarCasesView, [styles]);
