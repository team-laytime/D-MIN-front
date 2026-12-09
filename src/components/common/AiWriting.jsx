import styled from "@emotion/styled";
import { AiBarAnimation } from "../../styles/animations.js";

// AI가 글을 만드는 동안 그 자리에: 움직이는 얇은 막대 + 무엇을 쓰는지 한 줄(화면 읽기 프로그램에도 알림)
function AiWriting({ text, note }) {
  return <Wrap role="status" aria-live="polite">
      <Track aria-hidden><Bar /></Track>
      <span>{text}</span>
      {note && <span className={"faint tiny"}>{note}</span>}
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
