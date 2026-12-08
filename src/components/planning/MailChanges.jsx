import MailPreview from "../reports/primitives/MailPreview.jsx";
import MailHead from "../reports/primitives/MailHead.jsx";
import MailPaper from "../reports/primitives/MailPaper.jsx";
import styled from "@emotion/styled";
import { useApp } from "../../stores/AppProvider.jsx";
import { useInbox } from "../../hooks/useInbox.js";
import { useState } from "react";
import { Icon, Button, Checkbox, Dialog, DialogBody } from "@blueprintjs/core";
import { changeText } from "../../utils/incidents.js";
/**
 * 받은 메일의 조건 변경: 반영할 요청을 체크한다. 체크는 결정이 아니다(서버 ADR 0044) — 언제든 바꿀 수 있고, 후보 비교의 체크와 같은 상태다.
 *   「계산하기」를 누르면 체크한 요청을 넣은 후보를 계산해 보고, 계획 조건에는 확정할 때 체크한 것만 반영한다.
 *   이미 결정한 요청(확정 등)은 반영함 · 반영하지 않음으로 보인다. 메일을 누르면 원본이 팝업으로 뜬다.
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
  calcState = 'ok'
}) {
  const {
    isScheduler,
    pendingIncs,
    mailDecision,
    undoMailDecision,
    condSel,
    toggleCondition
  } = useApp();
  const {
    alerts
  } = useInbox();
  const rows = alerts.filter(a => a.channel === 'incident' && a.incId);
  const [reading, setReading] = useState(null);
  if (!rows.length) return null;
  const pendingIds = new Set(pendingIncs.map(i => i.id));
  // 마지막 결정에 든 요청은 체크를 바꿀 수 있다: 바꾸면 그 결정을 되돌리고(서버) 바꾼 체크를 남긴다. 그 전 결정의 요청은 되돌릴 수 없어 잠근다
  const lastIds = mailDecision ? [...mailDecision.applied, ...mailDecision.dismissed] : [];
  const toggleDecided = incId => undoMailDecision(mailDecision.applied.includes(incId) ? mailDecision.applied.filter(id => id !== incId) : [...mailDecision.applied, incId]);
  return <PiMail className={"pi-mail"} data-tour="mail-changes">
      <PiMailHead className={"pi-mail-head"}>
        <Icon icon="envelope" size={14} />
        <b>메일로 요청받은 조건 변경</b>
        <PiMailBtns className={"pi-mail-btns"}>
          {mailDecision && <Button size="small" variant="minimal" icon="undo" disabled={!isScheduler} title="결정 전으로 돌립니다. 반영했던 요청은 체크한 채로 남습니다" onClick={() => undoMailDecision()}>결정 되돌리기</Button>}
        </PiMailBtns>
      </PiMailHead>
      <ul>
        {rows.map(a => {
        const inc = scen.incidents.find(i => i.id === a.incId);
        const open = pendingIds.has(a.incId);
        return <li key={a.id} className={open ? condSel.includes(a.incId) ? 'picked' : '' : a.status}>
              <PiMailCheck className={"pi-mail-check"}>
                {/* 결정한 요청도 체크박스 그대로(반영함 = 체크, 반영하지 않음 = 빈칸). 마지막 결정의 요청은 바꾸면 그 결정을 되돌린다 */}
                <Checkbox checked={open ? condSel.includes(a.incId) : a.status === 'applied'} disabled={!isScheduler || !inc?.change || !open && !lastIds.includes(a.incId)} aria-label={`${inc?.kind ?? ''} 반영`} onChange={() => open ? toggleCondition(a.incId) : toggleDecided(a.incId)} />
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
