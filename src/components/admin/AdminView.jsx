import AdminAwaiting from "./primitives/AdminAwaiting.jsx";
import styled from "@emotion/styled";
import { Icon, Button, Dialog } from "@blueprintjs/core";
import { exportAccounts, PAGE_SIZE, compactTime, restoreFocus } from "../../utils/views/Admin.js";
import { refreshAccounts, ROLE_LABELS } from "../../api/accounts.js";
import FilterBar from "./FilterBar.jsx";
import MobileAccountList from "./MobileAccountList.jsx";
import Badge from "./Badge.jsx";
import Pagination from "./Pagination.jsx";
import AccountPanel from "./AccountPanel.jsx";
import AccountDialog from "./AccountDialog.jsx";
import DemoCheckpointDialog from "../layout/DemoCheckpointDialog.jsx";
import { useApp } from "../../stores/AppProvider.jsx";
import { useDemoCheckpoint } from "../../hooks/useDemoCheckpoint.js";
function AdminView({
  close,
  compact,
  currentPage,
  data,
  error,
  filtered,
  folded,
  grouped,
  history,
  inspectedAccount,
  inspectionReturn,
  inspectionTrigger,
  inspectorOpen,
  maxPage,
  message,
  modal,
  modalAccount,
  modalClosed,
  modalOpen,
  navigate,
  onLogout,
  open,
  pending,
  query,
  registered,
  roleFilter,
  selectAccount,
  selected,
  setError,
  setFolded,
  setInspectorId,
  setInspectorOpen,
  setMessage,
  setPage,
  setQuery,
  setRoleFilter,
  setSelectedId,
  setStatus,
  setTeamFilter,
  status,
  tabs,
  teamFilter,
  title,
  total,
  unavailable,
  update,
  view,
  visible
}) {
  const { resetDemo } = useApp();
  const { status: ckStatus, dialog: ckDialog, setDialog: setCkDialog, load: loadCk, ck } = useDemoCheckpoint('admin');
  return <DminAdmin className={"dmin-admin"}>
    <AdminLayout className={"am-layout"}>
      <AdminSidebar className={"am-sidebar"}>
        <AdminBrand className={"am-brand"}><img src="/brand/dmin-logo.png" alt="" width="36" height="36" /><div><b>D-MIN</b><small>시스템 관리자</small></div></AdminBrand>
        <nav aria-label="관리자 메뉴">{[['requests', '가입 신청', 'inbox'], ['accounts', '전체 계정', 'people'], ['history', '처리 이력', 'history']].map(([id, label, icon]) => <button key={id} type="button" aria-label={label} aria-current={view === id ? 'page' : undefined} onClick={() => navigate(id)}><Icon icon={icon} size={16} /><span className={"am-nav-text"}>{label}</span>{id === 'requests' && <small>{unavailable ? '—' : pending.length}</small>}</button>)}</nav>
        <AdminSidebarBottom className={"am-sidebar-bottom"}><b>시스템 관리자</b><small>admin@sk.com</small>{ck.showRestore && <button type="button" aria-label="시연 처음으로" title={ck.restoreDisabledReason ?? undefined} disabled={Boolean(ck.restoreDisabledReason)} onClick={() => setCkDialog('restore')}><Icon icon="history" size={16} /><span className={"am-nav-text"}>시연 처음으로</span></button>}{ck.showSave && <button type="button" aria-label="시연 기준점 저장" onClick={() => setCkDialog('save')}><Icon icon="floppy-disk" size={16} /><span className={"am-nav-text"}>시연 기준점 저장</span></button>}<button type="button" aria-label="로그아웃" onClick={onLogout}><Icon icon="log-out" size={16} /><span className={"am-nav-text"}>로그아웃</span></button></AdminSidebarBottom>
      </AdminSidebar>
      <AdminMain className={`am-main ${view === 'accounts' ? 'am-directory' : ''}`}>
        <AdminPageHeading className={"am-page-heading"}><div><h1 tabIndex={-1}>{title}</h1><AdminHeadingCount className={"am-heading-count"}>{unavailable ? '—' : view === 'accounts' ? registered.length : view === 'history' ? data.history.length : pending.length}</AdminHeadingCount></div>{view === 'accounts' ? <Button disabled={unavailable} icon="download" text="목록 내보내기" onClick={() => exportAccounts(filtered)} /> : null}</AdminPageHeading>
        {message && <AdminMessage className={"am-message"} role="status">{message}<button type="button" aria-label="알림 닫기" onClick={() => setMessage('')}><Icon icon="cross" size={16} /></button></AdminMessage>}
        {(data.storageIssue || error && !modal) && <AdminErrorAdminStorageError className={"am-error am-storage-error"} role="alert"><span>{data.storageIssue || error}</span><Button text="다시 확인" onClick={() => {
            refreshAccounts();
            setError('');
          }} /></AdminErrorAdminStorageError>}
        <AdminTabs className={"am-tabs"} aria-label="계정 상태">{view !== 'history' && tabs.map(([id, label, count]) => <button type="button" key={id} aria-pressed={status === id} onClick={() => {
            setStatus(id);
            setSelectedId(null);
          }}>{label}<b>{unavailable ? '—' : count}</b></button>)}</AdminTabs>
        <AdminWorkspaceAdminHistoryView className={`am-workspace ${view === 'history' ? 'am-history-view' : ''}`}>
          <AdminList className={"am-list"} aria-label={view === 'history' ? '계정 처리 이력' : '계정 목록'}>
            <FilterBar disabled={unavailable} {...{
              view,
              query,
              setQuery,
              roleFilter,
              setRoleFilter,
              teamFilter,
              setTeamFilter
            }} reset={() => {
              setQuery('');
              setRoleFilter('');
              setTeamFilter('');
            }} />
            <AdminTableWrap className={"am-table-wrap"}>{compact && view !== 'history' ? <MobileAccountList emptyText={unavailable ? '계정 정보를 불러오지 못했습니다.' : query || roleFilter || teamFilter ? '검색 조건에 맞는 항목이 없습니다.' : '표시할 계정이 없습니다.'} accounts={visible} selectedId={selected?.id} selectAccount={selectAccount} /> : <table><AdminSrOnlyCaption className={"am-sr-only"}>{title} 목록. 사용자 이름을 선택하면 상세 내용을 확인할 수 있습니다.</AdminSrOnlyCaption><thead><tr>{(view === 'history' ? ['사용자', '처리 내용', '상세', '처리 일시', '처리자', '메일 안내'] : [view === 'accounts' ? '사용자' : '신청자', view === 'accounts' ? '역할' : '요청 역할', '담당 부두, 팀', view === 'accounts' ? '최근 로그인' : '신청 일시', '상태', '']).map((label, i) => <th key={i} scope="col">{label}</th>)}</tr></thead><tbody>
              {view === 'history' ? history.slice((currentPage - 1) * PAGE_SIZE, currentPage * PAGE_SIZE).map(h => <tr key={h.id}><td><b>{h.name}</b><small>{h.accountId}</small></td><td>{h.action}</td><td>{h.detail || '—'}</td><td>{compactTime(h.at)}</td><td>{h.who}</td><td>{h.notifyRequested ? '안내 요청됨' : '—'}</td></tr>) : grouped.map(g => [g.label && <tr key={`g-${g.key}`} className={`am-group ${folded[g.key] ? 'folded' : ''}`}><th colSpan="6" scope="rowgroup"><button type="button" aria-expanded={!folded[g.key]} onClick={() => setFolded(f => ({
                        ...f,
                        [g.key]: !f[g.key]
                      }))}><Icon icon={folded[g.key] ? 'chevron-right' : 'chevron-down'} size={14} />{g.label}<b>{g.rows.length}</b></button></th></tr>, ...(folded[g.key] ? [] : g.rows).map(a => <tr key={a.id} className={a.id === selected?.id ? 'selected' : ''} onClick={e => selectAccount(a, e.currentTarget)}>
                <td><AdminRowSelect type="button" className={"am-row-select"} aria-pressed={a.id === selected?.id} aria-controls="am-inspector" onClick={e => selectAccount(a, e.currentTarget)}><b>{a.name}</b><small>{a.id}</small></AdminRowSelect></td><td>{ROLE_LABELS[a.role]}</td><td>{a.team}</td><td>{compactTime(view === 'accounts' ? a.lastLoginAt : a.requestedAt)}</td><td><Badge status={a.status} />{a.status === 'pending' && a.role === 'scheduler' && !a.managerApproved && <AdminAwaiting className={"am-awaiting"}>팀장 승인 필요</AdminAwaiting>}</td><td><Icon icon="chevron-right" size={14} /></td>
              </tr>)])}
              {total === 0 && <tr><AdminEmpty colSpan="6" className={"am-empty"}>{unavailable ? '계정 정보를 불러오지 못했습니다.' : query || roleFilter || teamFilter ? '검색 조건에 맞는 항목이 없습니다.' : view === 'history' ? '처리 이력이 없습니다.' : '표시할 계정이 없습니다.'}</AdminEmpty></tr>}
            </tbody></table>}</AdminTableWrap>
            <Pagination {...{
              currentPage,
              maxPage,
              setPage
            }} />
          </AdminList>
          {view !== 'history' && !compact && (selected ? <AccountPanel account={selected} lastChange={data.history.find(h => h.accountId === selected.id)} open={open} update={update} /> : <AdminDetailAdminEmpty className={"am-detail am-empty"}>{unavailable ? '계정 정보를 확인할 수 없습니다.' : '선택할 계정이 없습니다.'}</AdminDetailAdminEmpty>)}
        </AdminWorkspaceAdminHistoryView>
      </AdminMain>
    </AdminLayout>
    {compact && inspectedAccount && <DminAdminDialogAdminInspectorDialog isOpen={inspectorOpen} shouldReturnFocusOnClose={false} onClose={() => setInspectorOpen(false)} onClosed={() => {
      setInspectorId(null);
      restoreFocus(inspectionTrigger.current);
    }} onOpened={() => inspectionReturn.current?.querySelector('button')?.focus()} enforceFocus={!modal} canEscapeKeyClose={!modal} className={"dmin-admin-dialog am-inspector-dialog"} aria-label={`${inspectedAccount.name} 계정 상세`}><AdminInspectorTools ref={inspectionReturn} className={"am-inspector-tools"}><Button autoFocus icon="arrow-left" text="목록으로" onClick={() => setInspectorOpen(false)} /></AdminInspectorTools><AccountPanel account={inspectedAccount} lastChange={data.history.find(h => h.accountId === inspectedAccount.id)} open={open} update={update} /></DminAdminDialogAdminInspectorDialog>}
    {modal && modalAccount && <AccountDialog isOpen={modalOpen} key={`${modal.kind}:${modal.id}`} kind={modal.kind} account={modalAccount} error={error} onClose={close} onClosed={modalClosed} onSubmit={options => update(modal.id, modal.kind, {
      ...options,
      expected: modal.expected
    })} />}
    <DemoCheckpointDialog isOpen={ckDialog != null} mode={ckDialog ?? 'restore'} status={ckStatus} onClose={() => setCkDialog(null)} onSaved={loadCk} resetDemo={resetDemo} />
  </DminAdmin>;
}
export default AdminView;
const DminAdmin = styled.div`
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

  & {
    position: fixed;
    inset: 0;
    display: flex;
    flex-direction: column;
    background: var(--am-bg);
    overflow: hidden;
  }
  & button {
    font: inherit;
    cursor: pointer;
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
  & .bp6-button:disabled {
    opacity: 0.5;
    cursor: not-allowed;
  }
  & .bp6-button .bp6-icon {
    color: inherit !important;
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
  & .bp6-button.am-primary:disabled {
    opacity: 1;
    background: var(--am-soft);
    color: var(--am-sub);
    border-color: var(--am-line);
  }
  .bp6-dark & .bp6-button.am-primary:disabled {
    opacity: 1;
    background: var(--am-soft);
    color: var(--am-sub);
    border-color: var(--am-line);
  }
  & .am-search input::placeholder {
    color: var(--fg-3);
  }
  & select {
    color-scheme: dark;
  }
  html:root[data-theme='light'] & select {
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
  html:root[data-theme='light'] & select {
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
  & .bp6-button.am-primary:disabled {
    background: var(--bg-4);
    color: var(--fg-3);
    border: 1px solid var(--line-2);
    filter: none;
  }
  .bp6-dark & .bp6-button.am-primary:disabled {
    background: var(--bg-4);
    color: var(--fg-3);
    border: 1px solid var(--line-2);
    filter: none;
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
  /* 12-07 전역 :root .bp6-button:not([class*='bp6-intent-']):hover(0,4,0)가 색 버튼 배경을 덮지 않게 우선순위를 올린다: 호버와 눌림은 &&(0,6,0), .bp6-dark &&(0,7,0), 비활성은 &&(0,5,0), .bp6-dark &&(0,6,0)로 모두 전역 0,4,0보다 높다.
     이 블록에서 그려지는 색 버튼만 넣음(상세: am-primary, am-deactivate, 계정 비활성화 버튼은 disabled가 없음) */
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
    background: var(--bg-4);
    color: var(--fg-3);
    filter: none;
  }
  .bp6-dark && .bp6-button.am-primary:disabled {
    background: var(--bg-4);
    color: var(--fg-3);
    filter: none;
  }
  && .bp6-button.am-deactivate:hover:not(:disabled) {
    background: color-mix(in srgb, var(--am-danger) 6%, var(--am-card));
    color: var(--am-danger);
  }
  .bp6-dark && .bp6-button.am-deactivate:hover:not(:disabled) {
    background: color-mix(in srgb, var(--am-danger) 6%, var(--am-card));
    color: var(--am-danger);
  }
  && .bp6-button.am-deactivate:active:not(:disabled) {
    background: color-mix(in srgb, var(--am-danger) 12%, var(--am-card));
    color: var(--am-danger);
  }
  .bp6-dark && .bp6-button.am-deactivate:active:not(:disabled) {
    background: color-mix(in srgb, var(--am-danger) 12%, var(--am-card));
    color: var(--am-danger);
  }
`;
const AdminLayout = styled.div`
  display: flex;
  flex: 1;
  min-height: 0;
`;
const AdminSidebar = styled.aside`
  width: 208px;
  flex: none;
  display: flex;
  flex-direction: column;
  padding: var(--am-s8) var(--am-s4) var(--am-s6);
  background: var(--am-card);
  border-right: 1px solid var(--am-line);

  & nav {
    display: grid;
    gap: var(--am-s1);
  }
  & button {
    display: flex;
    align-items: center;
    min-height: 44px;
    gap: var(--am-s3);
    border: 0;
    border-radius: var(--am-radius);
    padding: 0 var(--am-s3);
    color: var(--am-body);
    background: transparent;
    text-align: left;
  }
  & button:hover {
    background: var(--am-soft);
  }
  & button[aria-current] {
    color: var(--am-red);
    background: var(--am-selected);
    font-weight: 650;
  }
  & button small {
    margin-left: auto;
    font-size: calc(12px * var(--fs));
  }
  & .bp6-icon {
    color: inherit;
  }
  @media (max-width: 1450px) {
    & {
      width: 192px;
    }
  }
  @media (max-width: 700px) {
    & {
      width: 60px;
      padding: 24px 8px;
    }
  }
  @media (max-width: 700px) {
    & nav .am-nav-text {
      display: none;
    }
  }
  @media (max-width: 700px) {
    & nav small {
      display: none;
    }
  }
  @media (max-width: 700px) {
    & button {
      justify-content: center;
      padding: 0;
    }
  }
  & button[aria-current] {
    color: var(--fg);
    background: var(--accent-wash);
    font-weight: 700;
  }
  & button[aria-current] .bp6-icon {
    color: var(--accent);
  }
  & button:focus {
    outline: none;
  }
  & button:focus-visible {
    outline: 1px solid var(--line-3);
    outline-offset: -1px;
  }
  & {
    background: #fff;
  }
  & button[aria-current] {
    color: var(--sk-red);
    background: var(--accent-wash);
  }
  & button[aria-current] .bp6-icon {
    color: var(--sk-red);
  }
  & button small {
    color: var(--sk-red);
    font-weight: 700;
  }
`;
const AdminBrand = styled.div`
  display: flex;
  align-items: center;
  gap: var(--am-s2);
  margin: 0 var(--am-s2) 36px;

  & img {
    object-fit: contain;
  }
  & b {
    font-size: calc(22px * var(--fs));
    letter-spacing: 0.02em;
    font-weight: 800;
  }
  & small {
    display: block;
    font-size: calc(12px * var(--fs));
    color: var(--am-sub);
  }
  @media (max-width: 700px) {
    & {
      margin: 0 4px 32px;
    }
  }
  @media (max-width: 700px) {
    & > div {
      display: none;
    }
  }
  @media (max-width: 700px) {
    & img {
      width: 36px;
      height: 36px;
    }
  }
  & b {
    color: var(--fg);
  }
  & small {
    color: var(--sk-red);
    font-weight: 600;
  }
`;
const AdminSidebarBottom = styled.div`
  margin-top: auto;
  padding: var(--am-s6) var(--am-s2) 0;
  border-top: 1px solid var(--am-line);

  & b {
    display: block;
    font-size: calc(13px * var(--fs));
  }
  & small {
    color: var(--am-sub);
    display: block;
    font-size: calc(12px * var(--fs));
    margin: 4px 0 12px;
  }
  & button {
    padding: 0;
  }
  @media (max-width: 700px) {
    & > b {
      display: none;
    }
  }
  @media (max-width: 700px) {
    & > small {
      display: none;
    }
  }
  @media (max-width: 700px) {
    & .am-nav-text {
      display: none;
    }
  }
`;
const AdminMain = styled.main`
  flex: 1;
  min-width: 0;
  overflow: auto;
  padding: var(--am-s8);

  @media (max-width: 1450px) {
    & {
      padding: 24px;
    }
  }
  @media (max-width: 700px) {
    & {
      padding: 20px 16px;
    }
  }
  & {
    display: flex;
    flex-direction: column;
  }
  & > .am-page-heading {
    flex: none;
  }
  & > .am-tabs {
    flex: none;
  }
  & > .am-message {
    flex: none;
  }
  & > .am-error {
    flex: none;
  }
`;
const AdminPageHeading = styled.header`
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: var(--am-s4);
  min-height: 40px;
  margin-bottom: var(--am-s6);

  & > div {
    display: flex;
    align-items: baseline;
    gap: var(--am-s3);
  }
  & h1 {
    font-size: calc(24px * var(--fs));
    line-height: 1.3;
    font-weight: 700;
    letter-spacing: -0.03em;
    margin: 0;
  }
  @media (max-width: 700px) {
    & {
      align-items: start;
      flex-wrap: wrap;
      gap: 12px;
    }
  }
  @media (max-width: 700px) {
    & h1 {
      font-size: calc(22px * var(--fs));
    }
  }
`;
const AdminHeadingCount = styled.span`
  color: var(--am-sub);
  font-size: calc(18px * var(--fs));
  font-variant-numeric: tabular-nums;
`;
const AdminMessage = styled.div`
  display: flex;
  justify-content: space-between;
  align-items: center;
  margin-bottom: var(--am-s4);
  padding: 10px 14px;
  border: 1px solid var(--green);
  border-radius: var(--am-radius);
  background: var(--green-wash);
  color: var(--am-green);

  & button {
    border: 0;
    background: transparent;
    color: inherit;
    padding: 4px;
  }
`;
const AdminErrorAdminStorageError = styled.div`
  color: var(--am-danger) !important;
  background: var(--red-wash);
  border: 1px solid var(--red);
  border-radius: var(--am-radius);
  padding: 12px;
  font-size: calc(13px * var(--fs));

  & {
    display: flex;
    align-items: center;
    gap: 16px;
    justify-content: space-between;
  }
  & .bp6-button {
    flex: none;
  }
  @media (max-width: 700px) {
    & {
      flex-wrap: wrap;
    }
  }
`;
const AdminTabs = styled.div`
  display: flex;
  align-items: center;
  gap: var(--am-s6);
  border-bottom: 1px solid var(--am-line);
  margin-bottom: var(--am-s6);
  min-height: 44px;

  & button {
    position: relative;
    display: flex;
    gap: var(--am-s2);
    align-items: center;
    padding: 10px 0 14px;
    border: 0;
    background: transparent;
    color: var(--am-sub);
  }
  & button[aria-pressed='true'] {
    font-weight: 650;
    color: var(--am-ink);
  }
  & button[aria-pressed='true']::after {
    content: '';
    position: absolute;
    height: 2px;
    left: 0;
    right: 0;
    bottom: -1px;
    background: var(--am-red);
  }
  & b {
    font-size: calc(12px * var(--fs));
    font-weight: 500;
    font-variant-numeric: tabular-nums;
  }
  & time {
    font-size: calc(12px * var(--fs));
    color: var(--am-sub);
    margin-left: auto;
  }
  @media (max-width: 700px) {
    & {
      gap: 16px;
      flex-wrap: wrap;
    }
  }
  @media (max-width: 700px) {
    & time {
      margin: 0 0 10px;
      flex-basis: 100%;
    }
  }
  & .am-context time {
    margin: 0;
  }
  @media (max-width: 700px) {
    & .am-context time {
      flex-basis: auto;
    }
  }
  & button[aria-pressed='true']::after {
    background: linear-gradient(90deg, var(--sk-red), var(--sk-orange));
  }
`;
const AdminWorkspaceAdminHistoryView = styled.div`
  display: grid;
  grid-template-columns: minmax(0, 1fr) 364px;
  align-items: start;
  gap: var(--am-s6);

  &:where(.am-history-view) {
    grid-template-columns: minmax(0, 1fr);
  }
  @media (max-width: 1450px) {
    & {
      grid-template-columns: minmax(0, 1fr) 332px;
      gap: 16px;
    }
  }
  @media (max-width: 1100px) {
    & {
      grid-template-columns: minmax(0, 1fr);
    }
  }
  &.am-history-view {
    grid-template-columns: minmax(0, 1fr);
  }
  & {
    flex: 1;
    min-height: 0;
    gap: 0;
    align-items: stretch;
    border: 1px solid var(--line-2);
    background: var(--bg-2);
  }
  @media (max-width: 1100px) {
    & {
      border: 0;
      background: transparent;
    }
  }
  & {
    border-color: var(--line-2);
    box-shadow: 0 1px 2px rgba(16, 24, 40, 0.04);
  }
`;
const AdminList = styled.section`
  background: var(--am-card);
  border: 1px solid var(--am-line);
  border-radius: var(--am-radius);
  min-width: 0;

  & {
    overflow: hidden;
  }
  & table {
    width: 100%;
    border-collapse: collapse;
    font-size: calc(14px * var(--fs));
    text-align: left;
  }
  & th {
    background: var(--am-soft);
    color: var(--am-sub);
    font-size: calc(12px * var(--fs));
    font-weight: 500;
    height: 40px;
    white-space: nowrap;
  }
  & th {
    padding: 12px;
    border-bottom: 1px solid var(--am-row);
  }
  & td {
    padding: 12px;
    border-bottom: 1px solid var(--am-row);
  }
  & th:first-child {
    padding-left: 16px;
  }
  & td:first-child {
    padding-left: 16px;
  }
  & th:last-child {
    padding-right: 16px;
  }
  & td:last-child {
    padding-right: 16px;
  }
  & td {
    height: 64px;
    color: var(--am-body);
  }
  & td:nth-child(4) {
    font-size: calc(12px * var(--fs));
    font-variant-numeric: tabular-nums;
    white-space: nowrap;
  }
  & td:last-child .bp6-icon {
    color: var(--am-sub);
  }
  & tr.selected {
    background: var(--am-selected);
  }
  & tbody tr:not(.selected):hover {
    background: var(--bg-3);
  }
  & td small {
    display: block;
    font-size: calc(12px * var(--fs));
    color: var(--am-sub);
    margin-top: 2px;
  }
  @media (max-width: 1450px) {
    & td {
      padding-left: 10px;
      padding-right: 10px;
    }
  }
  @media (max-width: 1450px) {
    & th {
      padding-left: 10px;
      padding-right: 10px;
    }
  }
  @media (max-width: 700px) {
    & table {
      min-width: 650px;
    }
  }
  & tr.selected td {
    color: var(--fg);
  }
  & tr.selected .am-row-select b {
    color: var(--fg);
  }
  & tr.selected .am-row-select b {
    font-weight: 700;
  }
  & td {
    height: 58px;
  }
  & tr.selected {
    background: var(--accent-wash);
  }
  & tr.selected td:last-child .bp6-icon {
    color: var(--accent);
  }
  & tbody tr {
    cursor: pointer;
  }
  & {
    border: 0;
    border-radius: 0;
    background: transparent;
  }
  & {
    display: flex;
    flex-direction: column;
    min-height: 0;
  }
  & thead th {
    position: sticky;
    top: 0;
    z-index: 1;
    background: var(--bg-3);
    color: var(--fg-2);
    font-weight: 600;
    border-bottom: 1px solid var(--line-2);
  }
  & td {
    height: 56px;
  }
  & tr.am-group th {
    height: 38px;
    padding: 0 16px;
    background: var(--bg-1);
    border-bottom: 1px solid var(--line);
    color: var(--fg);
    font-size: calc(13px * var(--fs));
    font-weight: 700;
    text-align: left;
  }
  & tr.am-group th b {
    margin-left: 8px;
    color: var(--fg-2);
    font-weight: 600;
    font-variant-numeric: tabular-nums;
  }
  & tr.am-group + tr td {
    border-top: 0;
  }
  @media (max-width: 1100px) {
    & {
      border: 1px solid var(--line-2);
      background: var(--bg-2);
    }
  }
  & tr.selected {
    background: var(--accent-wash);
  }
  & tr.selected td:last-child .bp6-icon {
    color: var(--sk-red);
  }
  & tr.am-group th {
    padding: 0;
    background: var(--bg-3);
  }
  & tr.am-group th button {
    width: 100%;
    height: 38px;
    display: flex;
    align-items: center;
    gap: 8px;
    padding: 0 14px;
    border: 0;
    background: none;
    color: var(--fg);
    font: 700 calc(13px * var(--fs)) var(--sans);
    text-align: left;
    cursor: pointer;
  }
  & tr.am-group th button:hover {
    background: var(--bg-4);
  }
  & tr.am-group th button .bp6-icon {
    color: var(--fg-2);
  }
  & tr.am-group th b {
    margin-left: 2px;
    color: var(--sk-red);
    font-weight: 700;
  }
  & tr.am-group.folded th {
    border-bottom: 1px solid var(--line-2);
  }
`;
const AdminTableWrap = styled.div`
  overflow-x: auto;

  & {
    flex: 1;
    min-height: 0;
    overflow: auto;
  }
`;
const AdminSrOnlyCaption = styled.caption`
  position: absolute;
  width: 1px;
  height: 1px;
  padding: 0;
  overflow: hidden;
  clip-path: inset(50%);
  white-space: nowrap;
`;
const AdminRowSelect = styled.button`
  text-align: left;
  border: 0;
  background: transparent;
  padding: 0;
  color: var(--am-ink);
  white-space: nowrap;

  & b {
    font-size: calc(14px * var(--fs));
    font-weight: 650;
  }
  & small {
    letter-spacing: 0.01em;
    font-variant-numeric: tabular-nums;
  }
`;
const AdminEmpty = styled.td`
  padding: 48px 24px !important;
  text-align: center;
  color: var(--am-sub);
`;
const AdminDetailAdminEmpty = styled.section`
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
  & {
    padding: 48px 24px !important;
    text-align: center;
    color: var(--am-sub);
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
const DminAdminDialogAdminInspectorDialog = styled(Dialog)`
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
  &.bp6-dialog {
    max-height: calc(100dvh - 32px);
    width: 480px;
    overflow-y: auto;
  }
  & .am-detail {
    border: 0;
    border-radius: 0;
  }
  & .am-detail-actions {
    position: sticky;
    bottom: 0;
    background: var(--am-card);
    padding: 12px 0 0;
  }
  @media (max-width: 700px) {
    &.bp6-dialog {
      width: calc(100vw - 16px);
      max-width: calc(100vw - 16px);
      max-height: calc(100dvh - 16px);
      margin: 8px 0;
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
     이 블록에서 그려지는 색 버튼만 넣음(상세: am-primary, am-deactivate, 계정 비활성화 버튼은 disabled가 없음) */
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
  && .bp6-button.am-deactivate:hover:not(:disabled) {
    background: color-mix(in srgb, var(--am-danger) 6%, var(--am-card));
    color: var(--am-danger);
  }
  .bp6-dark && .bp6-button.am-deactivate:hover:not(:disabled) {
    background: color-mix(in srgb, var(--am-danger) 6%, var(--am-card));
    color: var(--am-danger);
  }
  && .bp6-button.am-deactivate:active:not(:disabled) {
    background: color-mix(in srgb, var(--am-danger) 12%, var(--am-card));
    color: var(--am-danger);
  }
  .bp6-dark && .bp6-button.am-deactivate:active:not(:disabled) {
    background: color-mix(in srgb, var(--am-danger) 12%, var(--am-card));
    color: var(--am-danger);
  }
`;
const AdminInspectorTools = styled.div`
  display: flex;
  padding: 12px 20px;
  border-bottom: 1px solid var(--am-line);

  & .bp6-button {
    min-height: 40px;
  }
`;
