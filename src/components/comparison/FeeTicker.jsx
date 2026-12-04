import { useRef, useEffect } from "react";
import { money } from "../../utils/time.js";
import { withStyles, useCssClassNames } from "../../styles/StyleScope.jsx";
import styles from "./live-preview.module.css";
/** 체선료: 새 값으로 0.4초 동안 굴러가고, 거래소 시세처럼 내리면 초록 · 오르면 빨강으로 번쩍이며 차이(▼ · ▲)를 잠깐 보인다 */
function FeeTicker({
  cents
}) {
  const cx = useCssClassNames([styles]);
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
  return <span ref={box} className={cx("live-ticker")}>
      <b ref={el} className={cx("num live-fee-value")}>{money(cents)}</b>
      <span ref={delta} className={cx("num live-tick-delta")} />
    </span>;
}

/** 탐색 회차: 0부터 계산이 끝날 때까지 멈추지 않고 올라간다.
 *  엔진의 실제 누적 탐색 수(해를 찾을 때 · 단계가 끝날 때 옴)에 맞추고, 그 사이는 엔진이 잰 실제 탐색 속도(초당)로 이어 센다.
 *  추정이 실제보다 앞서 있으면 내리지 않고 거기서 이어 간다(줄지 않음) */
export default withStyles(FeeTicker, [styles]);
