import styled from "@emotion/styled";
import { Icon } from "@blueprintjs/core";
function Pagination({
  currentPage,
  maxPage,
  setPage
}) {
  if (maxPage <= 1) return null;
  return <AdminPagination className={"am-pagination"}><nav aria-label="페이지 이동"><button type="button" aria-label="이전 페이지" disabled={currentPage === 1} onClick={() => setPage(currentPage - 1)}><Icon icon="chevron-left" size={16} /></button>{Array.from({
        length: maxPage
      }, (_, i) => i + 1).filter(n => n === 1 || n === maxPage || Math.abs(n - currentPage) <= 1).map((n, i, list) => <span key={n}>{i > 0 && n - list[i - 1] > 1 && <span>…</span>}<button type="button" aria-label={`${n}페이지`} aria-current={currentPage === n ? 'page' : undefined} onClick={() => setPage(n)}>{n}</button></span>)}<button type="button" aria-label="다음 페이지" disabled={currentPage === maxPage} onClick={() => setPage(currentPage + 1)}><Icon icon="chevron-right" size={16} /></button></nav></AdminPagination>;
}
export default Pagination;
const AdminPagination = styled.footer`
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: var(--am-s4);
  min-height: 56px;
  padding: 8px 16px;
  color: var(--am-sub);
  font-size: calc(12px * var(--fs));

  & nav {
    display: flex;
    align-items: center;
    gap: 4px;
  }
  & nav > span {
    display: flex;
    align-items: center;
    gap: 4px;
  }
  & button {
    width: 36px;
    height: 36px;
    border: 0;
    background: transparent;
    border-radius: var(--am-radius);
    color: var(--am-body);
  }
  & button[aria-current] {
    background: var(--am-selected);
    color: var(--am-red);
    font-weight: 700;
  }
  & button:disabled {
    opacity: 0.45;
    cursor: default;
  }
  @media (max-width: 700px) {
    & {
      padding: 8px 12px;
      gap: 4px;
    }
  }
  @media (max-width: 700px) {
    & button {
      width: 32px;
    }
  }
  & {
    justify-content: flex-end;
    border-top: 1px solid var(--line);
  }
  & button[aria-current] {
    color: var(--sk-red);
    background: var(--accent-wash);
  }
`;
