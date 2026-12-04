import ownedStyles from "../planning/planning.module.css";
import { useCssClassNames, withStyles } from "../../styles/StyleScope.jsx";
function FixList({
  title,
  note,
  items,
  tone,
  empty
}) {
  const cx = useCssClassNames([ownedStyles]);
  return <div className={cx(`fix-list ${tone}`)}>
      <div className={cx("fix-list-h")}><b>{title}</b> <span className={cx("num")}>{items ? `${items.length}건` : '기록 없음'}</span>{note && items?.length > 0 && <span className={cx("tiny muted")}> · {note}</span>}</div>
      {items?.length ? <ul>{items.map((r, i) => <li key={i}>{r}</li>)}</ul> : items && <p className={cx("tiny muted")}>{empty}</p>}
    </div>;
}
export default withStyles(FixList, [ownedStyles]);
