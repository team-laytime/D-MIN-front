import { useEffect, useRef, useState } from "react";
import { situationQuery } from "../../utils/precedentComparison.js";
import { searchPrecedents } from "../../utils/precedent.js";
import { candidateCosts } from "../../utils/precedentSituation.js";
import { EMPTY_TEXT } from "../../utils/views/SimilarCases.js";
import SimilarCasesView from "./SimilarCasesView.jsx";

/**
 * 유사 과거 사례: 전체 상황이 가장 비슷한 사례 하나를 현재와 나란히 비교한다.
 * 검색 기준은 고르지 않는다(AI 추천은 서버가 따로 정하므로 여기서 기준을 바꿔도 추천은 그대로다).
 * onMatch(record | null): 보여 준 사례를 위(후보 비교)로 알려 확정하면 「함께 본 유사 사례」로 기록에 남게 한다.
 */
function SimilarCases({
  context,
  onMatch,
  blocked
}) {
  const [resource, setResource] = useState({
    status: 'loading',
    index: null
  });
  const [infoOpen, setInfoOpen] = useState(false);
  const [vsOpen, setVsOpen] = useState(false); // 상황 비교 표는 기본 접힘
  useEffect(() => {
    const controller = new AbortController();
    fetch(`${import.meta.env.BASE_URL}data/precedent-index.json`, {
      signal: controller.signal
    }).then(async response => {
      if (!response.ok) throw new Error('사례 데이터 없음');
      const index = await response.json();
      if (![1, 2].includes(index.formatVersion) || !Array.isArray(index.cases)) throw new Error('사례 데이터 형식 오류');
      if (!controller.signal.aborted) setResource({
        status: 'ready',
        index
      });
    }).catch(() => {
      if (!controller.signal.aborted) setResource({
        status: 'unavailable',
        index: null
      });
    });
    return () => controller.abort();
  }, []);
  const query = situationQuery(context);
  const result = !blocked && resource.index && query.situation ? searchPrecedents(resource.index, query) : null;
  const message = blocked ? '후보를 다시 계산한 뒤 사례를 비교할 수 있습니다.' : resource.status === 'unavailable' ? '이 환경에서 사례 데이터가 준비되지 않았습니다.' : resource.status === 'loading' || !query.situation ? '사례를 불러오는 중입니다.' : EMPTY_TEXT[result?.status];
  const match = result?.matches[0] ?? null;

  // 사례가 바뀔 때만 위로 알린다(onMatch는 렌더마다 새 함수라 ref로 든다).
  const report = useRef(onMatch);
  report.current = onMatch;
  const matchKey = match?.caseId ?? null;
  useEffect(() => {
    if (!report.current) return;
    report.current(match ? {
      caseId: match.caseId,
      caseGroupId: match.caseGroupId,
      title: match.title,
      asOf: match.asOf,
      provenance: match.provenance,
      historicalSelection: match.selected ?? null,
      sourceEvidence: match.evidence,
      decision: match.decision,
      tradeoff: match.tradeoff,
      historicalCandidates: match.candidates ?? [],
      currentCandidates: candidateCosts(context.candidates),
      historicalSituation: match.situation ?? null,
      currentSituation: context.situation,
      retrieval: 'situation',
      common: match.common,
      differences: match.differences,
      missing: match.missing ?? [],
      currentChecks: match.currentChecks
    } : null);
    // eslint-disable-next-line react-hooks/exhaustive-deps -- 사례가 바뀔 때만 다시 알린다
  }, [matchKey]);

  // 작은 설명 글은 본문에 두지 않고 제목 옆 ⓘ를 눌러야 펼친다(표 · 판단만 본문에).
  const notes = ['비슷한 상황을 찾고 당시 후보와 선택을 비교합니다. 실적 기반 AI 모의 판단이며 현장 선택·정산 결과는 아닙니다.', '선박·입항 집중도, 시작 재고, 설비·고정·출하 조건이 비슷한 날을 찾습니다. 비용과 당시 선택은 검색 순위에 사용하지 않습니다.', '후보 표의 최저안 대비는 비교 가능한 후보 중 최저 기준(USD)입니다. 리스크 건수만으로 안전성을 보장하지 않습니다.', ...(match?.missing?.length ? [`비교하지 못한 항목: ${match.missing.join(' · ')}`] : []), ...(match?.candidates && !match.candidateSetComplete ? ['과거 사례에 미산출 후보가 있어 세 안의 선택 비교가 아닌 보류·재계산 참고 사례입니다.'] : []), ...(match && onMatch ? ['확정하면 이 사례를 「함께 본 유사 사례」로 확정 기록에 남깁니다. 확정 근거가 아니라 그때 본 참고 자료입니다.'] : [])];
  return <SimilarCasesView blocked={blocked} context={context} infoOpen={infoOpen} match={match} message={message} notes={notes} setInfoOpen={setInfoOpen} setVsOpen={setVsOpen} vsOpen={vsOpen} />;
}
export default SimilarCases;
