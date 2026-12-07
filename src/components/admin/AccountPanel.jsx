import AdminFields from "./primitives/AdminFields.jsx";
import styled from "@emotion/styled";
import Badge from "./Badge.jsx";
import { ROLE_LABELS, accountTime } from "../../api/accounts.js";
import CheckItem from "./CheckItem.jsx";
import { Button, Icon } from "@blueprintjs/core";
const SCOPE = {
  scheduler: ['접안 계획 작성 및 조건 설정', '최적화 후보 비교, 일정 확정', '확정 통보 메일 작성'],
  user: ['확정된 접안 일정 조회', '담당 부두 일정 확인'],
  payer: ['체선료 현황 조회', '청구 목록 · 청구 검토'],
  contract: ['계약 문서 등록', '추출값 검토']
};
function AccountPanel({
  account,
  lastChange,
  open,
  update
}) {
  const pending = account.status === 'pending';
  const scheduler = account.role === 'scheduler';
  const requested = pending || account.status === 'rejected';
  return <AdminDetail id="am-inspector" className={`am-detail ${pending ? '' : 'am-directory-detail'}`} aria-label="선택 계정 상세">
    <header><h2>{requested ? '신청 상세' : '계정 상세'}</h2><Badge status={account.status} /></header>
    <AdminIdentity className={"am-identity"}><h3>{account.name}</h3><span>{account.id}</span></AdminIdentity>
    <AdminFieldsAdminScopeFields className={"am-fields am-scope-fields"} aria-label="역할과 운영 담당 범위"><div><dt>{requested ? '요청 역할' : '현재 역할'}</dt><dd>{ROLE_LABELS[account.role]}</dd></div><div><dt>담당 부두, 팀</dt><dd>{account.team}</dd></div></AdminFieldsAdminScopeFields>
    <AdminFields className={"am-fields"}><div><dt>회사 메일</dt><dd>{account.email}</dd></div><div><dt>{requested ? '신청 일시' : '승인 일시'}</dt><dd>{accountTime(requested ? account.requestedAt : account.approvedAt || account.requestedAt)}</dd></div>{!requested && <div><dt>최근 로그인</dt><dd>{account.lastLoginAt ? accountTime(account.lastLoginAt) : '로그인 기록 없음'}</dd></div>}</AdminFields>
    {pending ? <AdminReview className={"am-review"}><h4>승인 전 확인</h4><CheckItem label="사번, 소속, 담당 부두" checked={account.identityChecked} onChange={value => update(account.id, 'check', {
        identityChecked: value
      })} />{scheduler ? <CheckItem label="팀장 승인" checked={account.managerApproved} onChange={value => update(account.id, 'check', {
        managerApproved: value
      })} /> : <AdminCheck className={"am-check"}><span>팀장 승인</span><span>해당 없음</span></AdminCheck>}<AdminDetailActions className={"am-detail-actions"}><Button text="반려하기" onClick={e => open('reject', account, e.currentTarget)} /><Button className={"am-primary"} disabled={!account.identityChecked || scheduler && !account.managerApproved} text="승인하기" onClick={e => open('approve', account, e.currentTarget)} /></AdminDetailActions></AdminReview> : account.status === 'rejected' ? <AdminDetailSection className={"am-detail-section"}><h4>반려 사유</h4><AdminReason className={"am-reason"}>{account.reason}</AdminReason></AdminDetailSection> : <>
      <AdminDetailSection className={"am-detail-section"}><header><h4>권한 및 접근 범위</h4><button type="button" onClick={e => open('role', account, e.currentTarget)}><Icon icon="edit" size={14} />변경</button></header><ul>{(SCOPE[account.role] ?? SCOPE.user).map(item => <li key={item}>{item}</li>)}</ul></AdminDetailSection>
      <AdminDetailSectionAdminAudit className={"am-detail-section am-audit"}><h4>최근 변경</h4>{lastChange ? <><b>{lastChange.action}</b><span>{lastChange.who}</span><time>{accountTime(lastChange.at)}</time></> : <AdminNoHistory className={"am-no-history"}>없음</AdminNoHistory>}</AdminDetailSectionAdminAudit>
      <AdminDetailActionsFooter className={"am-detail-actions"}><Button className={account.status === 'active' ? 'am-deactivate' : ''} text={account.status === 'active' ? '계정 비활성화' : '계정 활성화'} onClick={e => open('toggle', account, e.currentTarget)} /></AdminDetailActionsFooter>
    </>}
  </AdminDetail>;
}
export default AccountPanel;
const AdminDetail = styled.section`
  background: var(--am-card);
  border: 1px solid var(--am-line);
  border-radius: var(--am-radius);
  min-width: 0;

  & {
    padding: var(--am-s6);
  }
  & > header {
    display: flex;
    justify-content: space-between;
    align-items: center;
    gap: var(--am-s3);
    margin-bottom: var(--am-s6);
  }
  & h2 {
    font-size: calc(14px * var(--fs));
    font-weight: 650;
    margin: 0;
  }
  & h4 {
    margin: 0 0 var(--am-s4);
    font-size: calc(13px * var(--fs));
    font-weight: 650;
  }
  @media (max-width: 1450px) {
    & {
      padding: 20px;
    }
  }
  & {
    border: 0;
    border-radius: 0;
    background: transparent;
  }
  & {
    border-left: 1px solid var(--line-2);
    overflow: auto;
    padding: 0;
  }
  & > header {
    margin: 0;
    padding: 14px 20px;
    border-bottom: 1px solid var(--line-2);
  }
  & h2 {
    font-size: calc(13px * var(--fs));
    color: var(--fg-2);
    font-weight: 600;
  }
  & .am-fields {
    gap: 0;
    margin: 0 20px;
    border: 1px solid var(--line-2);
  }
  & .am-fields + .am-fields {
    margin-top: 12px;
  }
  & .am-fields > div {
    grid-template-columns: 38% minmax(0, 1fr);
    gap: 0;
    align-items: stretch;
    border-bottom: 1px solid var(--line);
  }
  & .am-fields > div:last-child {
    border-bottom: 0;
  }
  & .am-fields dt {
    display: flex;
    align-items: center;
    padding: 9px 12px;
    background: var(--bg-3);
    border-right: 1px solid var(--line);
    color: var(--fg-2);
    font-size: calc(12.5px * var(--fs));
  }
  & .am-fields dd {
    display: flex;
    align-items: center;
    padding: 9px 12px;
    font-size: calc(13.5px * var(--fs));
  }
  & > .am-detail-actions {
    margin: 16px 0 20px;
  }
  & footer.am-detail-actions {
    margin: 16px 0 20px;
  }
  & > footer.am-detail-actions {
    margin: 16px 20px 20px;
  }
`;
const AdminIdentity = styled.div`
  margin-bottom: var(--am-s6);

  & h3 {
    font-size: calc(22px * var(--fs));
    font-weight: 650;
    letter-spacing: -0.03em;
    margin: 0 0 4px;
  }
  & > span {
    font-size: calc(13px * var(--fs));
    color: var(--am-sub);
    font-variant-numeric: tabular-nums;
  }
  & {
    margin: 0;
    padding: 18px 20px 14px;
  }
  & h3 {
    font-size: calc(20px * var(--fs));
  }
`;
const AdminFieldsAdminScopeFields = styled.dl`
  display: grid;
  gap: var(--am-s3);
  margin: 0;

  & > div {
    display: grid;
    grid-template-columns: 92px minmax(0, 1fr);
    gap: var(--am-s3);
    align-items: baseline;
  }
  & dt {
    color: var(--am-sub);
    font-size: calc(12px * var(--fs));
  }
  & dd {
    font-size: calc(14px * var(--fs));
    font-weight: 500;
    color: var(--am-ink);
    margin: 0;
    overflow-wrap: anywhere;
  }
  & {
    margin: 0 0 20px;
    padding: 16px 0;
    border-top: 1px solid var(--am-line);
    border-bottom: 1px solid var(--am-line);
  }
  & dd {
    font-weight: 600;
  }
  & {
    padding: 0;
    border-top: 0;
    border-bottom: 0;
  }
`;
const AdminReview = styled.div`
  margin-top: var(--am-s6);
  padding-top: var(--am-s6);
  border-top: 1px solid var(--am-line);

  & {
    margin: 16px 20px 0;
    padding-top: 16px;
  }
  & .am-detail-actions {
    margin: 16px 0 20px;
  }
  & .am-detail-actions {
    margin-bottom: 20px;
  }
`;
const AdminCheck = styled.div`
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: var(--am-s2);
  min-height: 40px;
  font-size: calc(13px * var(--fs));

  & > span:first-child {
    display: flex;
    align-items: center;
    gap: var(--am-s2);
  }
  & > span:last-child {
    font-size: calc(12px * var(--fs));
    flex: none;
  }
  & input {
    width: 16px;
    height: 16px;
    accent-color: var(--am-red);
    margin: 0;
  }
  & {
    padding: 0 2px;
  }
  & input {
    accent-color: var(--sk-red);
  }
`;
const AdminDetailActions = styled.div`
  display: flex;
  gap: var(--am-s2);
  margin-top: var(--am-s6);

  & > .bp6-button {
    flex: 1;
  }
`;
const AdminDetailSection = styled.div`
  margin-top: var(--am-s6);
  padding-top: var(--am-s6);
  border-top: 1px solid var(--am-line);

  & > header {
    display: flex;
    justify-content: space-between;
    align-items: start;
  }
  & > header button {
    display: inline-flex;
    align-items: center;
    gap: 6px;
    padding: 0;
    border: 0;
    color: var(--am-red);
    background: transparent;
    font-size: calc(13px * var(--fs));
    min-height: 24px;
  }
  & strong {
    display: block;
    color: var(--am-body);
    font-size: calc(14px * var(--fs));
    font-weight: 550;
  }
  & ul {
    padding-left: 18px;
    margin: 10px 0 0;
    color: var(--am-sub);
    font-size: calc(13px * var(--fs));
  }
  & li + li {
    margin-top: 6px;
  }
  & ul {
    color: var(--fg);
  }
  & {
    margin: 16px 20px 0;
    padding-top: 16px;
  }
  & > header button {
    color: var(--sk-red);
  }
`;
const AdminReason = styled.p`
  margin: 0;
  font-size: calc(14px * var(--fs));
  white-space: pre-wrap;
  overflow-wrap: anywhere;
`;
const AdminDetailSectionAdminAudit = styled.div`
  margin-top: var(--am-s6);
  padding-top: var(--am-s6);
  border-top: 1px solid var(--am-line);

  & > header {
    display: flex;
    justify-content: space-between;
    align-items: start;
  }
  & > header button {
    display: inline-flex;
    align-items: center;
    gap: 6px;
    padding: 0;
    border: 0;
    color: var(--am-red);
    background: transparent;
    font-size: calc(13px * var(--fs));
    min-height: 24px;
  }
  & strong {
    display: block;
    color: var(--am-body);
    font-size: calc(14px * var(--fs));
    font-weight: 550;
  }
  & b {
    display: block;
    color: var(--am-body);
    font-size: calc(14px * var(--fs));
    font-weight: 550;
  }
  & ul {
    padding-left: 18px;
    margin: 10px 0 0;
    color: var(--am-sub);
    font-size: calc(13px * var(--fs));
  }
  & li + li {
    margin-top: 6px;
  }
  & > span {
    display: block;
    font-size: calc(12px * var(--fs));
    color: var(--am-sub);
    margin-top: 4px;
  }
  & time {
    display: block;
    font-size: calc(12px * var(--fs));
    color: var(--am-sub);
    margin-top: 4px;
  }
  & ul {
    color: var(--fg);
  }
  & {
    margin: 16px 20px 0;
    padding-top: 16px;
  }
  & > header button {
    color: var(--sk-red);
  }
`;
const AdminNoHistory = styled.p`
  margin: 12px 0 0;
  color: var(--am-sub);
  font-size: calc(12px * var(--fs));
  line-height: 1.6;

  & {
    margin: 0;
    font-size: calc(13px * var(--fs));
  }
`;
const AdminDetailActionsFooter = styled.footer`
  display: flex;
  gap: var(--am-s2);
  margin-top: var(--am-s6);

  & > .bp6-button {
    flex: 1;
  }
`;
