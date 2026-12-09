import { useEffect, useLayoutEffect, useRef, useState } from "react";
import { nextArrival, typeDuration, typedLength } from "../utils/aiWriting.js";

/** AI 글이 이 화면에서 「만드는 중」을 거쳐 도착한 횟수(0이면 처음부터 있던 글) */
export function useAiArrival(pending) {
  const [state, setState] = useState({ pending: false, n: 0 });
  useEffect(() => setState(s => nextArrival(s, Boolean(pending))), [pending]);
  return state.n;
}

const reducedMotion = () => typeof window !== 'undefined' && Boolean(window.matchMedia?.('(prefers-reduced-motion: reduce)').matches);

/**
 * token이 바뀔 때(도착할 때) 한 번만 글을 한 글자씩 채운다. 그 뒤 글이 바뀌면(사람이 고침) 바로 전부 보인다.
 * 움직임 줄이기 설정이면 채우지 않는다.
 */
export function useTypeIn(text, token) {
  const [shown, setShown] = useState(null);
  const latest = useRef(text);
  latest.current = text;
  useLayoutEffect(() => {
    if (!token || reducedMotion()) {
      setShown(null);
      return undefined;
    }
    const total = latest.current?.length ?? 0;
    const start = performance.now();
    const duration = typeDuration(total);
    setShown(0);
    let frame = requestAnimationFrame(function step(now) {
      const n = typedLength(total, now - start, duration);
      if (n >= total) return setShown(null);
      setShown(n);
      frame = requestAnimationFrame(step);
    });
    return () => cancelAnimationFrame(frame);
  }, [token]);
  return shown == null || !text ? text : text.slice(0, shown);
}
