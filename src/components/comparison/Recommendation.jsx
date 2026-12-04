// 후보 추천(GET /runs/{id}/recommendation): 실행이 끝나면 한 번 받고, 아직 RECOMMEND 전(PENDING)이면 잠깐씩 다시 본다.
// 기준 계산이면 그 실행, 조건 반영 미리보기면 그 What-If 실행의 추천이다.
// 결정 보조용이다. 확정은 스케줄러가 「이 안으로 확정」에서 한다. 글과 숫자는 서버가 준 그대로 보이고 화면에서 다시 만들지 않는다.
import { useEffect, useState } from "react";
import styled from "@emotion/styled";
import { Button } from "@blueprintjs/core";
import Panel from "../common/Panel.jsx";
import Chip from "../common/Chip.jsx";
import { errorText } from "../../api/client.js";
import { evidenceLabel, loadRecommendation, precedentKind, precedentText, toRecommendation } from "../../utils/agent.js";
const POLL_MS = 2000;
const POLL_MAX = 60; // PENDING을 2분까지만 본다(실행이 끝난 뒤라 보통 바로 DONE · NONE)

/** 실행 runId의 추천. on이 아니면(계산 중 · 스케줄러 아님) 부르지 않는다. {status:'ERROR', error}는 못 받음 */
export function useRecommendation(runId, on) {
  const [rec, setRec] = useState(null);
  useEffect(() => {
    setRec(null);
    if (!runId || !on) return undefined;
    const ctl = new AbortController();
    let timer = null;
    let tries = 0;
    const load = () => loadRecommendation(runId, ctl.signal).then(res => {
      if (ctl.signal.aborted) return;
      const m = toRecommendation(res);
      setRec(m);
      if (m?.status === 'PENDING' && ++tries < POLL_MAX) timer = setTimeout(load, POLL_MS);
    }).catch(e => {
      if (ctl.signal.aborted || e.name === 'AbortError') return;
      // 추천이 없는 서버(404)는 조용히 넘어간다
      setRec(e.status === 404 ? null : {
        status: 'ERROR',
        error: errorText(e)
      });
    });
    load();
    return () => {
      ctl.abort();
      clearTimeout(timer);
    };
  }, [runId, on]);
  return rec;
}

/**
 * 후보 비교 아래 추천 칸. 본문은 추천 이유와 「이럴 때는 다른 후보」(후보마다 상자 하나, 좌우로)만 두고,
 * 규칙 기준 · 사례 · 근거 칩 · 모델 같은 부가 정보는 제목 옆 ⓘ를 눌러야 펼친다.
 * riskText(slot, riskId)는 근거 칩에 리스크 한 줄을 붙일 때 쓴다.
 * whatIf: 조건 반영 미리보기(What-If 실행)의 추천이라 기준 계산 것이 아님을 제목 옆에 적는다.
 */
