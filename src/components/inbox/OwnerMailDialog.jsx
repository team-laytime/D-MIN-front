import styled from "@emotion/styled";
import { useState } from "react";
import { Button, Callout, Dialog, DialogBody, DialogFooter, FormGroup, InputGroup, TextArea } from "@blueprintjs/core";
import { sendOwnerMail } from "../../api/serverClaim.js";

const EMPTY = { senderName: '', senderAddress: '', subject: '', body: '' };

/**
 * 시연용 「선주 메일 받기」: 선주가 보낸 청구 메일을 지불 담당 메일함에 넣는다(실제 메일 서버는 붙이지 않음).
 * 청구서 · SOF 파일을 붙이면 메일에서 「청구로 접수」할 때 그대로 청구 접수로 넘어간다.
 */
function OwnerMailDialog({ open, onClose, onSent }) {
  const [form, setForm] = useState(EMPTY);
  const [files, setFiles] = useState([]);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState(null);
  const set = key => e => setForm(f => ({ ...f, [key]: e.target.value }));
  const ready = form.senderName.trim() && form.subject.trim() && (files.length || form.body.trim());
  const close = () => {
    setError(null);
    onClose();
  };
  const send = async () => {
    setBusy(true);
    setError(null);
    try {
      await sendOwnerMail(form, files);
      setForm(EMPTY);
      setFiles([]);
      onSent?.();
      onClose();
    } catch (e) {
      setError(e.message);
    } finally {
      setBusy(false);
    }
  };
  return <Dialog isOpen={open} onClose={close} title="선주 메일 받기 (시연)" icon="envelope">
      <DialogBody>
        <p className="small muted">선주가 보낸 청구 메일을 지불 담당 메일함에 넣습니다. 받은 메일에서 「청구로 접수」를 누르면 첨부가 청구 접수로 넘어갑니다.</p>
        <Row>
          <FormGroup label="보낸 사람" labelFor="om-name"><InputGroup id="om-name" value={form.senderName} placeholder="예: SYN Shipping" onChange={set('senderName')} /></FormGroup>
          <FormGroup label="보낸 주소" labelFor="om-addr"><InputGroup id="om-addr" value={form.senderAddress} placeholder="예: claims@syn-shipping.example.com" onChange={set('senderAddress')} /></FormGroup>
        </Row>
        <FormGroup label="제목" labelFor="om-subject"><InputGroup id="om-subject" value={form.subject} placeholder="예: SYN PLANNER 체선료 청구" onChange={set('subject')} /></FormGroup>
        <FormGroup label="본문" labelFor="om-body" helperText="첨부가 없으면 본문을 청구서로 접수합니다."><TextArea id="om-body" fill rows={4} value={form.body} onChange={set('body')} /></FormGroup>
        <FormGroup label="첨부 (PDF · eml · txt)" labelFor="om-files">
          <input id="om-files" type="file" multiple accept=".pdf,.eml,.txt" onChange={e => setFiles([...e.target.files])} />
          {files.length > 0 && <p className="small muted">{files.map(f => f.name).join(', ')}</p>}
        </FormGroup>
        {error && <Callout intent="danger" icon="error">{error}</Callout>}
      </DialogBody>
      <DialogFooter actions={<>
          <Button text="취소" onClick={close} />
          <Button intent="primary" icon="send-message" text="메일함에 넣기" loading={busy} disabled={!ready} onClick={send} />
        </>} />
    </Dialog>;
}
export default OwnerMailDialog;
const Row = styled.div`
  display: grid;
  grid-template-columns: 1fr 1fr;
  gap: 10px;
`;
