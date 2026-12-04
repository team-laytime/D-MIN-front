import { accountTime, ROLE_LABELS } from "../../api/accounts.js";
const STATUS = {
  pending: '승인 대기',
  active: '활성',
  inactive: '비활성',
  rejected: '반려'
};
const PAGE_SIZE = 10;
const compactTime = at => at ? accountTime(at).slice(5) : '—';
const today = () => accountTime(new Date()).slice(0, 10);
function restoreFocus(target) {
  const element = target?.isConnected ? target : document.querySelector('.am-row-select') || document.querySelector('.am-page-heading h1');
  element?.focus();
}
function exportAccounts(accounts) {
  const quote = value => `"${String(value ?? '').replace(/^[=+@\-\t\r]/, "'$&").replaceAll('"', '""')}"`;
  const rows = [['이름', '사번', '회사 메일', '역할', '담당 부두, 팀', '상태', '최근 로그인'], ...accounts.map(a => [a.name, a.id, a.email, ROLE_LABELS[a.role], a.team, STATUS[a.status], a.lastLoginAt ? accountTime(a.lastLoginAt) : ''])];
  const url = URL.createObjectURL(new Blob(['\uFEFF' + rows.map(r => r.map(quote).join(',')).join('\r\n')], {
    type: 'text/csv;charset=utf-8'
  }));
  const link = document.createElement('a');
  link.href = url;
  link.download = `D-MIN_전체계정_${today()}.csv`;
  link.click();
  setTimeout(() => URL.revokeObjectURL(url), 1000);
}
export { STATUS };
export { PAGE_SIZE };
export { compactTime };
export { today };
export { restoreFocus };
export { exportAccounts };
