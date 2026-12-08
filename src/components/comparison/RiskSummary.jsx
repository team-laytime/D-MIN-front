import styled from '@emotion/styled';
import { summarizeRisks } from '../../utils/riskSummary.js';
import { compactSourceSummary } from '../../utils/riskSummaryPreview.js';
import { riskSummaryEmphasis } from '../../utils/riskSummaryEmphasis.js';

/** status: AI 요약을 기다리는 동안 본문 대신 보일 상태(「대기 중」 · 「진행 중」). aiActive: 이 실행이 AI 요약을 쓰는지(서버에서 꺼 두었으면 false) */
export default function RiskSummary({ data, vname, onOpen, aiSummary, aiFailed, aiActive, status }) {
  const summary = summarizeRisks(data, vname);
  const waiting = aiActive && data.risks?.length > 0 && !aiSummary && !aiFailed;
  const text = aiSummary?.text ?? (aiActive ? compactSourceSummary(data, vname) : summary.text);
  return <Summary className="cmp-risk-summary" data-summary-source={aiSummary ? 'AI' : 'RULE'} aria-busy={waiting || undefined}>
    {waiting && status}
    {!waiting && <>
      <SummaryHead className="cmp-risk-heading">[{aiSummary ? aiSummary.heading ?? '주요 리스크' : data.risks?.length ? '데이터 기반 요약' : '확인된 리스크 없음'}]</SummaryHead>
      {aiFailed && !aiSummary && <SummaryNote>AI 요약을 불러오지 못해 원본 데이터로 표시합니다.</SummaryNote>}
      <SummaryText aria-live="polite">{riskSummaryEmphasis(text, data, vname).map((part, index) =>
        part.strong ? <strong key={index}>{part.text}</strong> : part.text)}</SummaryText>
      {summary.notes.length > 0 && <SummaryNote>{summary.notes.join(' · ')}</SummaryNote>}
    </>}
    <SummaryMore type="button" className="cmp-risk-more" onClick={event => {
      event.stopPropagation();
      onOpen();
    }}>전체 {summary.total}건 자세히 보기</SummaryMore>
  </Summary>;
}

const Summary = styled.div`
  display: flex;
  flex-direction: column;
  align-items: flex-start;
  gap: 6px;
  min-width: 0;
`;
const SummaryHead = styled.b`
  font-size: calc(11px * var(--fs));
  color: var(--fg-2);
  line-height: 1.5;
`;
const SummaryText = styled.p`
  margin: 0;
  color: var(--fg);
  font-size: calc(11.5px * var(--fs));
  line-height: 1.65;
  word-break: keep-all;
  overflow-wrap: anywhere;
  & strong {
    font-weight: 700;
    color: var(--fg);
  }
`;
const SummaryNote = styled.p`
  margin: 0;
  color: var(--fg-3);
  font-size: calc(10.5px * var(--fs));
  line-height: 1.5;
  overflow-wrap: anywhere;
`;
const SummaryMore = styled.button`
  padding: 2px 8px;
  border: 1px solid var(--line-2);
  background: var(--bg-3);
  color: var(--blue);
  font: 600 calc(11px * var(--fs)) var(--sans);
  cursor: pointer;

  &:hover {
    background: var(--bg-4);
  }
  &:focus-visible {
    outline: 2px solid var(--blue);
    outline-offset: 2px;
  }
`;
