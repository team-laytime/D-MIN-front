import { useCssClassNames } from "../../styles/StyleScope.jsx";
function Stats({
  items,
  className = ''
}) {
  const cx = useCssClassNames([]);
  return <div className={cx(`stats ${className}`)}>
      {items.map(s => <div className={cx("stat")} key={s.label}>
          <div className={cx("stat-label")}>{s.label}</div>
          <div className={cx(`stat-value ${s.tone ? `c-${s.tone}` : ''}`)}>{s.value}</div>
          {s.sub && <div className={cx("stat-sub")}>{s.sub}</div>}
        </div>)}
    </div>;
}
export default Stats;
