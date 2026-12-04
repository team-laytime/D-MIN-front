import ownedStyles from "./operations.module.css";
import { useState } from "react";
import { Icon } from "@blueprintjs/core";
import { useCssClassNames, withStyles } from "../../styles/StyleScope.jsx";
function Group({
  label,
  count,
  children,
  open: open0 = true
}) {
  const cx = useCssClassNames([ownedStyles]);
  const [open, setOpen] = useState(open0);
  return <section className={cx("sp-group")}>
      <button type="button" className={cx("sp-group-head")} onClick={() => setOpen(!open)} aria-expanded={open}>
        <Icon icon={open ? 'chevron-down' : 'chevron-right'} size={12} /><span>{label}</span><span className={cx("sp-count num")}>{count}</span>
      </button>
      {open && <div className={cx("sp-group-body")}>{children}</div>}
    </section>;
}

/** 72시간 막대. g0 = 시간축 왼쪽 끝 */
export default withStyles(Group, [ownedStyles]);
