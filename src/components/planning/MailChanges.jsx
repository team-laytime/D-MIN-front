import MailPreview from "../reports/primitives/MailPreview.jsx";
import MailHead from "../reports/primitives/MailHead.jsx";
import MailPaper from "../reports/primitives/MailPaper.jsx";
import styled from "@emotion/styled";
import { useApp } from "../../stores/AppProvider.jsx";
import { useInbox } from "../../hooks/useInbox.js";
import { useState } from "react";
import { Icon, Button, Checkbox, Dialog, DialogBody } from "@blueprintjs/core";
import St from "../common/St.jsx";
import { changeText } from "../../utils/incidents.js";
/** 11-25 받은 메일의 조건 변경 요청: 여기서 바로 반영하거나 반영하지 않기로 정한다. 반영하면 계획 조건에 들어가고, 후보는 「다시 계산」해야 바뀐다 */
/**
 * 11-26 받은 메일의 조건 변경: 체크리스트로 반영할 메일을 고르고, 화면 위 「후보 비교」를 누르면 한꺼번에 결정한다
 *   (체크한 것 반영 · 나머지 반영 안 함 → 바뀐 조건으로 후보를 다시 계산하고 후보 비교로). 결정 뒤에는 「결정 되돌리기」.
 *   메일을 누르면 원본이 팝업으로 뜬다.
 */
