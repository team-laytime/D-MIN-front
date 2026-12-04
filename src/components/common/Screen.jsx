import { itemOf } from "../../stores/workspace.js";
import Steps from "./Steps.jsx";
import { useCssClassNames } from "../../styles/StyleScope.jsx";
function Screen({
  tab,
  title,
  desc,
  step,
  actions,
  bodyClass = '',
  children
}) {
  const cx = useCssClassNames([]);
  const item = itemOf(tab);
  return <div className={cx("screen")}>
      <div className={cx("screen-head")}>
        <div>
          <h1 className={cx("screen-title")}>{title ?? item?.label}</h1>
        </div>
        {desc && <p className={cx("screen-desc")}>{desc}</p>}
        {step && <Steps now={step} />}
        {actions && <div className={cx("screen-actions")}>{actions}</div>}
      </div>
      <div className={cx(`screen-body ${bodyClass}`)}>{children}</div>
    </div>;
}
export default Screen;
