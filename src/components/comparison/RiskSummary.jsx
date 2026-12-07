import styled from '@emotion/styled';
import { summarizeRisks } from '../../utils/riskSummary.js';
import { RISK_SUMMARY_PREVIEW, compactSourceSummary } from '../../utils/riskSummaryPreview.js';

export default function RiskSummary({ data, vname, onOpen, aiSummary, aiLoading, aiFailed }) {
  const summary = summarizeRisks(data, vname);
  return <Summary className="cmp-risk-summary">
    <SummaryHead>
      <b>{aiSummary ? 'AI 리스크 요약' : '리스크 요약'}</b>
      <span>{aiSummary ? 'AI 생성' : aiLoading ? 'AI 요약 생성 중' : aiFailed ? '데이터 기준 · AI 요약 사용 불가' : '데이터 기준'}</span>
    </SummaryHead>
    <SummaryText aria-live="polite">{aiSummary?.text ?? (RISK_SUMMARY_PREVIEW ? compactSourceSummary(data, vname) : summary.text)}</SummaryText>
    {summary.notes.length > 0 && <SummaryNote>{summary.notes.join(' · ')}</SummaryNote>}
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
const SummaryHead = styled.div`
  display: flex;
  align-items: baseline;
  flex-wrap: wrap;
  gap: 6px;
  font-size: calc(11px * var(--fs));
  color: var(--fg-2);

  & span {
    color: var(--fg-3);
    font-size: calc(10px * var(--fs));
  }
`;
const SummaryText = styled.p`
  margin: 0;
  color: var(--fg);
  font-size: calc(11.5px * var(--fs));
  line-height: 1.65;
  word-break: keep-all;
  overflow-wrap: anywhere;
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
