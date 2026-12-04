import Badge from "./Badge.jsx";
import { ROLE_LABELS } from "../../api/accounts.js";
import { Icon } from "@blueprintjs/core";
import { withStyles, useCssClassNames } from "../../styles/StyleScope.jsx";
import styles from "./admin.module.css";
function MobileAccountList({
  accounts,
  selectedId,
  selectAccount,
  emptyText
}) {
  const cx = useCssClassNames([styles]);
  if (!accounts.length) return <div className={cx("am-empty")} role="status">{emptyText}</div>;
  return <div className={cx("am-mobile-list")} aria-label="계정 목록">{accounts.map(account => <button type="button" className={cx(`am-mobile-row am-row-select ${account.id === selectedId ? 'selected' : ''}`)} key={account.id} aria-haspopup="dialog" aria-label={`${account.name} ${account.id} 계정 상세`} onClick={e => selectAccount(account, e.currentTarget)}><div><b>{account.name}</b><small>{account.id}</small></div><Badge status={account.status} /><p>{ROLE_LABELS[account.role]}<span>{account.team}</span></p>{account.role === 'scheduler' && account.status === 'pending' && !account.managerApproved && <small className={cx("am-awaiting")}>팀장 승인 필요</small>}<Icon icon="chevron-right" size={14} /></button>)}</div>;
}
export default withStyles(MobileAccountList, [styles]);