// 12-07 반영한 요청이 후보에 들어갔는지(계획 조건 화면의 계산 상태 ok · run · warn · bad)
const WHERE = {
  ok: '지금 후보에 반영됨',
  run: '후보 계산 중',
  warn: '「계산하기」를 누르면 후보에 반영',
  bad: '「계산하기」를 누르면 후보에 반영'
};
function MailChanges({
  scen,
  pick,
  setPick,
  calcState = 'ok'
}) {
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
  const pickedN = pendingIncs.filter(i => pick[i.id]).length;
  return <PiMail className={"pi-mail"} data-tour="mail-changes">
      <PiMailHead className={"pi-mail-head"}>
        <Icon icon="envelope" size={14} />
        <b>메일로 요청받은 조건 변경</b>
        <PiMailBtns className={"pi-mail-btns"}>
          {mailDecision && <Button size="small" variant="minimal" icon="undo" disabled={!isScheduler} onClick={undoMailDecision}>결정 되돌리기</Button>}
        </PiMailBtns>
      </PiMailHead>
      <ul>
        {rows.map(a => {
        const inc = scen.incidents.find(i => i.id === a.incId);
        const open = pendingIds.has(a.incId);
        return <li key={a.id} className={open ? pick[a.incId] ? 'picked' : '' : a.status}>
              <PiMailCheck className={"pi-mail-check"}>
                {open ? <Checkbox checked={Boolean(pick[a.incId])} disabled={!isScheduler || !inc?.change} aria-label={`${inc?.kind ?? ''} 반영`} onChange={e => {
              const on = e.currentTarget.checked;
              setPick(p => ({
                ...p,
                [a.incId]: on
              }));
            }} /> : a.status === 'applied' ? <St tone="ok">반영함</St> : <St tone="idle">반영 안 함</St>}
              </PiMailCheck>
              <PiMailKind className={"pi-mail-kind"}>{inc?.kind ?? '변경'}</PiMailKind>
              <PiMailBody type="button" className={"pi-mail-body"} onClick={() => setReading(a)} title="메일 원본 보기">
                <b>{inc ? changeText(scen, inc) : a.title}</b>
                <small>{a.from} · {a.at}</small>
                {!open && a.status === 'applied' && <em className={`pi-mail-where ${calcState === 'ok' ? 'on' : ''}`}>{inc?.appliedVersion ? `계획 조건 v${inc.appliedVersion}에 들어감 · ` : '계획 조건에 들어감 · '}{WHERE[calcState] ?? WHERE.ok}</em>}
              </PiMailBody>
            </li>;
      })}
      </ul>
      {pendingIncs.length > 0 && <PiMailFoot className={"small muted"}>
          {pickedN ? <>체크한 <b>{pickedN}건</b>은 「계산하기」를 누르면 계획 조건에 넣고 후보를 다시 계산합니다.</> : <>반영할 요청을 체크하세요.</>} 체크하지 않은 요청은 반영 안 함으로 정해집니다.
        </PiMailFoot>}
      <PiMailDialog isOpen={Boolean(reading)} onClose={() => setReading(null)} title={reading?.subject} icon="envelope" className={"pi-mail-dialog"}>
        {reading && <DialogBody>
            <MailPaper className={"ml-paper"}>
              <MailHead className={"ml-head"}>
                <dt>보낸 사람</dt><dd>{reading.from} &lt;{reading.fromAddr}&gt;</dd>
                <dt>받은 시각</dt><dd className={"num"}>{reading.at}</dd>
                <dt>제목</dt><dd className={"strong"}>{reading.subject}</dd>
              </MailHead>
              <MailPreview className={"ml-preview"}>{reading.body}</MailPreview>
            </MailPaper>
          </DialogBody>}
      </PiMailDialog>
    </PiMail>;
}
export default MailChanges;
const PiMail = styled.section`
  border: 1px solid var(--line-2);
  background: var(--bg-2);

  & ul {
    list-style: none;
    margin: 0;
    padding: 0;
    display: grid;
    grid-template-columns: max-content max-content minmax(0, 1fr);
  }
  & li {
    grid-column: 1 / -1;
    display: grid;
    grid-template-columns: subgrid;
    align-items: center;
    column-gap: 10px;
    padding: 8px 12px;
    border-bottom: 1px solid var(--line);
  }
  & li:last-child {
    border-bottom: 0;
  }
  & li.applied {
    background: var(--green-wash);
  }
  & li.dismissed {
    opacity: 0.6;
  }
  & li.applied .pi-mail-kind {
    color: var(--green);
    border-color: color-mix(in srgb, var(--green) 50%, transparent);
  }
  & li.picked {
    background: color-mix(in srgb, var(--accent) 7%, transparent);
  }
`;
const PiMailHead = styled.header`
  display: flex;
  align-items: center;
  gap: 8px;
  min-height: 36px;
  padding: 0 12px;
  border-bottom: 1px solid var(--line-2);
  background: var(--bg-3);
  font-size: calc(13px * var(--fs));
  color: var(--fg);

  & .bp6-icon {
    color: var(--fg-3);
  }
`;
const PiMailBtns = styled.span`
  margin-left: auto;
  display: inline-flex;
  gap: 6px;
`;
const PiMailCheck = styled.span`
  & .bp6-control {
    margin: 0;
  }
`;
const PiMailKind = styled.span`
  justify-self: start;
  padding: 1px 7px;
  border: 1px solid color-mix(in srgb, var(--amber) 50%, transparent);
  color: var(--amber);
  font: 600 calc(11px * var(--fs)) var(--sans);
  white-space: nowrap;
`;
const PiMailBody = styled.button`
  display: flex;
  flex-direction: column;
  gap: 2px;
  min-width: 0;
  font-size: calc(12.5px * var(--fs));
  padding: 0;
  border: 0;
  background: none;
  color: inherit;
  text-align: left;
  cursor: pointer;

  &:hover b {
    text-decoration: underline;
  }
  & .pi-mail-where {
    display: block;
    font-style: normal;
    font-size: calc(11.5px * var(--fs));
    color: var(--amber);
  }
  & .pi-mail-where.on {
    color: var(--green);
  }
  & small {
    color: var(--fg-3);
    font-size: calc(11px * var(--fs));
    overflow: hidden;
    text-overflow: ellipsis;
    white-space: nowrap;
  }
`;
const PiMailDialog = styled(Dialog)`
  width: 640px;

  & .ml-paper {
    margin: 0;
  }
`;
const PiMailFoot = styled.p`
  margin: 6px 0 0;
`;
