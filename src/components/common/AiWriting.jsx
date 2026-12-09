import styled from "@emotion/styled";
import { AiBarAnimation } from "../../styles/animations.js";
import { AI_SLOW } from "../../utils/aiWriting.js";

// AI가 글을 만드는 동안 그 자리에: 움직이는 얇은 막대 + 무엇을 쓰는지 한 줄 + 예상 시간(화면 읽기 프로그램에도 알림).
// slow면(예상보다 오래) 막대를 멈추고 「오래 걸림」 한 줄과 action(다시 확인 버튼)을 보인다
function AiWriting({ text, note, slow, action }) {
  return <Wrap role="status" aria-live="polite">
      <Track aria-hidden>{slow ? <Still /> : <Bar />}</Track>
      <span>{text}</span>
      {slow ? <SlowRow><span className={"faint tiny"}>{AI_SLOW}</span>{action}</SlowRow> : note && <span className={"faint tiny"}>{note}</span>}
    </Wrap>;
}
export default AiWriting;
const Wrap = styled.div`
  display: flex;
  flex-direction: column;
  gap: 6px;
  color: var(--fg-2);
`;
const Track = styled.div`
  position: relative;
  height: 3px;
  overflow: hidden;
  border-radius: 2px;
  background: var(--accent-wash);
`;
const SlowRow = styled.div`
  display: flex;
  align-items: center;
  flex-wrap: wrap;
  gap: 8px;
`;
const Still = styled.div`
  position: absolute;
  inset: 0;
  background: var(--accent);
  opacity: 0.35;
`;
const Bar = styled.div`
  position: absolute;
  inset: 0 auto 0 0;
  width: 40%;
  border-radius: 2px;
  background: var(--accent);
  animation: ${AiBarAnimation} 1.4s ease-in-out infinite;

  @media (prefers-reduced-motion: reduce) {
    & {
      animation: none;
      width: 100%;
      opacity: 0.5;
    }
  }
`;
