import styled from "@emotion/styled";
import { useState } from "react";
import { Button, Callout, Dialog, DialogBody, DialogFooter, FormGroup, Icon, InputGroup, TextArea } from "@blueprintjs/core";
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
  const [drag, setDrag] = useState(false);
  // 끌어다 놓거나 고른 파일을 더한다(같은 이름은 새 것으로 바꿈)
  const addFiles = list => setFiles(fs => [...fs.filter(f => ![...list].some(n => n.name === f.name)), ...list]);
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
  return <WideDialog isOpen={open} onClose={close} title="선주 메일 받기 (시연)" icon="envelope">
      <DialogBody>
        <p className="small muted">선주가 보낸 청구 메일을 지불 담당 메일함에 넣습니다. 받은 메일에서 「청구로 접수」를 누르면 첨부가 청구 접수로 넘어갑니다.</p>
        <Row>
          <FormGroup label="보낸 사람" labelFor="om-name"><InputGroup id="om-name" value={form.senderName} placeholder="예: SYN Shipping" onChange={set('senderName')} /></FormGroup>
          <FormGroup label="보낸 주소" labelFor="om-addr"><InputGroup id="om-addr" value={form.senderAddress} placeholder="예: claims@syn-shipping.example.com" onChange={set('senderAddress')} /></FormGroup>
        </Row>
        <FormGroup label="제목" labelFor="om-subject"><InputGroup id="om-subject" value={form.subject} placeholder="예: SYN PLANNER 체선료 청구" onChange={set('subject')} /></FormGroup>
        <FormGroup label="본문" labelFor="om-body" helperText="첨부가 없으면 본문을 청구서로 접수합니다."><TextArea id="om-body" fill rows={4} value={form.body} onChange={set('body')} /></FormGroup>
        <FormGroup label="첨부 (청구서 · SOF · NOR, PDF · eml · txt)">
          <Drop className={drag ? 'on' : ''} onDragOver={e => {
          e.preventDefault();
          setDrag(true);
        }} onDragLeave={() => setDrag(false)} onDrop={e => {
          e.preventDefault();
          setDrag(false);
          addFiles(e.dataTransfer.files);
        }}>
            <DropInput type="file" multiple accept=".pdf,.eml,.txt" aria-label="첨부 파일 고르기" onChange={e => {
            addFiles(e.target.files);
            e.target.value = '';
          }} />
            <Icon icon="cloud-upload" size={20} />
            <span>파일을 여기에 끌어다 놓거나 눌러서 선택</span>
            <span className="faint tiny">청구서와 SOF를 함께 붙이면 같은 메일의 서류로 짝지어집니다</span>
          </Drop>
          {files.length > 0 && <FileList>
              {files.map(f => <li key={f.name}><Icon icon="paperclip" size={12} /><span>{f.name}</span><span className="faint tiny num">{Math.max(1, Math.round(f.size / 1024))} KB</span>
                  <Button small variant="minimal" icon="cross" aria-label={`${f.name} 빼기`} onClick={() => setFiles(fs => fs.filter(x => x !== f))} /></li>)}
            </FileList>}
        </FormGroup>
        {error && <Callout intent="danger" icon="error">{error}</Callout>}
      </DialogBody>
      <DialogFooter actions={<>
          <Button text="취소" onClick={close} />
          <Button intent="primary" icon="send-message" text="메일함에 넣기" loading={busy} disabled={!ready} onClick={send} />
        </>} />
    </WideDialog>;
}
export default OwnerMailDialog;
const Row = styled.div`
  display: grid;
  grid-template-columns: 1fr 1fr;
  gap: 10px;
`;
const WideDialog = styled(Dialog)`
  width: 680px;
  max-width: calc(100vw - 32px);
`;
// 계약 문서 「파일 올리기」와 같은 끌어다 놓기 칸
const Drop = styled.label`
  position: relative;
  display: flex;
  flex-direction: column;
  align-items: center;
  justify-content: center;
  gap: 6px;
  min-height: 128px;
  border: 1px dashed var(--line-3);
  color: var(--fg-2);
  text-align: center;
  cursor: pointer;

  &:hover,
  &.on {
    border-color: var(--accent);
    color: var(--fg);
    background: var(--accent-wash);
  }
  &:focus-within {
    outline: 2px solid var(--accent);
    outline-offset: 2px;
  }
`;
const DropInput = styled.input`
  position: absolute;
  inset: 0;
  opacity: 0;
  cursor: pointer;
`;
const FileList = styled.ul`
  margin: 8px 0 0;
  padding: 0;
  list-style: none;

  & li {
    display: flex;
    align-items: center;
    gap: 8px;
    padding: 4px 0;
    border-bottom: 1px solid var(--line);
  }
  & li > span:first-of-type {
    flex: 1;
    min-width: 0;
    overflow: hidden;
    text-overflow: ellipsis;
    white-space: nowrap;
  }
`;
