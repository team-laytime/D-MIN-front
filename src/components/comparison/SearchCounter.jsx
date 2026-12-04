import styled from "@emotion/styled";
import { useRef, useEffect } from "react";
/** 탐색 회차: 0부터 계산이 끝날 때까지 멈추지 않고 올라간다.
 *  엔진의 실제 누적 탐색 수(해를 찾을 때 · 단계가 끝날 때 옴)에 맞추고, 그 사이는 엔진이 잰 실제 탐색 속도(초당)로 이어 센다.
 *  추정이 실제보다 앞서 있으면 내리지 않고 거기서 이어 간다(줄지 않음) */
function SearchCounter({
  total,
  rate,
  seq,
  counting
}) {
  const el = useRef(null);
  const shown = useRef(0);
  const base = useRef({
    total: 0,
    rate: 0,
    t: performance.now(),
    counting
  });
  useEffect(() => {
    const now = performance.now(),
      b = base.current;
    // 이 후보 탭을 계산 도중에 열었으면 0부터 굴리지 않고 지금 값에서 바로 시작한다(앞 후보 값에 이어 더하는 것처럼 보이지 않게)
    if (shown.current === 0 && total > 0) shown.current = total;
    const guess = b.total + (b.counting ? b.rate * (now - b.t) / 1000 : 0); // 지금까지 이어 센 값
    base.current = {
      total: Math.max(total, guess),
      rate: rate || b.rate,
      t: now,
      counting
    };
  }, [total, rate, seq, counting]);
  useEffect(() => {
    let raf;
    const step = now => {
      const b = base.current;
      const target = b.total + (b.counting ? b.rate * Math.max(0, now - b.t) / 1000 : 0);
      const cur = shown.current;
      if (target > cur) shown.current = cur + Math.max(1, (target - cur) * 0.25);
      if (el.current) el.current.textContent = Math.floor(shown.current).toLocaleString('en-US');
      raf = requestAnimationFrame(step);
    };
    raf = requestAnimationFrame(step);
    return () => cancelAnimationFrame(raf);
  }, []);
  return <LiveCountValue ref={el} className={"num live-count-value"}>0</LiveCountValue>;
}

/** 경과 시간: 엔진 값 사이도 매끄럽게 */
export default SearchCounter;
const LiveCountValue = styled.b`
  font-size: calc(30px * var(--fs));
  letter-spacing: -0.01em;
  color: var(--fg);
  font-variant-numeric: tabular-nums;

  & {
    min-width: 9ch;
    color: var(--accent, var(--fg));
  }
`;
