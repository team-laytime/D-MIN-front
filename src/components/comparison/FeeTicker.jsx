import LiveFeeValue from "./primitives/LiveFeeValue.jsx";
import { LiveFlashDownAnimation, LiveFlashUpAnimation, LiveTextDownAnimation, LiveTextUpAnimation, LiveDeltaFadeAnimation } from "../../styles/animations.js";
import styled from "@emotion/styled";
import { useRef, useEffect } from "react";
import { money } from "../../utils/time.js";
/** 체선료: 새 값으로 0.4초 동안 굴러가고, 거래소 시세처럼 내리면 초록 · 오르면 빨강으로 번쩍이며 차이(▼ · ▲)를 잠깐 보인다 */
function FeeTicker({
  cents
}) {
  const el = useRef(null);
  const box = useRef(null);
  const delta = useRef(null);
  const from = useRef(cents);
  const prev = useRef(cents);
  useEffect(() => {
    const d = cents - prev.current;
    prev.current = cents;
    if (d !== 0 && box.current) {
      // 같은 효과를 연달아 다시 켜려면 클래스를 뗐다가 다시 붙인다
      const cls = d < 0 ? 'tick-down' : 'tick-up';
      box.current.classList.remove('tick-down', 'tick-up');
      void box.current.offsetWidth;
      box.current.classList.add(cls);
      if (delta.current) delta.current.textContent = `${d < 0 ? '▼' : '▲'} ${money(Math.abs(d))}`;
    }
    const a = from.current ?? cents,
      start = performance.now();
    let raf;
    const step = t => {
      const k = Math.min(1, (t - start) / 400),
        e = 1 - (1 - k) ** 3;
      const v = Math.round(a + (cents - a) * e);
      from.current = v;
      if (el.current) el.current.textContent = money(v);
      if (k < 1) raf = requestAnimationFrame(step);
    };
    raf = requestAnimationFrame(step);
    return () => cancelAnimationFrame(raf);
  }, [cents]);
  return <LiveTicker ref={box} className={"live-ticker"}>
      <LiveFeeValue ref={el} className={"num live-fee-value"}>{money(cents)}</LiveFeeValue>
      <LiveTickDelta ref={delta} className={"num live-tick-delta"} />
    </LiveTicker>;
}

/** 탐색 회차: 0부터 계산이 끝날 때까지 멈추지 않고 올라간다.
 *  엔진의 실제 누적 탐색 수(해를 찾을 때 · 단계가 끝날 때 옴)에 맞추고, 그 사이는 엔진이 잰 실제 탐색 속도(초당)로 이어 센다.
 *  추정이 실제보다 앞서 있으면 내리지 않고 거기서 이어 간다(줄지 않음) */
export default FeeTicker;
const LiveTicker = styled.span`
  display: inline-flex;
  align-items: baseline;
  gap: 8px;
  padding: 0 6px;
  margin: 0 -6px;
  border-radius: 4px;

  &.tick-down {
    animation: ${LiveFlashDownAnimation} 0.9s ease-out;
  }
  &.tick-up {
    animation: ${LiveFlashUpAnimation} 0.9s ease-out;
  }
  &.tick-down .live-fee-value {
    animation: ${LiveTextDownAnimation} 0.9s ease-out;
  }
  &.tick-down .live-tick-delta {
    animation: ${LiveTextDownAnimation} 0.9s ease-out;
  }
  &.tick-up .live-fee-value {
    animation: ${LiveTextUpAnimation} 0.9s ease-out;
  }
  &.tick-up .live-tick-delta {
    animation: ${LiveTextUpAnimation} 0.9s ease-out;
  }
  &.tick-down .live-tick-delta {
    opacity: 1;
    animation-name: ${LiveTextDownAnimation}, ${LiveDeltaFadeAnimation};
    animation-duration: 0.9s, 1.6s;
    animation-fill-mode: none, forwards;
  }
  &.tick-up .live-tick-delta {
    opacity: 1;
    animation-name: ${LiveTextDownAnimation}, ${LiveDeltaFadeAnimation};
    animation-duration: 0.9s, 1.6s;
    animation-fill-mode: none, forwards;
  }
  &.tick-up .live-tick-delta {
    animation-name: ${LiveTextUpAnimation}, ${LiveDeltaFadeAnimation};
  }
  @media (prefers-reduced-motion: reduce) {
    & {
      animation: none !important;
    }
  }
  @media (prefers-reduced-motion: reduce) {
    & * {
      animation: none !important;
    }
  }
`;
const LiveTickDelta = styled.span`
  font-size: calc(13px * var(--fs));
  font-weight: 700;
  opacity: 0;
`;
