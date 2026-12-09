import { useApp } from "../../stores/AppProvider.jsx";
import { useWorkspace, ws, markRead } from "../../stores/workspace.js";
import { useInbox } from "../../hooks/useInbox.js";
import { useState, useEffect } from "react";
import { CHANNELS } from "../../stores/inbox.js";
import InboxView from "./InboxView.jsx";
import { ownerMailState, takeOwnerMail } from "../../api/serverClaim.js";
import { ownerMailDone } from "../../utils/demurrage.js";
import { deleteAlert } from "../../api/planning.js";
function Inbox() {
  const {
    isScheduler,
    role,
    go,
    refreshAlerts
  } = useApp();
  useWorkspace();
  const {
    alerts,
    open
  } = useInbox();
  const [folder, setFolder] = useState('in');
  const [selId, setSelId] = useState(null);
  const [composing, setComposing] = useState(false);
  const [viewing, setViewing] = useState(null); // 열어 본 첨부
  const [doneTo, setDoneTo] = useState(null); // 메일 쓰기로 보낸 뒤 완료 창
  const [ownerOpen, setOwnerOpen] = useState(false); // 시연용 선주 메일 받기
  const [taking, setTaking] = useState({ busy: false, error: null });
  // 선주 청구 메일 → 청구 접수. 넘기면 청구 목록에서 접수 · 추출을 지켜본다(끝나면 그 청구를 열어 검토)
  const takeMail = async mail => {
    // 선주 회신으로 보이는 메일을 새 청구로 넣으면 그 메일은 더는 회신으로 기록할 수 없다(서버가 잠금)
    if (mail.action.claimId && !window.confirm(`이 메일은 청구 ${mail.action.claimId}의 선주 회신으로 보입니다.\n새 청구로 접수하면 이 메일은 더 이상 회신으로 기록할 수 없습니다. 그래도 접수할까요?`)) return;
    setTaking({ busy: true, error: null });
    try {
      await takeOwnerMail(mail.action.ownerMailId);
      setTaking({ busy: false, error: null });
      go('claims');
    } catch (e) {
      setTaking({ busy: false, error: e.message });
    }
  };
  // 선주 메일 첨부는 원본을 새 창으로 연다(확정 메일 첨부는 화면에서 다시 그림)
  const view = f => f?.kind === 'claim-mail' ? window.open(f.url, '_blank', 'noopener') : setViewing(f);
  // 넣은 메일은 서버가 커밋 뒤에 알림을 만든다. 잠깐 뒤에 다시 받는다
  const ownerSent = () => setTimeout(refreshAlerts, 1500);
  // 서버 메일만 지울 수 있다(화면에서 만든 확정 알림은 지울 것이 없음). 지운 뒤 목록을 다시 받고 맨 위 메일을 연다
  const [deleting, setDeleting] = useState({ busy: false, error: null });
  const deleteMail = async mail => {
    if (!window.confirm(`「${mail.subject}」 메일을 지울까요?\n받은메일함에서만 지워지고, 이 메일로 접수한 청구 · 기록한 회신은 그대로 남습니다.`)) return;
    setDeleting({ busy: true, error: null });
    try {
      await deleteAlert(mail.serverId);
      setDeleting({ busy: false, error: null });
      setSelId(null);
      refreshAlerts();
    } catch (e) {
      setDeleting({ busy: false, error: e.message });
    }
  };

  // 11-26 메일함은 받은메일함 · 보낸메일함만 (분류 탭 없음). 조건 변경 요청은 「후보 비교·확정」에서 결정한다
  const unreadIn = id => alerts.filter(a => a.status === 'new' && (id === 'all' || a.channel === id)).length;
  const chLabel = id => CHANNELS.find(c => c.id === id)?.label;
  const inbox = alerts;
  const sent = [...ws.sent].reverse();
  const list = folder === 'in' ? inbox : sent;
  const sel = list.find(m => String(m.id) === String(selId)) ?? list[0] ?? null;
  useEffect(() => {
    if (folder === 'in' && sel && sel.status === 'new') markRead(sel.id);
  }, [folder, sel?.id]); // eslint-disable-line react-hooks/exhaustive-deps

  const pickFolder = f => {
    setFolder(f);
    setSelId(null);
  };
  useEffect(() => {
    setTaking({ busy: false, error: null });
    setDeleting({ busy: false, error: null });
  }, [sel?.id]);
  // 선주 메일을 열면 처리 상태(청구로 접수함 · 회신으로 기록함)를 읽는다. 처리했으면 할 일 버튼 대신 그 줄을 보인다
  const [mailState, setMailState] = useState(null);
  const ownerMailId = sel?.action?.ownerMailId;
  useEffect(() => {
    setMailState(null);
    if (!ownerMailId) return undefined;
    let live = true;
    ownerMailState(ownerMailId).then(state => live && setMailState({ id: ownerMailId, ...state }), () => {});
    return () => { live = false; };
  }, [ownerMailId]);
  return <InboxView openAlert={open} chLabel={chLabel} composing={composing} doneTo={doneTo} folder={folder} inbox={inbox} isScheduler={isScheduler} list={list} pickFolder={pickFolder} role={role} sel={sel} sent={sent} setComposing={setComposing} setDoneTo={setDoneTo} setSelId={setSelId} setViewing={view} unreadIn={unreadIn} viewing={viewing} ownerOpen={ownerOpen} setOwnerOpen={setOwnerOpen} ownerSent={ownerSent} taking={taking} takeMail={takeMail} mailDone={mailState?.id === ownerMailId ? ownerMailDone(mailState) : null} deleting={deleting} deleteMail={deleteMail} />;
}
export default Inbox;
