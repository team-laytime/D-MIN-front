import Screen from "../common/Screen.jsx";
import Panel from "../common/Panel.jsx";
import { Button, Icon, NonIdealState, Alert } from "@blueprintjs/core";
import { ws } from "../../stores/workspace.js";
import St from "../common/St.jsx";
import { ME } from "../../utils/views/Inbox.js";
import AttachmentButtons from "../mail/AttachmentButtons.jsx";
import MailBody from "../mail/MailBody.jsx";
import Compose from "./Compose.jsx";
import AttachmentDialog from "../mail/AttachmentDialog.jsx";
import { withStyles, useCssClassNames } from "../../styles/StyleScope.jsx";
import styles from "../reports/reports.module.css";
import styles1 from "./inbox.module.css";
function InboxView({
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
  viewing
}) {
  const cx = useCssClassNames([styles, styles1]);
  return <Screen tab="inbox" title="메일함" bodyClass="inbox-page">
      <div className={cx("mb-grid")}>
        <Panel code="MAILBOX" title="메일함">
          {isScheduler && <div className={cx("mb-compose-btn")}><Button fill icon="edit" onClick={() => setComposing(true)}>메일 쓰기</Button></div>}
          <ul className={cx("inbox-channels")}>
            <li><button type="button" className={cx(`inbox-channel ${folder === 'in' ? 'on' : ''}`)} onClick={() => pickFolder('in')}><Icon icon="inbox" size={14} /><span>받은메일함</span>{unreadIn('all') > 0 && <span className={cx("num inbox-count")}>{unreadIn('all')}</span>}</button></li>
            {isScheduler && <li><button type="button" className={cx(`inbox-channel ${folder === 'out' ? 'on' : ''}`)} onClick={() => pickFolder('out')}><Icon icon="send-message" size={14} /><span>보낸메일함</span><span className={cx("num faint mb-total")}>{ws.sent.length}</span></button></li>}
          </ul>
        </Panel>

        <Panel code={folder === 'in' ? 'INBOX' : 'SENT'} title={folder === 'in' ? '받은메일함' : '보낸메일함'} desc={`${list.length}통`} data-tour="inbox-list">
          {list.length === 0 ? <NonIdealState className={cx("inbox-empty")} icon={folder === 'in' ? 'inbox' : 'send-message'} title={folder === 'in' ? '받은 메일이 없습니다' : '보낸 메일이 없습니다'} description={folder === 'in' ? '현장 메일과 확정 알림이 오면 여기에 쌓입니다.' : '「확정 통보 메일」에서 부서별로 보내면 여기에 남습니다.'} /> : <ul className={cx("mb-list")}>
              {folder === 'in' ? inbox.map(a => <li key={a.id}>
                  <button type="button" className={cx(`mb-row ${sel?.id === a.id ? 'on' : ''} ${a.status === 'new' ? 'unread' : ''}`)} onClick={() => setSelId(a.id)}>
                    <span className={cx("mb-row-top")}><i className={cx(`mb-dot ${a.status === 'new' ? 'on' : ''}`)} /><span className={cx("mb-from")}>{a.from}</span><span className={cx("tiny faint num")}>{a.at}</span></span>
                    <span className={cx("mb-subject")}>{a.subject}</span>
                    <span className={cx("mb-row-tags")}><span className={cx(`chip ${a.channel === 'incident' ? 'amber' : ''}`)}>{chLabel(a.channel)}</span>
                      {a.status === 'applied' && <St tone="ok">반영</St>}{a.status === 'dismissed' && <St tone="idle">반영 안 함</St>}</span>
                  </button>
                </li>) : sent.map(m => <li key={m.id}>
                  <button type="button" className={cx(`mb-row ${sel?.id === m.id ? 'on' : ''}`)} onClick={() => setSelId(m.id)}>
                    <span className={cx("mb-row-top")}><span className={cx("mb-from")}>받는 사람: {m.toName}</span><span className={cx("tiny faint num")}>{m.at.slice(5, 16)}</span></span>
                    <span className={cx("mb-subject")}>{m.subject}</span>
                    <span className={cx("mb-row-tags")}><span className={cx("chip")}>{m.kind === 'notice' ? `확정 통보 v${m.planNo}` : '직접 쓴 메일'}</span>{m.attachments.length > 0 && <span className={cx("tiny muted")}><Icon icon="paperclip" size={11} /> {m.attachments.length}</span>}</span>
                  </button>
                </li>)}
            </ul>}
        </Panel>

        <Panel code="READ" title="메일 보기" bodyClass="mb-read-body">
          {!sel ? <NonIdealState className={cx("inbox-empty")} icon="envelope" title="메일을 고르십시오" /> : folder === 'in' ? <article className={cx("mb-read")}>
              {/* 11-25 확정 통보 메일 미리보기와 같은 메일 종이로 그린다 */}
              <div className={cx("ml-paper-wrap")}>
                <div className={cx("ml-paper")}>
                  <dl className={cx("ml-head")}>
                    <dt>보낸 사람</dt><dd>{sel.from} &lt;{sel.fromAddr}&gt;</dd>
                    <dt>받는 사람</dt><dd>{ME[role?.id] ?? '-'}</dd>
                    <dt>받은 시각</dt><dd className={cx("num")}>{sel.at}</dd>
                    <dt>제목</dt><dd className={cx("strong")}>{sel.subject}</dd>
                    {sel.attachments?.length > 0 && <><dt>첨부</dt><dd className={cx("ml-files")}><AttachmentButtons files={sel.attachments} onOpen={setViewing} /></dd></>}
                  </dl>
                  {(() => {
                const p = sel.planNo && ws.plans.find(x => x.no === sel.planNo);
                return p ? <MailBody text={sel.body} plan={p} /> : <pre className={cx("ml-preview")}>{sel.body}</pre>;
              })()}
                </div>
              </div>
            </article> : <article className={cx("mb-read")}>
              {/* 11-25 확정 통보 메일 미리보기와 같은 메일 종이로 그린다 */}
              <div className={cx("ml-paper-wrap")}>
                <div className={cx("ml-paper")}>
                  <dl className={cx("ml-head")}>
                    <dt>받는 사람</dt><dd>{sel.toName} &lt;{sel.to}&gt;</dd>
                    <dt>보낸 시각</dt><dd className={cx("num")}>{sel.at}, {sel.who}</dd>
                    <dt>제목</dt><dd className={cx("strong")}>{sel.subject}</dd>
                    {sel.attachments.length > 0 && <><dt>첨부</dt><dd className={cx("ml-files")}><AttachmentButtons files={sel.attachments} onOpen={setViewing} /></dd></>}
                  </dl>
                  {(() => {
                const p = sel.planNo && ws.plans.find(x => x.no === sel.planNo);
                return p ? <MailBody text={sel.body} plan={p} /> : <pre className={cx("ml-preview")}>{sel.body}</pre>;
              })()}
                </div>
              </div>
            </article>}
        </Panel>
      </div>
      <Compose open={composing} onClose={() => setComposing(false)} onSent={setDoneTo} />
      <Alert isOpen={!!doneTo} icon="tick-circle" intent="success" className={cx("ml-confirm ml-done")} confirmButtonText="확인" onConfirm={() => setDoneTo(null)} onClose={() => setDoneTo(null)} canEscapeKeyCancel canOutsideClickCancel>
        <p>전송을 완료했습니다.<br /><b>{doneTo}</b></p>
      </Alert>
      <AttachmentDialog file={viewing} plan={sel?.planNo ? ws.plans.find(x => x.no === sel.planNo) : null} onClose={() => setViewing(null)} />
    </Screen>;
}
export default withStyles(InboxView, [styles, styles1]);
