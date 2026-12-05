import styled from "@emotion/styled";
import { useState } from "react";
import { Dialog, DialogBody, DialogFooter, Button, FormGroup, InputGroup, Callout } from "@blueprintjs/core";
import { reopenDeal } from "../../hooks/useContract.js";
// 검토가 끝나 잠긴 거래 다시 열기(서버 CONTRACT-12). 사유는 필수이고 기록에 남는다
function ReopenDialog({
  view,
  onClose
}) {
  const [note, setNote] = useState('');
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState(null);
  const submit = async e => {
    e.preventDefault();
    setBusy(true);
    setErr(null);
    try {
      await reopenDeal(view.key, note);
      onClose();
    } catch (x) {
      setErr(x.message);
      setBusy(false);
    }
  };
  return <CtReopenDialog isOpen onClose={busy ? undefined : onClose} title={`${view.vessel} 계약 값 다시 열기`} className={"dm-dialog"}>
      <form onSubmit={submit}>
        <DialogBody>
          <p className={"tiny"}>검토가 끝나 청구 계산에 쓰는 값이 잠겨 있습니다. 다시 열면 고칠 수 있고, 고친 값은 합의 · 지급 전 청구에 바로 반영됩니다. 고친 뒤 「다시 잠그기」를 누르세요.</p>
          <FormGroup label="사유" labelInfo="(필수, 기록에 남음)" labelFor="dm-reopen-note">
            <InputGroup id="dm-reopen-note" autoFocus value={note} onChange={e => setNote(e.target.value)} placeholder="예) 스캔본 체선료율을 잘못 읽음" />
          </FormGroup>
          {err && <Callout intent="danger" icon="error" compact>{err}</Callout>}
        </DialogBody>
        <DialogFooter actions={<><Button text="취소" disabled={busy} onClick={onClose} /><Button type="submit" intent="warning" icon="unlock" text="다시 열기" loading={busy} disabled={!note.trim()} /></>} />
      </form>
    </CtReopenDialog>;
}
export default ReopenDialog;
const CtReopenDialog = styled(Dialog)`
  width: 460px;
`;
