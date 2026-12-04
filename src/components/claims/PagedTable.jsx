import { useState } from "react";
import { PAGE } from "../../utils/views/ClaimDashboard.js";
import { Button } from "@blueprintjs/core";
import { withStyles, useCssClassNames } from "../../styles/StyleScope.jsx";
import styles from "./claims.module.css";
function PagedTable({
  head,
  rows,
  empty,
  className = ''
}) {
  const cx = useCssClassNames([styles]);
  const [page, setPage] = useState(0);
  const pages = Math.max(1, Math.ceil(rows.length / PAGE));
  const at = Math.min(page, pages - 1);
  const shown = rows.slice(at * PAGE, at * PAGE + PAGE);
  return <>
      <table className={cx(`dt dm-board dm-fixed ${className}`)}>
        <thead><tr>{head.map(([h, r]) => <th key={h} className={cx(r ? 'r' : '')}>{h}</th>)}</tr></thead>
        <tbody>
          {shown.map(row => row)}
          {Array.from({
          length: PAGE - shown.length
        }, (_, i) => <tr key={`pad${i}`} className={cx("dm-pad-row")} aria-hidden><td colSpan={head.length}>{!rows.length && i === 0 ? <span className={cx("faint")}>{empty}</span> : ''}</td></tr>)}
        </tbody>
      </table>
      <div className={cx("dm-pager")}>
        <span className={cx("faint tiny")}>{rows.length ? `${at * PAGE + 1}–${at * PAGE + shown.length} / ${rows.length}건` : '0건'}</span>
        <Button size="small" variant="minimal" icon="chevron-left" aria-label="이전 쪽" disabled={at === 0} onClick={() => setPage(at - 1)} />
        <span className={cx("tiny num")}>{at + 1} / {pages}</span>
        <Button size="small" variant="minimal" icon="chevron-right" aria-label="다음 쪽" disabled={at >= pages - 1} onClick={() => setPage(at + 1)} />
      </div>
    </>;
}
export default withStyles(PagedTable, [styles]);