function Recommendation({
  rec,
  riskText,
  stale,
  whatIf,
  onPick
}) {
  const [infoOpen, setInfoOpen] = useState(false);
  if (!rec || rec.hidden) return null;
  if (rec.status === 'PENDING') return <RecLine className={"small muted"} role="status">AI 추천을 만드는 중입니다.</RecLine>;
  if (rec.status === 'ERROR') return <RecLine className={"small muted"}>AI 추천을 불러오지 못했습니다. {rec.error}</RecLine>;
  if (rec.status !== 'DONE') return <RecLine className={"small muted"}>AI 추천 없음{rec.fallbackText ? ` · ${rec.fallbackText}` : ''}</RecLine>;
  const ctx = {
    riskText,
    precedents: rec.precedents
  };
  return <RecPanel code="AI-RECOMMEND" title={rec.title} pad desc={whatIf ? '이 조건으로 계산한 후보 기준' : stale ? '계획 조건이 바뀌기 전 계산의 추천' : null} actions={<>
        {rec.differs && <Chip className={"chip amber"}>규칙 기준과 다름</Chip>}
        {rec.confidenceText && <Chip className={`chip ${rec.confidence === 'HIGH' ? 'green' : rec.confidence === 'LOW' ? 'amber' : ''}`}>확신 {rec.confidenceText}</Chip>}
        <RecPick as="button" type="button" className={"chip violet"} onClick={() => onPick?.(rec.slot)}>후보 {rec.slot} 보기</RecPick>
        <Button variant="minimal" size="small" icon="info-sign" active={infoOpen} aria-expanded={infoOpen} aria-label="AI 추천 근거 · 기준" title="근거 · 기준 보기" onClick={() => setInfoOpen(open => !open)} />
      </>}>
      <RecBody>
        {infoOpen && <RecInfo>
          {rec.baselineText && <p>{rec.baselineText}</p>}
          {rec.evidenceIds.length > 0 && <RecChips><span>근거</span>
            {rec.evidenceIds.map(id => <Chip key={id} className={"chip"} title={id}>{evidenceLabel(id, ctx)}</Chip>)}</RecChips>}
          {rec.precedents.length > 0 && <RecChips><span>참고 사례</span>{rec.precedents.map(p => <Chip key={p.id} className={`chip ${p.simulated ? 'violet' : ''}`} title={precedentText(p)}>{precedentKind(p)} · {p.title || p.id}</Chip>)}</RecChips>}
          <p>결정 보조용, 확정은 스케줄러{rec.model ? ` · 모델 ${rec.model}` : ''}{rec.cached ? ' · 같은 입력으로 전에 받은 추천을 다시 씀' : ''}</p>
        </RecInfo>}
        {rec.reason && <RecReason>{rec.reason}</RecReason>}
        {rec.others.length > 0 && <RecOthers>
          <b className={"small"}>이럴 때는 다른 후보</b>
          <RecOtherBoxes>{rec.others.map(o => <RecOther type="button" key={`${o.slot}:${o.condition}`} onClick={() => onPick?.(o.slot)} title={`후보 ${o.slot} 보기`}>
              <b>후보 {o.slot}</b>
              <span>{o.condition}</span>
            </RecOther>)}</RecOtherBoxes>
        </RecOthers>}
      </RecBody>
    </RecPanel>;
}
export default Recommendation;
const RecPanel = styled(Panel)`
  border-color: color-mix(in srgb, var(--violet) 40%, var(--line));
`;
const RecLine = styled.p`
  margin: 0;
`;
const RecPick = styled(Chip)`
  background: none;
  cursor: pointer;

  &:hover {
    background: var(--violet-wash);
  }
`;
const RecBody = styled.div`
  display: flex;
  flex-direction: column;
  gap: 6px;
`;
const RecInfo = styled.div`
  display: flex;
  flex-direction: column;
  gap: 4px;
  padding: 8px 10px;
  border: 1px solid var(--line);
  background: var(--bg-3);
  font-size: calc(11px * var(--fs));
  color: var(--fg-2);

  & p {
    margin: 0;
  }
`;
const RecChips = styled.p`
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  gap: 4px;
`;
const RecReason = styled.p`
  margin: 0;
  line-height: 1.6;
  word-break: keep-all;
  overflow-wrap: anywhere;
`;
const RecOthers = styled.div`
  display: flex;
  flex-direction: column;
  gap: 4px;
`;
const RecOtherBoxes = styled.div`
  display: grid;
  grid-template-columns: repeat(auto-fit, minmax(240px, 1fr));
  gap: 8px;
`;
const RecOther = styled.button`
  display: flex;
  flex-direction: column;
  gap: 4px;
  padding: 8px 10px;
  text-align: left;
  font: inherit;
  color: var(--fg-2);
  background: var(--bg-3);
  border: 1px solid var(--line);
  cursor: pointer;
  line-height: 1.5;
  word-break: keep-all;
  overflow-wrap: anywhere;

  & b {
    color: var(--fg);
  }
  &:hover {
    border-color: color-mix(in srgb, var(--violet) 50%, var(--line));
    background: var(--violet-wash);
  }
`;
