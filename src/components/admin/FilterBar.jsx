import { Icon, Button } from "@blueprintjs/core";
import { ROLE_LABELS, TEAMS, SCHEDULER_TEAM } from "../../api/accounts.js";
import { withStyles, useCssClassNames } from "../../styles/StyleScope.jsx";
import styles from "./admin.module.css";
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
  const cx = useCssClassNames([styles]);
  return <div className={cx("am-filters")}><label className={cx("am-search")}><Icon icon="search" size={16} /><input disabled={disabled} aria-label={view === 'history' ? '처리 이력 검색' : '이름, 사번, 회사 메일 검색'} placeholder={view === 'history' ? '이름, 사번, 처리 내용 검색' : '이름, 사번, 회사 메일 검색'} value={query} onChange={e => setQuery(e.target.value)} /></label>{view !== 'history' && <><select disabled={disabled} aria-label="역할 필터" value={roleFilter} onChange={e => setRoleFilter(e.target.value)}><option value="">모든 역할</option>{Object.entries(ROLE_LABELS).map(([id, label]) => <option key={id} value={id}>{label}</option>)}</select><select disabled={disabled} aria-label="담당 부두, 팀 필터" value={teamFilter} onChange={e => setTeamFilter(e.target.value)}><option value="">모든 부두, 팀</option>{[...TEAMS, SCHEDULER_TEAM].map(t => <option key={t}>{t}</option>)}</select></>}{(query || roleFilter || teamFilter) && <div className={cx("am-filter-reset-wrap")}><Button disabled={disabled} className={cx("am-filter-reset")} text="초기화" onClick={reset} /></div>}</div>;
}
export default withStyles(FilterBar, [styles]);
