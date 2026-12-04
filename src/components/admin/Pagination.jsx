import { Icon } from "@blueprintjs/core";
import { withStyles, useCssClassNames } from "../../styles/StyleScope.jsx";
import styles from "./admin.module.css";
function Pagination({
  currentPage,
  maxPage,
  setPage
}) {
  const cx = useCssClassNames([styles]);
  if (maxPage <= 1) return null;
  return <footer className={cx("am-pagination")}><nav aria-label="페이지 이동"><button type="button" aria-label="이전 페이지" disabled={currentPage === 1} onClick={() => setPage(currentPage - 1)}><Icon icon="chevron-left" size={16} /></button>{Array.from({
        length: maxPage
      }, (_, i) => i + 1).filter(n => n === 1 || n === maxPage || Math.abs(n - currentPage) <= 1).map((n, i, list) => <span key={n}>{i > 0 && n - list[i - 1] > 1 && <span>…</span>}<button type="button" aria-label={`${n}페이지`} aria-current={currentPage === n ? 'page' : undefined} onClick={() => setPage(n)}>{n}</button></span>)}<button type="button" aria-label="다음 페이지" disabled={currentPage === maxPage} onClick={() => setPage(currentPage + 1)}><Icon icon="chevron-right" size={16} /></button></nav></footer>;
}
export default withStyles(Pagination, [styles]);
