import { useRef, useEffect } from "react";
import { withStyles } from "../../styles/StyleScope.jsx";
import styles from "./live-preview.module.css";
/** 경과 시간: 엔진 값 사이도 매끄럽게 */
function Elapsed({
  seconds,
  counting
}) {
  const el = useRef(null);
  const base = useRef({
    s: seconds,
    t: performance.now()
  });
  useEffect(() => {
    base.current = {
      s: seconds,
      t: performance.now()
    };
  }, [seconds]);
  useEffect(() => {
    if (!counting) return undefined;
    const id = setInterval(() => {
      const b = base.current;
      if (el.current) el.current.textContent = `${(b.s + (performance.now() - b.t) / 1000).toFixed(1)}초`;
    }, 100);
    return () => clearInterval(id);
  }, [counting]);
  return <span ref={el}>{seconds.toFixed(1)}초</span>;
}

// 배치 그림은 sim이 바뀔 때만 다시 그린다(숫자 애니메이션과 무관)
export default withStyles(Elapsed, [styles]);
