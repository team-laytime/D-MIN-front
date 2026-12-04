import { useState } from "react";
import { GROUPS } from "../../utils/mailGroups.js";
import { sendMail } from "../../stores/workspace.js";
import { Dialog, DialogBody, HTMLSelect, InputGroup, TextArea, DialogFooter, Button, Alert } from "@blueprintjs/core";
import { withStyles, useCssClassNames } from "../../styles/StyleScope.jsx";
import styles from "../reports/reports.module.css";
import styles1 from "./inbox.module.css";
function Compose({
  open,
  onClose,
  onSent
}) {
  const cx = useCssClassNames([styles, styles1]);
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
  return <Dialog isOpen={open} onClose={onClose} title="메일 쓰기" icon="edit" className={cx("mb-compose")}>
      <DialogBody>
        <label className={cx("ml-label")}>받는 사람</label>
        <HTMLSelect fill value={to} onChange={e => setTo(e.target.value)} options={GROUPS.map(x => ({
        value: x.id,
        label: `${x.name} <${x.to}>`
      }))} />
        <label className={cx("ml-label mb-gap")}>제목</label>
        <InputGroup value={subject} onChange={e => setSubject(e.target.value)} />
        <label className={cx("ml-label mb-gap")}>본문</label>
        <TextArea fill rows={9} value={body} onChange={e => setBody(e.target.value)} />
        <p className={cx("tiny muted mb-gap")}>확정 일정을 알릴 때는 「확정 통보 메일」에서 부서별 템플릿으로 보내십시오. 여기는 그 밖의 짧은 메일용입니다.</p>
      </DialogBody>
      <DialogFooter actions={<><Button onClick={onClose}>취소</Button><Button intent="primary" icon="send-message" disabled={!subject.trim()} onClick={() => setAsking(true)}>보내기</Button></>} />
      <Alert isOpen={asking} icon="send-message" intent="primary" className={cx("ml-confirm")} confirmButtonText="예" cancelButtonText="아니오" onConfirm={send} onCancel={() => setAsking(false)} canEscapeKeyCancel>
        <p><b>{g.name}</b>님께 진짜 보내시겠습니까?</p>
      </Alert>
    </Dialog>;
}
export default withStyles(Compose, [styles, styles1]);
