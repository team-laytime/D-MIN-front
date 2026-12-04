import { PLAN_STEPS } from "../../utils/views/kit.js";
import { useCssClassNames } from "../../styles/StyleScope.jsx";
function Steps({
  now
}) {
  const cx = useCssClassNames([]);
  return <div className={cx("steps")} aria-label="계획 흐름">
      {PLAN_STEPS.map((s, i) => <span key={s} className={cx(i + 1 === now ? 'on' : i + 1 < now ? 'done' : '')}>
          <b>{String(i + 1).padStart(2, '0')}</b>{s}
        </span>)}
    </div>;
}
export default Steps;
