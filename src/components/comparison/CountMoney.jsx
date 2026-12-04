import { useState, useRef, useEffect } from "react";
import { money } from "../../utils/time.js";
import { withStyles } from "../../styles/StyleScope.jsx";
import styles from "../planning/planning.module.css";
import styles1 from "./comparison.module.css";
/** 금액이 바뀌면 이전 값에서 새 값으로 0.65초 동안 세어 올라간다 */
function CountMoney({
  cents
}) {
  const [shown, setShown] = useState(cents);
  const prev = useRef(cents);
  useEffect(() => {
    const from = prev.current;
    prev.current = cents;
    if (from === cents) return;
    const t0 = performance.now();
    let raf;
    const step = now => {
      const k = Math.min(1, (now - t0) / 650),
        e = 1 - (1 - k) ** 3;
      setShown(Math.round(from + (cents - from) * e));
      if (k < 1) raf = requestAnimationFrame(step);
    };
    raf = requestAnimationFrame(step);
    return () => cancelAnimationFrame(raf);
  }, [cents]);
  return money(shown);
}
export default withStyles(CountMoney, [styles, styles1]);
