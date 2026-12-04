import { useRef, useState } from "react";
import { Dialog, Button } from "@blueprintjs/core";
import { ROLE_LABELS, SCHEDULER_TEAM, TEAMS } from "../../api/accounts.js";
import { withStyles, useCssClassNames } from "../../styles/StyleScope.jsx";
import styles from "./admin.module.css";
function AccountDialog({
  isOpen,
  kind,
  account,
  error,
  onClose,
  onClosed,
  onSubmit
}) {
  const cx = useCssClassNames([styles]);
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
  return <Dialog isOpen={isOpen} shouldReturnFocusOnClose={false} onClose={onClose} onClosed={onClosed} onOpened={() => formRef.current?.querySelector('select, textarea, button:not([disabled])')?.focus()} title={heading} className={cx("dmin-admin-dialog")} aria-label={heading}>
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
      <div className={cx("am-dialog-body")}>
        <div className={cx("am-dialog-account")}><div><b>{account.name}</b><small>{account.id}</small></div><dl className={cx("am-fields")}><div><dt>{['approve', 'reject'].includes(kind) ? '요청 역할' : '현재 역할'}</dt><dd>{ROLE_LABELS[account.role]}</dd></div><div><dt>담당 부두, 팀</dt><dd>{account.team}</dd></div></dl></div>
        {kind === 'approve' && !checked && <p className={cx("am-error")}>신청 상세에서 사번, 소속, 담당 부두{account.role === 'scheduler' ? '와 팀장 승인' : ''}을 확인해 주세요.</p>}
        {kind === 'reject' && <div className={cx("am-form-label")}><label htmlFor="am-reject-category">반려 사유 *</label><select id="am-reject-category" autoFocus value={reasonType} onChange={e => setReasonType(e.target.value)}>{['소속, 담당 부두 확인 불가', '사번, 회사 메일 확인 불가', '팀장 승인 미확인', '직접 입력'].map(r => <option key={r}>{r}</option>)}</select><label className={cx("am-sr-only")} htmlFor="am-reject-detail">상세 반려 사유</label><textarea id="am-reject-detail" aria-describedby="am-reason-count" aria-label="상세 반려 사유" placeholder="상세 사유를 입력해 주세요." maxLength={reasonType === '직접 입력' ? 300 : 298 - reasonType.length} value={reason} onChange={e => setReason(e.target.value)} required={reasonType === '직접 입력'} /><small id="am-reason-count" className={cx("am-char-count")}>기록되는 사유 {reasonValue.length} / 300</small></div>}
        {kind === 'role' && <><label className={cx("am-form-label")}>역할<select autoFocus value={role} onChange={e => {
              const next = e.target.value;
              setRole(next);
              setTeam(next === 'scheduler' ? SCHEDULER_TEAM : TEAMS[0]);
              setManagerApproved(false);
            }}>{Object.entries(ROLE_LABELS).map(([id, label]) => <option key={id} value={id}>{label}</option>)}</select></label><label className={cx("am-form-label")}>담당 부두, 팀<select value={team} onChange={e => setTeam(e.target.value)}>{(role === 'scheduler' ? [SCHEDULER_TEAM] : TEAMS).map(t => <option key={t}>{t}</option>)}</select></label>{role === 'scheduler' && <label className={cx("am-notify")}><input type="checkbox" checked={managerApproved} onChange={e => setManagerApproved(e.target.checked)} />팀장 승인 확인</label>}</>}
        {['approve', 'reject'].includes(kind) && <label className={cx("am-notify")}><input type="checkbox" checked={notify} onChange={e => setNotify(e.target.checked)} />처리 결과 메일로 안내</label>}
{error && <p className={cx("am-error")} role="alert">{error}</p>}
      </div><footer className={cx("am-dialog-actions")}><Button type="button" text="취소" onClick={onClose} /><Button type="submit" className={cx(kind === 'reject' ? 'am-danger' : 'am-primary')} text={action} disabled={!isOpen || kind === 'approve' && !checked || kind === 'role' && role === 'scheduler' && !managerApproved} /></footer>
    </form>
  </Dialog>;
}
export default withStyles(AccountDialog, [styles]);
