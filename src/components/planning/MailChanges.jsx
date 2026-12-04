import ownedStyles from "../reports/reports.module.css";
import { useApp } from "../../stores/AppProvider.jsx";
import { useInbox } from "../../hooks/useInbox.js";
import { useState } from "react";
import { Icon, Button, Checkbox, Dialog, DialogBody } from "@blueprintjs/core";
import St from "../common/St.jsx";
import { changeText } from "../../utils/incidents.js";
import { withStyles, useCssClassNames } from "../../styles/StyleScope.jsx";
import styles from "./planning.module.css";
/** 11-25 받은 메일의 조건 변경 요청: 여기서 바로 반영하거나 반영하지 않기로 정한다. 반영하면 계획 조건에 들어가고, 후보는 「다시 계산」해야 바뀐다 */
/**
 * 11-26 받은 메일의 조건 변경: 체크리스트로 반영할 메일을 고르고, 화면 위 「후보 비교」를 누르면 한꺼번에 결정한다
 *   (체크한 것 반영 · 나머지 반영 안 함 → 바뀐 조건으로 후보를 다시 계산하고 후보 비교로). 결정 뒤에는 「결정 되돌리기」.
 *   메일을 누르면 원본이 팝업으로 뜬다.
 */
function MailChanges({
  scen,
  pick,
  setPick
}) {
  const cx = useCssClassNames([styles, ownedStyles]);
  const {
    isScheduler,
    pendingIncs,
    mailDecision,
    undoMailDecision
  } = useApp();
  const {
    alerts
  } = useInbox();
  const rows = alerts.filter(a => a.channel === 'incident' && a.incId);
  const [reading, setReading] = useState(null);
  if (!rows.length) return null;
  const pendingIds = new Set(pendingIncs.map(i => i.id));
  return <section className={cx("pi-mail")} data-tour="mail-changes">
      <header className={cx("pi-mail-head")}>
        <Icon icon="envelope" size={14} />
        <b>메일로 요청받은 조건 변경</b>
        <span className={cx("pi-mail-btns")}>
          {mailDecision && <Button size="small" variant="minimal" icon="undo" disabled={!isScheduler} onClick={undoMailDecision}>결정 되돌리기</Button>}
        </span>
      </header>
      <ul>
        {rows.map(a => {
        const inc = scen.incidents.find(i => i.id === a.incId);
        const open = pendingIds.has(a.incId);
        return <li key={a.id} className={cx(open ? pick[a.incId] ? 'picked' : '' : a.status)}>
              <span className={cx("pi-mail-check")}>
                {open ? <Checkbox checked={Boolean(pick[a.incId])} disabled={!isScheduler || !inc?.change} aria-label={`${inc?.kind ?? ''} 반영`} onChange={e => {
              const on = e.currentTarget.checked;
              setPick(p => ({
                ...p,
                [a.incId]: on
              }));
            }} /> : a.status === 'applied' ? <St tone="ok">반영함</St> : <St tone="idle">반영 안 함</St>}
              </span>
              <span className={cx("pi-mail-kind")}>{inc?.kind ?? '변경'}</span>
              <button type="button" className={cx("pi-mail-body")} onClick={() => setReading(a)} title="메일 원본 보기">
                <b>{inc ? changeText(scen, inc) : a.title}</b>
                <small>{a.from} · {a.at}</small>
              </button>
            </li>;
      })}
      </ul>
      <Dialog isOpen={Boolean(reading)} onClose={() => setReading(null)} title={reading?.subject} icon="envelope" className={cx("pi-mail-dialog")}>
        {reading && <DialogBody>
            <div className={cx("ml-paper")}>
              <dl className={cx("ml-head")}>
                <dt>보낸 사람</dt><dd>{reading.from} &lt;{reading.fromAddr}&gt;</dd>
                <dt>받은 시각</dt><dd className={cx("num")}>{reading.at}</dd>
                <dt>제목</dt><dd className={cx("strong")}>{reading.subject}</dd>
              </dl>
              <pre className={cx("ml-preview")}>{reading.body}</pre>
            </div>
          </DialogBody>}
      </Dialog>
    </section>;
}
export default withStyles(MailChanges, [styles, ownedStyles]);
