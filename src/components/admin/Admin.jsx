import { useSyncExternalStore, useState, useRef, useMemo, useEffect } from "react";
import { subscribeAccounts, getAccounts, accountTime, changeAccount } from "../../api/accounts.js";
import useCompactLayout from "../../hooks/admin/useCompactLayout.js";
import { PAGE_SIZE, today, restoreFocus, STATUS } from "../../utils/views/Admin.js";
import AdminView from "./AdminView.jsx";
import { withStyles } from "../../styles/StyleScope.jsx";
import styles from "./admin.module.css";
function Admin({
  onLogout
}) {
  const data = useSyncExternalStore(subscribeAccounts, getAccounts);
  const [view, setView] = useState('requests');
  const [status, setStatus] = useState('pending');
  const [query, setQuery] = useState('');
  const [roleFilter, setRoleFilter] = useState('');
  const [teamFilter, setTeamFilter] = useState('');
  const [page, setPage] = useState(1);
  const [folded, setFolded] = useState({}); // 11-25 오늘 들어온 요청 / 쌓인 요청 접기
  const [selectedId, setSelectedId] = useState(null);
  const [modal, setModal] = useState(null);
  const [modalOpen, setModalOpen] = useState(false);
  const finishAfterAction = useRef(false);
  const [error, setError] = useState('');
  const [message, setMessage] = useState('');
  const actionButton = useRef(null);
  const inspectionTrigger = useRef(null);
  const inspectionReturn = useRef(null);
  const compact = useCompactLayout();
  const [inspectorOpen, setInspectorOpen] = useState(false);
  const [inspectorId, setInspectorId] = useState(null);
  const unavailable = Boolean(data.storageIssue);
  const pending = data.accounts.filter(a => a.status === 'pending');
  const active = data.accounts.filter(a => a.status === 'active');
  const inactive = data.accounts.filter(a => a.status === 'inactive');
  const rejected = data.accounts.filter(a => a.status === 'rejected');
  const registered = data.accounts.filter(a => ['active', 'inactive'].includes(a.status));
  const filtered = useMemo(() => data.accounts.filter(a => {
    const inView = view === 'accounts' ? ['active', 'inactive'].includes(a.status) && (status === 'all' || a.status === status) : status === 'approved' ? ['active', 'inactive'].includes(a.status) : a.status === status;
    return inView && (!query.trim() || `${a.name} ${a.id} ${a.email}`.toLowerCase().includes(query.trim().toLowerCase())) && (!roleFilter || a.role === roleFilter) && (!teamFilter || a.team === teamFilter);
  }), [data, view, status, query, roleFilter, teamFilter]);
  const history = data.history.filter(h => !query.trim() || `${h.name} ${h.accountId} ${h.action} ${h.detail}`.toLowerCase().includes(query.trim().toLowerCase()));
  const total = view === 'history' ? history.length : filtered.length;
  const maxPage = Math.max(1, Math.ceil(total / PAGE_SIZE));
  const currentPage = Math.min(page, maxPage);
  const visible = filtered.slice((currentPage - 1) * PAGE_SIZE, currentPage * PAGE_SIZE);
  const selected = visible.find(a => a.id === selectedId) ?? visible[0] ?? null;
  // 11-25 가입 신청(승인 대기)은 오늘 들어온 요청과 그 전부터 쌓인 요청으로 나눈다. 다른 목록은 묶지 않는다
  const grouped = view === 'requests' && status === 'pending' ? [{
    key: 'today',
    label: '오늘 들어온 요청',
    rows: visible.filter(a => accountTime(a.requestedAt).startsWith(today()))
  }, {
    key: 'old',
    label: '쌓인 요청',
    rows: visible.filter(a => !accountTime(a.requestedAt).startsWith(today()))
  }].filter(g => g.rows.length) : [{
    key: 'all',
    label: null,
    rows: visible
  }];
  const modalAccount = data.accounts.find(a => a.id === modal?.id);
  const inspectedAccount = data.accounts.find(a => a.id === inspectorId);
  useEffect(() => {
    if (!compact) {
      setInspectorOpen(false);
      setInspectorId(null);
    }
  }, [compact]);
  useEffect(() => {
    if (inspectorOpen && !modal) requestAnimationFrame(() => restoreFocus(actionButton.current?.closest('.am-inspector-dialog') ? actionButton.current : inspectionReturn.current?.querySelector('button')));
  }, [inspectorOpen, modal]);
  useEffect(() => {
    setPage(1);
  }, [view, status, query, roleFilter, teamFilter]);
  function navigate(next) {
    setInspectorOpen(false);
    setView(next);
    setStatus(next === 'accounts' ? 'all' : 'pending');
    setSelectedId(null);
    setQuery('');
    setRoleFilter('');
    setTeamFilter('');
    setError('');
    setMessage('');
  }
  // 12-02 처리는 서버(lib/accounts.js → /api/admin/**)에 보내고 다시 불러온다. 거절 문구는 서버가 준다
  async function update(id, action, options) {
    setError('');
    try {
      const account = await changeAccount(id, action, options);
      if (action !== 'check') {
        finishAfterAction.current = true;
        setModalOpen(false);
        setMessage(`${account.name}, ${action === 'approve' ? '승인했습니다.' : action === 'reject' ? '반려했습니다.' : action === 'role' ? '권한을 변경했습니다.' : `${STATUS[account.status]} 상태로 변경했습니다.`}`);
      }
      return true;
    } catch (e) {
      setError(e.message);
      return false;
    }
  }
  function open(kind, account, trigger) {
    actionButton.current = trigger || document.activeElement;
    finishAfterAction.current = false;
    setError('');
    setModal({
      kind,
      id: account.id,
      expected: {
        status: account.status,
        role: account.role,
        team: account.team
      }
    });
    setModalOpen(true);
  }
  function close() {
    setModalOpen(false);
    setError('');
  }
  function modalClosed() {
    setModal(null);
    if (finishAfterAction.current && compact) setInspectorOpen(false);else restoreFocus(actionButton.current);
  }
  function selectAccount(account, trigger) {
    setSelectedId(account.id);
    if (compact) {
      inspectionTrigger.current = trigger;
      setInspectorId(account.id);
      setInspectorOpen(true);
    }
  }
  const tabs = view === 'accounts' ? [['all', '전체', registered.length], ['active', '활성', active.length], ['inactive', '비활성', inactive.length]] : [['pending', '승인 대기', pending.length], ['approved', '승인 완료', registered.length], ['rejected', '반려', rejected.length]];
  const title = view === 'accounts' ? '전체 계정' : view === 'history' ? '처리 이력' : '가입 신청';
  return <AdminView close={close} compact={compact} currentPage={currentPage} data={data} error={error} filtered={filtered} folded={folded} grouped={grouped} history={history} inspectedAccount={inspectedAccount} inspectionReturn={inspectionReturn} inspectionTrigger={inspectionTrigger} inspectorOpen={inspectorOpen} maxPage={maxPage} message={message} modal={modal} modalAccount={modalAccount} modalClosed={modalClosed} modalOpen={modalOpen} navigate={navigate} onLogout={onLogout} open={open} pending={pending} query={query} registered={registered} roleFilter={roleFilter} selectAccount={selectAccount} selected={selected} setError={setError} setFolded={setFolded} setInspectorId={setInspectorId} setInspectorOpen={setInspectorOpen} setMessage={setMessage} setPage={setPage} setQuery={setQuery} setRoleFilter={setRoleFilter} setSelectedId={setSelectedId} setStatus={setStatus} setTeamFilter={setTeamFilter} status={status} tabs={tabs} teamFilter={teamFilter} title={title} total={total} unavailable={unavailable} update={update} view={view} visible={visible} />;
}
export default withStyles(Admin, [styles]);
