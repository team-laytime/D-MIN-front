import { Icon, Button, Dialog } from "@blueprintjs/core";
import { exportAccounts, PAGE_SIZE, compactTime, restoreFocus } from "../../utils/views/Admin.js";
import { refreshAccounts, ROLE_LABELS } from "../../api/accounts.js";
import FilterBar from "./FilterBar.jsx";
import MobileAccountList from "./MobileAccountList.jsx";
import Badge from "./Badge.jsx";
import Pagination from "./Pagination.jsx";
import AccountPanel from "./AccountPanel.jsx";
import AccountDialog from "./AccountDialog.jsx";
import { withStyles, useCssClassNames } from "../../styles/StyleScope.jsx";
import styles from "./admin.module.css";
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
  const cx = useCssClassNames([styles]);
  return <div className={cx("dmin-admin")}>
    <div className={cx("am-layout")}>
      <aside className={cx("am-sidebar")}>
        <div className={cx("am-brand")}><img src="/brand/dmin-logo.png" alt="" width="36" height="36" /><div><b>D-MIN</b><small>시스템 관리자</small></div></div>
        <nav aria-label="관리자 메뉴">{[['requests', '가입 신청', 'inbox'], ['accounts', '전체 계정', 'people'], ['history', '처리 이력', 'history']].map(([id, label, icon]) => <button key={id} type="button" aria-label={label} aria-current={view === id ? 'page' : undefined} onClick={() => navigate(id)}><Icon icon={icon} size={16} /><span className={cx("am-nav-text")}>{label}</span>{id === 'requests' && <small>{unavailable ? '—' : pending.length}</small>}</button>)}</nav>
        <div className={cx("am-sidebar-bottom")}><b>시스템 관리자</b><small>admin@sk.com</small><button type="button" aria-label="로그아웃" onClick={onLogout}><Icon icon="log-out" size={16} /><span className={cx("am-nav-text")}>로그아웃</span></button></div>
      </aside>
      <main className={cx(`am-main ${view === 'accounts' ? 'am-directory' : ''}`)}>
        <header className={cx("am-page-heading")}><div><h1 tabIndex={-1}>{title}</h1><span className={cx("am-heading-count")}>{unavailable ? '—' : view === 'accounts' ? registered.length : view === 'history' ? data.history.length : pending.length}</span></div>{view === 'accounts' ? <Button disabled={unavailable} icon="download" text="목록 내보내기" onClick={() => exportAccounts(filtered)} /> : null}</header>
        {message && <div className={cx("am-message")} role="status">{message}<button type="button" aria-label="알림 닫기" onClick={() => setMessage('')}><Icon icon="cross" size={16} /></button></div>}
        {(data.storageIssue || error && !modal) && <div className={cx("am-error am-storage-error")} role="alert"><span>{data.storageIssue || error}</span><Button text="다시 확인" onClick={() => {
            refreshAccounts();
            setError('');
          }} /></div>}
        <div className={cx("am-tabs")} aria-label="계정 상태">{view !== 'history' && tabs.map(([id, label, count]) => <button type="button" key={id} aria-pressed={status === id} onClick={() => {
            setStatus(id);
            setSelectedId(null);
          }}>{label}<b>{unavailable ? '—' : count}</b></button>)}</div>
        <div className={cx(`am-workspace ${view === 'history' ? 'am-history-view' : ''}`)}>
          <section className={cx("am-list")} aria-label={view === 'history' ? '계정 처리 이력' : '계정 목록'}>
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
            <div className={cx("am-table-wrap")}>{compact && view !== 'history' ? <MobileAccountList emptyText={unavailable ? '계정 정보를 불러오지 못했습니다.' : query || roleFilter || teamFilter ? '검색 조건에 맞는 항목이 없습니다.' : '표시할 계정이 없습니다.'} accounts={visible} selectedId={selected?.id} selectAccount={selectAccount} /> : <table><caption className={cx("am-sr-only")}>{title} 목록. 사용자 이름을 선택하면 상세 내용을 확인할 수 있습니다.</caption><thead><tr>{(view === 'history' ? ['사용자', '처리 내용', '상세', '처리 일시', '처리자', '메일 안내'] : [view === 'accounts' ? '사용자' : '신청자', view === 'accounts' ? '역할' : '요청 역할', '담당 부두, 팀', view === 'accounts' ? '최근 로그인' : '신청 일시', '상태', '']).map((label, i) => <th key={i} scope="col">{label}</th>)}</tr></thead><tbody>
              {view === 'history' ? history.slice((currentPage - 1) * PAGE_SIZE, currentPage * PAGE_SIZE).map(h => <tr key={h.id}><td><b>{h.name}</b><small>{h.accountId}</small></td><td>{h.action}</td><td>{h.detail || '—'}</td><td>{compactTime(h.at)}</td><td>{h.who}</td><td>{h.notifyRequested ? '안내 요청됨' : '—'}</td></tr>) : grouped.map(g => [g.label && <tr key={`g-${g.key}`} className={cx(`am-group ${folded[g.key] ? 'folded' : ''}`)}><th colSpan="6" scope="rowgroup"><button type="button" aria-expanded={!folded[g.key]} onClick={() => setFolded(f => ({
                        ...f,
                        [g.key]: !f[g.key]
                      }))}><Icon icon={folded[g.key] ? 'chevron-right' : 'chevron-down'} size={14} />{g.label}<b>{g.rows.length}</b></button></th></tr>, ...(folded[g.key] ? [] : g.rows).map(a => <tr key={a.id} className={cx(a.id === selected?.id ? 'selected' : '')} onClick={e => selectAccount(a, e.currentTarget)}>
                <td><button type="button" className={cx("am-row-select")} aria-pressed={a.id === selected?.id} aria-controls="am-inspector" onClick={e => selectAccount(a, e.currentTarget)}><b>{a.name}</b><small>{a.id}</small></button></td><td>{ROLE_LABELS[a.role]}</td><td>{a.team}</td><td>{compactTime(view === 'accounts' ? a.lastLoginAt : a.requestedAt)}</td><td><Badge status={a.status} />{a.status === 'pending' && a.role === 'scheduler' && !a.managerApproved && <small className={cx("am-awaiting")}>팀장 승인 필요</small>}</td><td><Icon icon="chevron-right" size={14} /></td>
              </tr>)])}
              {total === 0 && <tr><td colSpan="6" className={cx("am-empty")}>{unavailable ? '계정 정보를 불러오지 못했습니다.' : query || roleFilter || teamFilter ? '검색 조건에 맞는 항목이 없습니다.' : view === 'history' ? '처리 이력이 없습니다.' : '표시할 계정이 없습니다.'}</td></tr>}
            </tbody></table>}</div>
            <Pagination {...{
              currentPage,
              maxPage,
              setPage
            }} />
          </section>
          {view !== 'history' && !compact && (selected ? <AccountPanel account={selected} lastChange={data.history.find(h => h.accountId === selected.id)} open={open} update={update} /> : <section className={cx("am-detail am-empty")}>{unavailable ? '계정 정보를 확인할 수 없습니다.' : '선택할 계정이 없습니다.'}</section>)}
        </div>
      </main>
    </div>
    {compact && inspectedAccount && <Dialog isOpen={inspectorOpen} shouldReturnFocusOnClose={false} onClose={() => setInspectorOpen(false)} onClosed={() => {
      setInspectorId(null);
      restoreFocus(inspectionTrigger.current);
    }} onOpened={() => inspectionReturn.current?.querySelector('button')?.focus()} enforceFocus={!modal} canEscapeKeyClose={!modal} className={cx("dmin-admin-dialog am-inspector-dialog")} aria-label={`${inspectedAccount.name} 계정 상세`}><div ref={inspectionReturn} className={cx("am-inspector-tools")}><Button autoFocus icon="arrow-left" text="목록으로" onClick={() => setInspectorOpen(false)} /></div><AccountPanel account={inspectedAccount} lastChange={data.history.find(h => h.accountId === inspectedAccount.id)} open={open} update={update} /></Dialog>}
    {modal && modalAccount && <AccountDialog isOpen={modalOpen} key={`${modal.kind}:${modal.id}`} kind={modal.kind} account={modalAccount} error={error} onClose={close} onClosed={modalClosed} onSubmit={options => update(modal.id, modal.kind, {
      ...options,
      expected: modal.expected
    })} />}
  </div>;
}
export default withStyles(AdminView, [styles]);
