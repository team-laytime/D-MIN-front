import { useApp } from "../../stores/AppProvider.jsx";
import { useWorkspace, ws, markRead } from "../../stores/workspace.js";
import { useInbox } from "../../hooks/useInbox.js";
import { useState, useEffect } from "react";
import { CHANNELS } from "../../stores/inbox.js";
import InboxView from "./InboxView.jsx";
import { withStyles } from "../../styles/StyleScope.jsx";
import styles from "../reports/reports.module.css";
import styles1 from "./inbox.module.css";
function Inbox() {
  const {
    isScheduler,
    role
  } = useApp();
  useWorkspace();
  const {
    alerts
  } = useInbox();
  const [folder, setFolder] = useState('in');
  const [selId, setSelId] = useState(null);
  const [composing, setComposing] = useState(false);
  const [viewing, setViewing] = useState(null); // 열어 본 첨부
  const [doneTo, setDoneTo] = useState(null); // 메일 쓰기로 보낸 뒤 완료 창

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
  return <InboxView chLabel={chLabel} composing={composing} doneTo={doneTo} folder={folder} inbox={inbox} isScheduler={isScheduler} list={list} pickFolder={pickFolder} role={role} sel={sel} sent={sent} setComposing={setComposing} setDoneTo={setDoneTo} setSelId={setSelId} setViewing={setViewing} unreadIn={unreadIn} viewing={viewing} />;
}
export default withStyles(Inbox, [styles, styles1]);
