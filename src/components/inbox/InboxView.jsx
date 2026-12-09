import Chip from "../common/Chip.jsx";
import MailPreview from "../reports/primitives/MailPreview.jsx";
import MailFiles from "../reports/primitives/MailFiles.jsx";
import MailHead from "../reports/primitives/MailHead.jsx";
import MailPaper from "../reports/primitives/MailPaper.jsx";
import InboxPage from "./primitives/InboxPage.jsx";
import styled from "@emotion/styled";
import Screen from "../common/Screen.jsx";
import Panel from "../common/Panel.jsx";
import { Button, Icon, NonIdealState, Alert, Tag } from "@blueprintjs/core";
import { ws } from "../../stores/workspace.js";
import St from "../common/St.jsx";
import { ME } from "../../utils/views/Inbox.js";
import AttachmentButtons from "../mail/AttachmentButtons.jsx";
import MailBody from "../mail/MailBody.jsx";
import Compose from "./Compose.jsx";
import AttachmentDialog from "../mail/AttachmentDialog.jsx";
import OwnerMailDialog from "./OwnerMailDialog.jsx";
function InboxView({
  openAlert,
  chLabel,
  composing,
  doneTo,
  folder,
  inbox,
  isScheduler,
  list,
  pickFolder,
  role,
  sel,
  sent,
  setComposing,
  setDoneTo,
  setSelId,
  setViewing,
  unreadIn,
  viewing,
  ownerOpen,
  setOwnerOpen,
  ownerSent,
  taking,
  takeMail,
  mailDone,
  deleting,
  deleteMail
}) {
  return <Screen tab="inbox" title="메일함" bodyClass="inbox-page" bodyAs={InboxPage}>
      <InboxGrid className={"mb-grid"}>
        <Panel code="MAILBOX" title="메일함">
          {isScheduler && <InboxComposeBtn className={"mb-compose-btn"}><Button fill icon="edit" onClick={() => setComposing(true)}>메일 쓰기</Button></InboxComposeBtn>}
          {role?.id === 'payer' && <InboxComposeBtn className={"mb-compose-btn"}><Button fill icon="envelope" onClick={() => setOwnerOpen(true)} title="선주가 보낸 청구 메일을 메일함에 넣습니다(시연)">선주 메일 받기</Button></InboxComposeBtn>}
          <InboxChannels className={"inbox-channels"}>
            <li><InboxChannel type="button" className={`inbox-channel ${folder === 'in' ? 'on' : ''}`} onClick={() => pickFolder('in')}><Icon icon="inbox" size={14} /><span>받은메일함</span>{unreadIn('all') > 0 && <InboxCount className={"num inbox-count"}>{unreadIn('all')}</InboxCount>}</InboxChannel></li>
            {isScheduler && <li><InboxChannel type="button" className={`inbox-channel ${folder === 'out' ? 'on' : ''}`} onClick={() => pickFolder('out')}><Icon icon="send-message" size={14} /><span>보낸메일함</span><InboxTotal className={"num faint mb-total"}>{ws.sent.length}</InboxTotal></InboxChannel></li>}
          </InboxChannels>
        </Panel>

        <Panel code={folder === 'in' ? 'INBOX' : 'SENT'} title={folder === 'in' ? '받은메일함' : '보낸메일함'} desc={`${list.length}통`} data-tour="inbox-list">
          {list.length === 0 ? <InboxEmpty className={"inbox-empty"} icon={folder === 'in' ? 'inbox' : 'send-message'} title={folder === 'in' ? '받은 메일이 없습니다' : '보낸 메일이 없습니다'} description={folder === 'in' ? role?.id === 'payer' ? '선주 청구 메일과, 계약 담당이 청구에 쓴 계약 값을 바꾼 알림이 여기에 쌓입니다.' : role?.id === 'contract' ? '스케줄러가 계약 값 확인을 요청하면 여기에 쌓입니다.' : '현장 메일과 확정 알림이 오면 여기에 쌓입니다.' : '「확정 통보 메일」에서 부서별로 보내면 여기에 남습니다.'} /> : <InboxList className={"mb-list"}>
              {folder === 'in' ? inbox.map(a => <li key={a.id}>
                  <InboxRow type="button" className={`mb-row ${sel?.id === a.id ? 'on' : ''} ${a.status === 'new' ? 'unread' : ''}`} onClick={() => setSelId(a.id)}>
                    <InboxRowTop className={"mb-row-top"}><InboxDot className={`mb-dot ${a.status === 'new' ? 'on' : ''}`} /><InboxFrom className={"mb-from"}>{a.from}</InboxFrom><span className={"tiny faint num"}>{a.at}</span></InboxRowTop>
                    <InboxSubject className={"mb-subject"}>{a.subject}</InboxSubject>
                    <InboxRowTags className={"mb-row-tags"}><Chip className={`chip ${a.channel === 'incident' ? 'amber' : ''}`}>{a.action?.ownerMailId && a.action?.claimId ? '선주 회신' : chLabel(a.channel)}</Chip>
                      {a.status === 'applied' && <St tone="ok">반영</St>}{a.status === 'dismissed' && <St tone="idle">반영하지 않음</St>}</InboxRowTags>
                  </InboxRow>
                </li>) : sent.map(m => <li key={m.id}>
                  <InboxRow type="button" className={`mb-row ${sel?.id === m.id ? 'on' : ''}`} onClick={() => setSelId(m.id)}>
                    <InboxRowTop className={"mb-row-top"}><InboxFrom className={"mb-from"}>받는 사람: {m.toName}</InboxFrom><span className={"tiny faint num"}>{m.at.slice(5, 16)}</span></InboxRowTop>
                    <InboxSubject className={"mb-subject"}>{m.subject}</InboxSubject>
                    <InboxRowTags className={"mb-row-tags"}><Chip className={"chip"}>{m.kind === 'notice' ? `확정 통보 v${m.planNo}` : '직접 쓴 메일'}</Chip>{m.attachments.length > 0 && <span className={"tiny muted"}><Icon icon="paperclip" size={11} /> {m.attachments.length}</span>}</InboxRowTags>
                  </InboxRow>
                </li>)}
            </InboxList>}
        </Panel>

        <Panel code="READ" title="메일 보기" bodyClass="mb-read-body" bodyAs={InboxReadBody} actions={folder === 'in' && sel?.serverId && <>
            {deleting.error && <span className={"small c-red"} role="alert">{deleting.error}</span>}
            <Button size="small" variant="minimal" icon="trash" text="삭제" loading={deleting.busy} onClick={() => deleteMail(sel)} />
          </>}>
          {!sel ? <InboxEmpty className={"inbox-empty"} icon="envelope" title="메일을 고르십시오" /> : folder === 'in' ? <InboxRead className={"mb-read"}>
              {/* 11-25 확정 통보 메일 미리보기와 같은 메일 종이로 그린다 */}
              <MailPaperWrap className={"ml-paper-wrap"}>
                <MailPaper className={"ml-paper"}>
                  <MailHead className={"ml-head"}>
                    <dt>보낸 사람</dt><dd>{sel.from} &lt;{sel.fromAddr}&gt;</dd>
                    <dt>받는 사람</dt><dd>{ME[role?.id] ?? '-'}</dd>
                    <dt>받은 시각</dt><dd className={"num"}>{sel.at}</dd>
                    <dt>제목</dt><dd className={"strong"}>{sel.subject}</dd>
                    {sel.attachments?.length > 0 && <><dt>첨부</dt><MailFiles className={"ml-files"}><AttachmentButtons files={sel.attachments} onOpen={setViewing} /></MailFiles></>}
                  </MailHead>
                  {(() => {
                const p = sel.planNo && ws.plans.find(x => x.no === sel.planNo);
                return p ? <MailBody text={sel.body} plan={p} /> : <MailPreview className={"ml-preview"}>{sel.body}</MailPreview>;
              })()}
                  {sel.action?.tab === 'terms' && <InboxGo className={"mb-go"}><Button intent="primary" icon="arrow-right" text={sel.action.dealId ? `계약 거래 ${sel.action.dealId} 열기` : '계약 검토 열기'} onClick={() => openAlert(sel)} /></InboxGo>}
                  {/* 처리한 선주 메일: 할 일 버튼 대신 처리 표시(청구는 계속 열 수 있음) */}
                  {mailDone && <InboxGo className={"mb-go"}><Tag minimal intent="success" icon="tick">{mailDone}</Tag></InboxGo>}
                  {sel.action?.claimId && <InboxGo className={"mb-go"}><Button intent={mailDone ? 'none' : 'primary'} icon="arrow-right" text={sel.action.ownerMailId && !mailDone ? `청구 ${sel.action.claimId} 열기 — 선주 회신으로 기록` : `청구 ${sel.action.claimId} 검토 열기`} onClick={() => openAlert(mailDone ? { ...sel, action: { tab: 'claim', claimId: sel.action.claimId } } : sel)} /></InboxGo>}
                  {/* 선주 회신이면 그 청구로 가는 것이 먼저이고, 같은 선주의 새 청구일 때만 접수한다 */}
                  {sel.action?.ownerMailId && !mailDone && <InboxGo className={"mb-go"}>
                      <Button intent={sel.action.claimId ? 'none' : 'primary'} icon="import" text={sel.action.claimId ? '새 청구로 접수' : '청구로 접수'} loading={taking.busy} onClick={() => takeMail(sel)} />
                      {taking.error && <span className={"small c-red"} role="alert">{taking.error} {!sel.action.claimId && <Button small variant="minimal" text="청구 목록 열기" onClick={() => openAlert(sel)} />}</span>}
                    </InboxGo>}
                </MailPaper>
              </MailPaperWrap>
            </InboxRead> : <InboxRead className={"mb-read"}>
              {/* 11-25 확정 통보 메일 미리보기와 같은 메일 종이로 그린다 */}
              <MailPaperWrap className={"ml-paper-wrap"}>
                <MailPaper className={"ml-paper"}>
                  <MailHead className={"ml-head"}>
                    <dt>받는 사람</dt><dd>{sel.toName} &lt;{sel.to}&gt;</dd>
                    <dt>보낸 시각</dt><dd className={"num"}>{sel.at}, {sel.who}</dd>
                    <dt>제목</dt><dd className={"strong"}>{sel.subject}</dd>
                    {sel.attachments.length > 0 && <><dt>첨부</dt><MailFiles className={"ml-files"}><AttachmentButtons files={sel.attachments} onOpen={setViewing} /></MailFiles></>}
                  </MailHead>
                  {(() => {
                const p = sel.planNo && ws.plans.find(x => x.no === sel.planNo);
                return p ? <MailBody text={sel.body} plan={p} /> : <MailPreview className={"ml-preview"}>{sel.body}</MailPreview>;
              })()}
                </MailPaper>
              </MailPaperWrap>
            </InboxRead>}
        </Panel>
      </InboxGrid>
      <Compose open={composing} onClose={() => setComposing(false)} onSent={setDoneTo} />
      <OwnerMailDialog open={ownerOpen} onClose={() => setOwnerOpen(false)} onSent={ownerSent} />
      <MailConfirmMailDone isOpen={!!doneTo} icon="tick-circle" intent="success" className={"ml-confirm ml-done"} confirmButtonText="확인" onConfirm={() => setDoneTo(null)} onClose={() => setDoneTo(null)} canEscapeKeyCancel canOutsideClickCancel>
        <p>전송을 완료했습니다.<br /><b>{doneTo}</b></p>
      </MailConfirmMailDone>
      <AttachmentDialog file={viewing} plan={sel?.planNo ? ws.plans.find(x => x.no === sel.planNo) : null} onClose={() => setViewing(null)} />
    </Screen>;
}
export default InboxView;
const InboxEmpty = styled(NonIdealState)`
  padding: 48px 0;
`;
const InboxGrid = styled.div`
  display: grid;
  grid-template-columns: 200px minmax(0, 4fr) minmax(0, 5fr);
  grid-template-rows: minmax(0, 1fr);
  gap: 10px;
  align-items: stretch;
  /* 12-07 세 칸 모두 화면 높이에 고정, 넘치면 칸마다 스크롤(Panel 몸통이 overflow: auto) */
  flex: 1;
  min-height: 0;
`;
const InboxComposeBtn = styled.div`
  padding: 10px 12px 4px;
`;
const InboxChannels = styled.ul`
  margin: 0;
  padding: 6px 0;
  list-style: none;
`;
const InboxChannel = styled.button`
  width: 100%;
  display: flex;
  align-items: center;
  gap: 9px;
  height: 32px;
  padding: 0 12px;
  border: 0;
  background: none;
  color: var(--fg-2);
  font-size: calc(13px * var(--fs));
  text-align: left;
  cursor: pointer;

  &:hover {
    background: var(--bg-3);
    color: var(--fg);
  }
  &.on {
    background: var(--accent-wash);
    color: var(--fg);
  }
  &.on .bp6-icon {
    color: var(--accent);
  }
  &.sub {
    height: 28px;
    padding-left: 32px;
    font-size: calc(12.5px * var(--fs));
  }
  &.hot {
    color: var(--amber);
  }
  &:focus {
    outline: none;
  }
  &:focus-visible {
    outline: 1px solid var(--accent);
    outline-offset: -1px;
  }
`;
const InboxCount = styled.span`
  margin-left: auto;
  min-width: 20px;
  padding: 0 5px;
  border: 1px solid var(--line-2);
  font-size: calc(10.5px * var(--fs));
  text-align: center;
  color: var(--fg);

  &.hot {
    border-color: var(--amber);
    background: var(--amber);
    color: #fff;
  }
`;
const InboxTotal = styled.span`
  margin-left: auto;
  font-size: calc(11px * var(--fs));
`;
const InboxList = styled.ul`
  margin: 0;
  padding: 0;
  list-style: none;
`;
const InboxRow = styled.button`
  width: 100%;
  display: grid;
  gap: 3px;
  padding: 10px 14px;
  border: 0;
  border-bottom: 1px solid var(--line);
  background: none;
  color: var(--fg-2);
  text-align: left;
  cursor: pointer;

  &:hover {
    background: var(--bg-3);
  }
  &.on {
    background: var(--accent-wash);
  }
  &.unread .mb-from {
    color: var(--fg);
    font-weight: 600;
  }
  &.unread .mb-subject {
    color: var(--fg);
    font-weight: 600;
  }
  &:focus {
    outline: none;
  }
  &:focus-visible {
    outline: 1px solid var(--accent);
    outline-offset: -1px;
  }
  &.on .mb-from {
    color: var(--fg);
    font-weight: 700;
  }
  &.on .mb-subject {
    color: var(--fg);
    font-weight: 700;
  }
`;
const InboxRowTop = styled.span`
  display: flex;
  align-items: center;
  gap: 8px;

  & .num {
    margin-left: auto;
    white-space: nowrap;
  }
`;
const InboxDot = styled.i`
  width: 7px;
  height: 7px;
  border-radius: 50%;
  background: transparent;
  flex: none;

  &.on {
    background: var(--accent);
  }
`;
const InboxFrom = styled.span`
  font-size: calc(12.5px * var(--fs));
  overflow: hidden;
  text-overflow: ellipsis;
  white-space: nowrap;
`;
const InboxSubject = styled.span`
  font-size: calc(13px * var(--fs));
  color: var(--fg);
  line-height: 1.45;
  display: -webkit-box;
  -webkit-line-clamp: 2;
  -webkit-box-orient: vertical;
  overflow: hidden;
`;
const InboxRowTags = styled.span`
  display: flex;
  align-items: center;
  gap: 6px;

  & .chip {
    font-family: var(--sans);
  }
`;
const InboxReadBody = styled.div`
  background: var(--bg-1);
`;
const InboxRead = styled.article`
  padding: 14px 16px;

  & h3 {
    margin: 0 0 10px;
    font-size: calc(16px * var(--fs));
    line-height: 1.4;
  }
  & {
    padding: 0;
  }
  & .ml-paper-wrap {
    padding: 14px;
  }
  & .ml-paper .ml-file.static {
    display: inline-flex;
    align-items: center;
    gap: 5px;
    height: 28px;
    padding: 0 10px;
    border: 1px solid var(--p-line2);
    border-radius: 3px;
    background: var(--p-head);
    color: var(--p-fg);
    font-size: calc(12px * var(--fs));
  }
  & .mb-decide {
    margin: 0 14px 14px;
  }
  & .mb-actions {
    margin: 0 14px 14px;
  }
`;
const MailPaperWrap = styled.div`
  padding: 16px;
  background: var(--bg-1);
`;
const MailConfirmMailDone = styled(Alert)`
  & .bp6-alert-body .bp6-icon {
    color: var(--accent);
  }
  & p {
    margin: 0;
    word-break: keep-all;
    font-size: calc(15px * var(--fs));
    line-height: 1.6;
  }
  & .bp6-alert-body .bp6-icon {
    color: var(--green);
  }
`;
const InboxGo = styled.div`
  margin-top: 14px;
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  gap: 10px;
`;
