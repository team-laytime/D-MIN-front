import styled from "@emotion/styled";
import { Icon, Button } from "@blueprintjs/core";
import { ROLE_LABELS, teamsOf } from "../../api/accounts.js";
function FilterBar({
  disabled,
  view,
  query,
  setQuery,
  roleFilter,
  setRoleFilter,
  teamFilter,
  setTeamFilter,
  reset
}) {
  return <AdminFilters className={"am-filters"}><AdminSearch className={"am-search"}><Icon icon="search" size={16} /><input disabled={disabled} aria-label={view === 'history' ? '처리 이력 검색' : '이름, 사번, 회사 메일 검색'} placeholder={view === 'history' ? '이름, 사번, 처리 내용 검색' : '이름, 사번, 회사 메일 검색'} value={query} onChange={e => setQuery(e.target.value)} /></AdminSearch>{view !== 'history' && <><select disabled={disabled} aria-label="역할 필터" value={roleFilter} onChange={e => setRoleFilter(e.target.value)}><option value="">모든 역할</option>{Object.entries(ROLE_LABELS).map(([id, label]) => <option key={id} value={id}>{label}</option>)}</select><select disabled={disabled} aria-label="담당 부두, 팀 필터" value={teamFilter} onChange={e => setTeamFilter(e.target.value)}><option value="">모든 부두, 팀</option>{Object.keys(ROLE_LABELS).flatMap(teamsOf).map(t => <option key={t}>{t}</option>)}</select></>}{(query || roleFilter || teamFilter) && <AdminFilterResetWrap className={"am-filter-reset-wrap"}><Button disabled={disabled} className={"am-filter-reset"} text="초기화" onClick={reset} /></AdminFilterResetWrap>}</AdminFilters>;
}
export default FilterBar;
const AdminFilters = styled.div`
  display: flex;
  align-items: center;
  gap: var(--am-s2);
  padding: var(--am-s4);
  border-bottom: 1px solid var(--am-line);

  & select {
    min-height: 40px;
    padding: 0 28px 0 10px;
    max-width: 164px;
    border: 1px solid var(--am-line);
    border-radius: var(--am-radius);
    background: var(--am-card);
    color: var(--am-body);
    font: inherit;
  }
  @media (max-width: 1450px) {
    & {
      flex-wrap: wrap;
    }
  }
  @media (max-width: 1450px) {
    & select {
      flex: 1;
      max-width: none;
    }
  }
  @media (max-width: 700px) {
    & select {
      width: 45%;
      font-size: calc(12px * var(--fs));
    }
  }
  @media (max-width: 700px) {
    & {
      display: grid;
      grid-template-columns: minmax(0, 1fr);
    }
  }
  @media (max-width: 700px) {
    & select {
      width: 100%;
      font-size: calc(14px * var(--fs));
    }
  }
  & {
    padding: 12px 14px;
    background: var(--bg-2);
  }
  & select {
    height: 38px;
    min-height: 38px;
    background: var(--input-bg);
  }
`;
const AdminSearch = styled.label`
  flex: 1;
  min-width: 160px;
  display: flex;
  align-items: center;
  gap: var(--am-s2);
  height: 40px;
  padding: 0 12px;
  border: 1px solid var(--am-line);
  border-radius: var(--am-radius);
  color: var(--am-sub);
  background: var(--am-card);

  & input {
    width: 100%;
    min-width: 0;
    height: 100%;
    border: 0;
    outline: 0;
    color: var(--am-ink);
    background: transparent;
    font: inherit;
  }
  & input::placeholder {
    color: var(--am-sub);
    opacity: 1;
  }
  &:focus-within {
    outline: 2px solid var(--am-focus);
    outline-offset: 1px;
  }
  @media (max-width: 1450px) {
    & {
      flex-basis: 100%;
    }
  }
  & {
    height: 38px;
    min-height: 38px;
    background: var(--input-bg);
  }
`;
const AdminFilterResetWrap = styled.div`
  display: flex;
  justify-content: flex-end;

  @media (max-width: 700px) {
    & {
      width: 100%;
    }
  }
`;
