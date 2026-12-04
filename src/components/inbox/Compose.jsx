import styled from "@emotion/styled";
import { useState } from "react";
import { GROUPS } from "../../utils/mailGroups.js";
import { sendMail } from "../../stores/workspace.js";
import { Dialog, DialogBody, HTMLSelect, InputGroup, TextArea, DialogFooter, Button, Alert } from "@blueprintjs/core";
function Compose({
  open,
  onClose,
  onSent
}) {
  const [to, setTo] = useState(GROUPS[0].id);
  const [subject, setSubject] = useState('');
  const [body, setBody] = useState('');
  const [asking, setAsking] = useState(false); // 보내기 전 확인 창
  const g = GROUPS.find(x => x.id === to);
  const send = () => {
    sendMail({
      kind: 'manual',
      groupId: g.id,
      toName: g.name,
      to: g.to,
      subject,
      body,
      attachments: []
    });
    setSubject('');
    setBody('');
    setAsking(false);
    onClose();
    onSent?.(g.name);
  };
  return <InboxCompose isOpen={open} onClose={onClose} title="메일 쓰기" icon="edit" className={"mb-compose"}>
      <DialogBody>
        <MailLabel className={"ml-label"}>받는 사람</MailLabel>
        <HTMLSelect fill value={to} onChange={e => setTo(e.target.value)} options={GROUPS.map(x => ({
        value: x.id,
        label: `${x.name} <${x.to}>`
      }))} />
        <MailLabelInboxGap className={"ml-label mb-gap"}>제목</MailLabelInboxGap>
        <InputGroup value={subject} onChange={e => setSubject(e.target.value)} />
        <MailLabelInboxGap className={"ml-label mb-gap"}>본문</MailLabelInboxGap>
        <TextArea fill rows={9} value={body} onChange={e => setBody(e.target.value)} />
        <InboxGap className={"tiny muted mb-gap"}>확정 일정을 알릴 때는 「확정 통보 메일」에서 부서별 템플릿으로 보내십시오. 여기는 그 밖의 짧은 메일용입니다.</InboxGap>
      </DialogBody>
      <DialogFooter actions={<><Button onClick={onClose}>취소</Button><Button intent="primary" icon="send-message" disabled={!subject.trim()} onClick={() => setAsking(true)}>보내기</Button></>} />
      <MailConfirm isOpen={asking} icon="send-message" intent="primary" className={"ml-confirm"} confirmButtonText="예" cancelButtonText="아니오" onConfirm={send} onCancel={() => setAsking(false)} canEscapeKeyCancel>
        <p><b>{g.name}</b>님께 진짜 보내시겠습니까?</p>
      </MailConfirm>
    </InboxCompose>;
}
export default Compose;
const InboxCompose = styled(Dialog)`
  width: 560px;
`;
const MailLabel = styled.label`
  display: block;
  margin-bottom: 4px;
  font-size: calc(11.5px * var(--fs));
  color: var(--fg-2);
`;
const MailLabelInboxGap = styled.label`
  margin-top: 10px;

  & {
    display: block;
    margin-bottom: 4px;
    font-size: calc(11.5px * var(--fs));
    color: var(--fg-2);
  }
`;
const InboxGap = styled.p`
  margin-top: 10px;
`;
const MailConfirm = styled(Alert)`
  & .bp6-alert-body .bp6-icon {
    color: var(--accent);
  }
  & p {
    margin: 0;
    word-break: keep-all;
    font-size: calc(15px * var(--fs));
    line-height: 1.6;
  }
`;
