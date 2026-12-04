import Badge from "./Badge.jsx";
import { ROLE_LABELS, accountTime } from "../../api/accounts.js";
import CheckItem from "./CheckItem.jsx";
import { Button, Icon } from "@blueprintjs/core";
import { withStyles, useCssClassNames } from "../../styles/StyleScope.jsx";
import styles from "./admin.module.css";
function AccountPanel({
  account,
  lastChange,
  open,
  update
}) {
  const cx = useCssClassNames([styles]);
  const pending = account.status === 'pending';
  const scheduler = account.role === 'scheduler';
  const requested = pending || account.status === 'rejected';
  return <section id="am-inspector" className={cx(`am-detail ${pending ? '' : 'am-directory-detail'}`)} aria-label="선택 계정 상세">
    <header><h2>{requested ? '신청 상세' : '계정 상세'}</h2><Badge status={account.status} /></header>
    <div className={cx("am-identity")}><h3>{account.name}</h3><span>{account.id}</span></div>
    <dl className={cx("am-fields am-scope-fields")} aria-label="역할과 운영 담당 범위"><div><dt>{requested ? '요청 역할' : '현재 역할'}</dt><dd>{ROLE_LABELS[account.role]}</dd></div><div><dt>담당 부두, 팀</dt><dd>{account.team}</dd></div></dl>
    <dl className={cx("am-fields")}><div><dt>회사 메일</dt><dd>{account.email}</dd></div><div><dt>{requested ? '신청 일시' : '승인 일시'}</dt><dd>{accountTime(requested ? account.requestedAt : account.approvedAt || account.requestedAt)}</dd></div>{!requested && <div><dt>최근 로그인</dt><dd>{account.lastLoginAt ? accountTime(account.lastLoginAt) : '로그인 기록 없음'}</dd></div>}</dl>
    {pending ? <div className={cx("am-review")}><h4>승인 전 확인</h4><CheckItem label="사번, 소속, 담당 부두" checked={account.identityChecked} onChange={value => update(account.id, 'check', {
        identityChecked: value
      })} />{scheduler ? <CheckItem label="팀장 승인" checked={account.managerApproved} onChange={value => update(account.id, 'check', {
        managerApproved: value
      })} /> : <div className={cx("am-check")}><span>팀장 승인</span><span>해당 없음</span></div>}<div className={cx("am-detail-actions")}><Button text="반려하기" onClick={e => open('reject', account, e.currentTarget)} /><Button className={cx("am-primary")} disabled={!account.identityChecked || scheduler && !account.managerApproved} text="승인하기" onClick={e => open('approve', account, e.currentTarget)} /></div></div> : account.status === 'rejected' ? <div className={cx("am-detail-section")}><h4>반려 사유</h4><p className={cx("am-reason")}>{account.reason}</p></div> : <>
      <div className={cx("am-detail-section")}><header><h4>권한 및 접근 범위</h4><button type="button" onClick={e => open('role', account, e.currentTarget)}><Icon icon="edit" size={14} />변경</button></header><ul>{(scheduler ? ['접안 계획 작성 및 조건 설정', '최적화 후보 비교, 일정 확정', '확정 통보 메일 작성'] : ['확정된 접안 일정 조회', '담당 부두 일정 확인']).map(item => <li key={item}>{item}</li>)}</ul></div>
      <div className={cx("am-detail-section am-audit")}><h4>최근 변경</h4>{lastChange ? <><b>{lastChange.action}</b><span>{lastChange.who}</span><time>{accountTime(lastChange.at)}</time></> : <p className={cx("am-no-history")}>없음</p>}</div>
      <footer className={cx("am-detail-actions")}><Button className={cx(account.status === 'active' ? 'am-deactivate' : '')} text={account.status === 'active' ? '계정 비활성화' : '계정 활성화'} onClick={e => open('toggle', account, e.currentTarget)} /></footer>
    </>}
  </section>;
}
export default withStyles(AccountPanel, [styles]);
