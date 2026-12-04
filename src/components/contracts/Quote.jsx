import styled from "@emotion/styled";
import { findInQuote } from "../../utils/contract.js";
function Quote({
  text,
  value,
  scan
}) {
  if (!text) return <CtQuote className={"ct-quote faint"}>{scan ? 'OCR 판독 결과에 이 항목이 없습니다.' : '원문 문장이 없습니다.'}</CtQuote>;
  const hit = findInQuote(text, value);
  // 값 위치를 못 찾으면 문장 전체가 추출 근거다
  return <CtQuote className={"ct-quote"}>{hit ? <>{hit[0]}<mark>{hit[1]}</mark>{hit[2]}</> : <mark>{text}</mark>}</CtQuote>;
}

// 근거 줄을 원본 쪽에서 잘라 확대한다. 위치는 모두 쪽 대비 비율이라 %로 놓는다. 위아래로 한 줄쯤 여유, 가로는 쪽 너비의 절반 이상(맥락 · 선명도).
export default Quote;
const CtQuote = styled.p`
  margin: 4px 0 0;
  padding: 6px 10px;
  border-left: 2px solid var(--line-3);
  color: var(--fg);
  line-height: 1.6;

  & mark {
    padding: 0 2px;
    background: var(--accent-wash);
    color: var(--fg);
    font-weight: 700;
    text-decoration: underline 2px var(--accent);
    text-underline-offset: 3px;
  }
`;
