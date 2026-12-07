import AdminFields from "./primitives/AdminFields.jsx";
import styled from "@emotion/styled";
import { useRef, useState } from "react";
import { Dialog, Button } from "@blueprintjs/core";
import { ROLE_LABELS, teamsOf } from "../../api/accounts.js";
function AccountDialog({
  isOpen,
  kind,
  account,
  error,
  onClose,
  onClosed,
  onSubmit
}) {
  const formRef = useRef(null);
  const [notify, setNotify] = useState(true);
  const [reasonType, setReasonType] = useState('소속, 담당 부두 확인 불가');
  const [reason, setReason] = useState('');
  const [role, setRole] = useState(account.role);
  const [team, setTeam] = useState(account.team);
  const [managerApproved, setManagerApproved] = useState(account.managerApproved);
  const heading = kind === 'approve' ? '계정을 승인할까요?' : kind === 'reject' ? '계정 신청 반려' : kind === 'role' ? '계정 권한 변경' : `계정을 ${account.status === 'active' ? '비활성화' : '활성화'}할까요?`;
  const action = kind === 'approve' ? '승인하기' : kind === 'reject' ? '반려하기' : kind === 'role' ? '변경하기' : account.status === 'active' ? '비활성화' : '활성화';
  const reasonValue = reasonType === '직접 입력' ? reason.trim() : [reasonType, reason.trim()].filter(Boolean).join(': ');
  const checked = account.identityChecked && (account.role !== 'scheduler' || account.managerApproved);
  return <DminAdminDialog isOpen={isOpen} shouldReturnFocusOnClose={false} onClose={onClose} onClosed={onClosed} onOpened={() => formRef.current?.querySelector('select, textarea, button:not([disabled])')?.focus()} title={heading} className={"dmin-admin-dialog"} aria-label={heading}>
    <form ref={formRef} onSubmit={e => {
      e.preventDefault();
      if (!isOpen) return;
      const options = kind === 'reject' ? {
        notify,
        reason: reasonValue
      } : kind === 'approve' ? {
        notify
      } : kind === 'role' ? {
        role,
        team,
        managerApproved
      } : {};
      onSubmit(options);
    }}>
      <AdminDialogBody className={"am-dialog-body"}>
        <AdminDialogAccount className={"am-dialog-account"}><div><b>{account.name}</b><small>{account.id}</small></div><AdminFields className={"am-fields"}><div><dt>{['approve', 'reject'].includes(kind) ? '요청 역할' : '현재 역할'}</dt><dd>{ROLE_LABELS[account.role]}</dd></div><div><dt>담당 부두, 팀</dt><dd>{account.team}</dd></div></AdminFields></AdminDialogAccount>
        {kind === 'approve' && !checked && <AdminError className={"am-error"}>신청 상세에서 사번, 소속, 담당 부두{account.role === 'scheduler' ? '와 팀장 승인' : ''}을 확인해 주세요.</AdminError>}
        {kind === 'reject' && <AdminFormLabel className={"am-form-label"}><label htmlFor="am-reject-category">반려 사유 *</label><select id="am-reject-category" autoFocus value={reasonType} onChange={e => setReasonType(e.target.value)}>{['소속, 담당 부두 확인 불가', '사번, 회사 메일 확인 불가', '팀장 승인 미확인', '직접 입력'].map(r => <option key={r}>{r}</option>)}</select><AdminSrOnly className={"am-sr-only"} htmlFor="am-reject-detail">상세 반려 사유</AdminSrOnly><textarea id="am-reject-detail" aria-describedby="am-reason-count" aria-label="상세 반려 사유" placeholder="상세 사유를 입력해 주세요." maxLength={reasonType === '직접 입력' ? 300 : 298 - reasonType.length} value={reason} onChange={e => setReason(e.target.value)} required={reasonType === '직접 입력'} /><AdminCharCount id="am-reason-count" className={"am-char-count"}>기록되는 사유 {reasonValue.length} / 300</AdminCharCount></AdminFormLabel>}
        {kind === 'role' && <><AdminFormLabelLabel className={"am-form-label"}>역할<select autoFocus value={role} onChange={e => {
              const next = e.target.value;
              setRole(next);
              setTeam(teamsOf(next)[0]);
              setManagerApproved(false);
            }}>{Object.entries(ROLE_LABELS).map(([id, label]) => <option key={id} value={id}>{label}</option>)}</select></AdminFormLabelLabel><AdminFormLabelLabel className={"am-form-label"}>담당 부두, 팀<select value={team} onChange={e => setTeam(e.target.value)}>{teamsOf(role).map(t => <option key={t}>{t}</option>)}</select></AdminFormLabelLabel>{role === 'scheduler' && <AdminNotify className={"am-notify"}><input type="checkbox" checked={managerApproved} onChange={e => setManagerApproved(e.target.checked)} />팀장 승인 확인</AdminNotify>}</>}
        {['approve', 'reject'].includes(kind) && <AdminNotify className={"am-notify"}><input type="checkbox" checked={notify} onChange={e => setNotify(e.target.checked)} />처리 결과 메일로 안내</AdminNotify>}
{error && <AdminError className={"am-error"} role="alert">{error}</AdminError>}
      </AdminDialogBody><AdminDialogActions className={"am-dialog-actions"}><Button type="button" text="취소" onClick={onClose} /><Button type="submit" className={kind === 'reject' ? 'am-danger' : 'am-primary'} text={action} disabled={!isOpen || kind === 'approve' && !checked || kind === 'role' && role === 'scheduler' && !managerApproved} /></AdminDialogActions>
    </form>
  </DminAdminDialog>;
}
export default AccountDialog;
const DminAdminDialog = styled(Dialog)`
  /* 11-25 우리 화면(theme.css) 변수에 맞춘다: 다크/라이트를 같이 따르고 강조색은 주황 */
  --am-ink: var(--fg);
  --am-body: var(--fg);
  --am-sub: var(--fg-2);
  --am-line: var(--line-2);
  --am-soft: var(--bg-3);
  --am-bg: var(--bg-1);
  --am-red: var(--accent);
  --am-selected: var(--accent-wash);
  --am-green: var(--green);
  --am-amber: var(--amber);
  --am-danger: var(--red);
  --am-focus: var(--accent);
  --am-card: var(--bg-2);
  --am-row: var(--line);
  --am-s1: 4px;
  --am-s2: 8px;
  --am-s3: 12px;
  --am-s4: 16px;
  --am-s6: 24px;
  --am-s8: 32px;
  --am-radius: 3px;
  color: var(--am-ink);
  font: calc(14px * var(--fs))/1.5 var(--sans);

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
  & .bp6-button {
    min-height: 40px;
    padding: 8px 14px;
    background: var(--am-card);
    color: var(--am-body);
    border: 1px solid var(--am-line);
    border-radius: var(--am-radius);
    box-shadow: none;
    font: 550 calc(14px * var(--fs)) var(--sans);
  }
  .bp6-dark & .bp6-button {
    min-height: 40px;
    padding: 8px 14px;
    background: var(--am-card);
    color: var(--am-body);
    border: 1px solid var(--am-line);
    border-radius: var(--am-radius);
    box-shadow: none;
    font: 550 calc(14px * var(--fs)) var(--sans);
  }
  & .bp6-button:hover {
    background: var(--am-soft);
  }
  & .bp6-button.am-primary {
    color: #fff;
    background: var(--am-red);
    border-color: var(--am-red);
  }
  .bp6-dark & .bp6-button.am-primary {
    color: #fff;
    background: var(--am-red);
    border-color: var(--am-red);
  }
  & .bp6-button.am-danger {
    color: #fff;
    background: var(--am-danger);
    border-color: var(--am-danger);
  }
  .bp6-dark & .bp6-button.am-danger {
    color: #fff;
    background: var(--am-danger);
    border-color: var(--am-danger);
  }
  & .bp6-button:disabled {
    opacity: 0.5;
    cursor: not-allowed;
  }
  & .bp6-button .bp6-icon {
    color: inherit !important;
  }
  &.bp6-dialog {
    width: 560px;
    max-width: calc(100vw - 32px);
    padding: 0;
    margin: 32px 0;
    background: var(--am-card);
    color: var(--am-ink);
    border: 1px solid var(--am-line);
    border-radius: 6px;
    overflow: hidden;
    box-shadow: 0 16px 48px rgba(0, 0, 0, 0.35);
  }
  & .bp6-dialog-header {
    min-height: 64px;
    margin: 0;
    padding: 20px 24px 0;
    background: var(--am-card);
    box-shadow: none;
  }
  & .bp6-heading {
    font: 650 calc(20px * var(--fs))/1.4 var(--sans);
    color: var(--am-ink);
  }
  & .bp6-dialog-close-button {
    min-height: 32px;
    width: 32px;
    padding: 4px;
    border: 0;
  }
  .bp6-dark & .bp6-dialog-close-button {
    min-height: 32px;
    width: 32px;
    padding: 4px;
    border: 0;
  }
  & .am-form-label select {
    max-width: none;
    width: 100%;
    font-weight: 400;
  }
  & button:focus-visible {
    outline: 2px solid var(--am-focus);
    outline-offset: 3px;
  }
  & input:focus-visible {
    outline: 2px solid var(--am-focus);
    outline-offset: 3px;
  }
  & select:focus-visible {
    outline: 2px solid var(--am-focus);
    outline-offset: 3px;
  }
  & textarea:focus-visible {
    outline: 2px solid var(--am-focus);
    outline-offset: 3px;
  }
  @media (max-width: 700px) {
    & .bp6-dialog-header {
      padding-left: 20px;
      padding-right: 20px;
    }
  }
  & .bp6-button.am-deactivate {
    color: var(--am-danger);
    background: var(--am-card);
    border-color: color-mix(in srgb, var(--red) 45%, transparent);
  }
  .bp6-dark & .bp6-button.am-deactivate {
    color: var(--am-danger);
    background: var(--am-card);
    border-color: color-mix(in srgb, var(--red) 45%, transparent);
  }
  & select {
    color-scheme: dark;
  }
  & textarea {
    color-scheme: dark;
  }
  html:root[data-theme='light'] & select {
    color-scheme: light;
  }
  html:root[data-theme='light'] & textarea {
    color-scheme: light;
  }
  & {
    --sk-red: #ea002c;
    --sk-orange: #f47725;
    --bg-1: #f3f4f6;
    --bg-2: #ffffff;
    --bg-3: #f6f7f9;
    --bg-4: #eef0f3;
    --input-bg: #ffffff;
    --line: #eceef1;
    --line-2: #dcdfe4;
    --line-3: #b8bec7;
    --fg: #1d1d1f;
    --fg-2: #5b6270;
    --fg-3: #8a909a;
    --accent: var(--sk-red);
    --accent-wash: rgba(234, 0, 44, 0.06);
    --green: #0f7f50;
    --green-wash: rgba(15, 127, 80, 0.08);
    --amber: #b45309;
    --red: #c4122f;
    --red-wash: rgba(196, 18, 47, 0.07);
    color-scheme: light;
  }
  & select {
    color-scheme: light;
  }
  & textarea {
    color-scheme: light;
  }
  & .bp6-button.am-primary {
    background: linear-gradient(90deg, var(--sk-red), var(--sk-orange));
    border: 0;
    color: #fff;
  }
  .bp6-dark & .bp6-button.am-primary {
    background: linear-gradient(90deg, var(--sk-red), var(--sk-orange));
    border: 0;
    color: #fff;
  }
  & .bp6-button.am-primary:hover {
    filter: brightness(1.05);
  }
  & .bp6-button {
    background: #fff;
    color: var(--fg);
    border-color: var(--line-2);
  }
  & button:focus-visible {
    outline-color: var(--sk-red);
  }
  & input:focus-visible {
    outline-color: var(--sk-red);
  }
  & select:focus-visible {
    outline-color: var(--sk-red);
  }
  & textarea:focus-visible {
    outline-color: var(--sk-red);
  }
  /* 12-07 전역 :root .bp6-button:not([class*='bp6-intent-']):hover(0,4,0)가 색 버튼 배경을 덮지 않게 우선순위를 올린다: 호버와 눌림은 &&(0,6,0), .bp6-dark &&(0,7,0), 비활성은 &&(0,5,0), .bp6-dark &&(0,6,0)로 모두 전역 0,4,0보다 높다.
     이 블록에서 그려지는 색 버튼만 넣음(대화상자: am-primary, am-danger) */
  && .bp6-button.am-primary:hover:not(:disabled) {
    background: linear-gradient(90deg, var(--sk-red), var(--sk-orange));
    color: #fff;
    filter: brightness(1.05);
  }
  .bp6-dark && .bp6-button.am-primary:hover:not(:disabled) {
    background: linear-gradient(90deg, var(--sk-red), var(--sk-orange));
    color: #fff;
    filter: brightness(1.05);
  }
  && .bp6-button.am-primary:active:not(:disabled) {
    background: linear-gradient(90deg, var(--sk-red), var(--sk-orange));
    color: #fff;
    filter: brightness(0.92);
  }
  .bp6-dark && .bp6-button.am-primary:active:not(:disabled) {
    background: linear-gradient(90deg, var(--sk-red), var(--sk-orange));
    color: #fff;
    filter: brightness(0.92);
  }
  && .bp6-button.am-primary:disabled {
    background: linear-gradient(90deg, var(--sk-red), var(--sk-orange));
    color: #fff;
    filter: none;
  }
  .bp6-dark && .bp6-button.am-primary:disabled {
    background: linear-gradient(90deg, var(--sk-red), var(--sk-orange));
    color: #fff;
    filter: none;
  }
  && .bp6-button.am-danger:hover:not(:disabled) {
    background: color-mix(in srgb, var(--am-danger) 88%, #000);
    border-color: color-mix(in srgb, var(--am-danger) 88%, #000);
    color: #fff;
  }
  .bp6-dark && .bp6-button.am-danger:hover:not(:disabled) {
    background: color-mix(in srgb, var(--am-danger) 88%, #000);
    border-color: color-mix(in srgb, var(--am-danger) 88%, #000);
    color: #fff;
  }
  && .bp6-button.am-danger:active:not(:disabled) {
    background: color-mix(in srgb, var(--am-danger) 78%, #000);
    border-color: color-mix(in srgb, var(--am-danger) 78%, #000);
    color: #fff;
  }
  .bp6-dark && .bp6-button.am-danger:active:not(:disabled) {
    background: color-mix(in srgb, var(--am-danger) 78%, #000);
    border-color: color-mix(in srgb, var(--am-danger) 78%, #000);
    color: #fff;
  }
  && .bp6-button.am-danger:disabled {
    background: var(--am-danger);
    color: #fff;
  }
  .bp6-dark && .bp6-button.am-danger:disabled {
    background: var(--am-danger);
    color: #fff;
  }
`;
const AdminDialogBody = styled.div`
  display: grid;
  gap: var(--am-s6);
  padding: var(--am-s6);

  & > p {
    margin: 0;
    color: var(--am-sub);
  }
  @media (max-width: 700px) {
    & {
      padding: 20px;
    }
  }
  & > .am-delivery-note {
    font-size: calc(12px * var(--fs));
  }
`;
const AdminDialogAccount = styled.div`
  padding: 16px;
  background: var(--am-soft);
  border: 1px solid var(--am-row);
  border-radius: var(--am-radius);

  & > div {
    display: flex;
    gap: var(--am-s3);
    align-items: center;
    margin-bottom: var(--am-s4);
  }
  & b {
    font-size: calc(16px * var(--fs));
    font-weight: 650;
  }
  & small {
    color: var(--am-sub);
    font-size: calc(12px * var(--fs));
  }
`;
const AdminError = styled.p`
  color: var(--am-danger) !important;
  background: var(--red-wash);
  border: 1px solid var(--red);
  border-radius: var(--am-radius);
  padding: 12px;
  font-size: calc(13px * var(--fs));
`;
const AdminFormLabel = styled.div`
  display: grid;
  gap: var(--am-s2);
  color: var(--am-ink);
  font-size: calc(14px * var(--fs));
  font-weight: 550;

  & textarea {
    min-height: 112px;
    resize: vertical;
    border: 1px solid var(--am-line);
    border-radius: var(--am-radius);
    padding: 12px;
    color: var(--am-ink);
    background: var(--am-card);
    font: 400 calc(14px * var(--fs))/1.5 var(--sans);
  }
`;
const AdminSrOnly = styled.label`
  position: absolute;
  width: 1px;
  height: 1px;
  padding: 0;
  overflow: hidden;
  clip-path: inset(50%);
  white-space: nowrap;
`;
const AdminCharCount = styled.small`
  font-size: calc(12px * var(--fs));
  font-weight: 400;
  text-align: right;
  color: var(--am-sub);
`;
const AdminFormLabelLabel = styled.label`
  display: grid;
  gap: var(--am-s2);
  color: var(--am-ink);
  font-size: calc(14px * var(--fs));
  font-weight: 550;

  & textarea {
    min-height: 112px;
    resize: vertical;
    border: 1px solid var(--am-line);
    border-radius: var(--am-radius);
    padding: 12px;
    color: var(--am-ink);
    background: var(--am-card);
    font: 400 calc(14px * var(--fs))/1.5 var(--sans);
  }
`;
const AdminNotify = styled.label`
  & input {
    width: 16px;
    height: 16px;
    accent-color: var(--am-red);
    margin: 0;
  }
  & {
    display: flex;
    align-items: center;
    gap: var(--am-s2);
    font-size: calc(13px * var(--fs));
    color: var(--am-sub);
  }
  & input {
    accent-color: var(--sk-red);
  }
`;
const AdminDialogActions = styled.footer`
  display: flex;
  justify-content: flex-end;
  gap: var(--am-s2);
  border-top: 1px solid var(--am-line);
  padding: 16px 24px 24px;

  & > .bp6-button:last-child {
    min-width: 120px;
  }
`;
