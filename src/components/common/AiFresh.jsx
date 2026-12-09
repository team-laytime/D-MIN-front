import { useEffect, useState } from "react";
import styled from "@emotion/styled";
import Chip from "./Chip.jsx";
import Panel from "./Panel.jsx";
import { AiFreshAnimation } from "../../styles/animations.js";
import { useTypeIn } from "../../hooks/useAiArrival.js";
import { FRESH_FOR_MS } from "../../utils/aiWriting.js";

// AI 글이 방금 도착했다는 꼬리표(패널 제목 줄 오른쪽). on = 도착 횟수(useAiArrival)라 새로 도착할 때마다 1분 보이고 사라진다
export function AiFreshTag({ on }) {
  const [shown, setShown] = useState(false);
  useEffect(() => {
    setShown(Boolean(on));
    if (!on) return undefined;
    const timer = setTimeout(() => setShown(false), FRESH_FOR_MS);
    return () => clearTimeout(timer);
  }, [on]);
  return shown ? <Chip className={"chip accent"}>AI 초안 · 방금</Chip> : null;
}

// 도착할 때 한 번 한 글자씩 채우는 글
export const TypeIn = ({ text, token }) => useTypeIn(text, token);

// AI 글 패널: className "ai-fresh"이면 도착할 때 테두리가 잠깐 밝아진다
export const AiPanel = styled(Panel)`
  &.ai-fresh {
    animation: ${AiFreshAnimation} 1.6s ease-out;
  }
  @media (prefers-reduced-motion: reduce) {
    &.ai-fresh {
      animation: none;
    }
  }
`;
