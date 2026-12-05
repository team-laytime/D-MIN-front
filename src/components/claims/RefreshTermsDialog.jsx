import styled from "@emotion/styled";
import { useState } from "react";
import { Dialog, DialogBody, DialogFooter, Button, FormGroup, InputGroup, Callout } from "@blueprintjs/core";
import { refreshTerms } from "../../api/demurrage.js";
// 짝지은 계약 거래의 지금 값으로 다시 계산(서버 CLAIM-20). 의견을 보낸 뒤(협상 중)에는 사유가 필요하다
function RefreshTermsDialog({
  run,
  onClose,
  onDone
}) {
  const needNote = run.workflow?.stage === 'negotiating';
  const [note, setNote] = useState('');
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState(null);
  const submit = async e => {
    e.preventDefault();
    setBusy(true);
    setErr(null);
    try {
      onDone(await refreshTerms(run.claim_id, note));
      onClose();
    } catch (x) {
      setErr(x.message);
      setBusy(false);
    }
  };
  return <ClaimRefreshDialog isOpen onClose={busy ? undefined : onClose} title="지금 계약 값으로 다시 계산" className={"dm-dialog"}>
      <form onSubmit={submit}>
        <DialogBody>
          <p className={"tiny"}>짝지은 계약 거래의 지금 계약 조건으로 이 청구를 다시 계산합니다. 이미 보낸 제안액과 처리 기록은 그대로 남습니다.</p>
          <FormGroup label={needNote ? '사유' : '사유(선택)'} labelInfo={needNote ? '(의견을 보낸 뒤라 필요)' : undefined} labelFor="dm-refresh-note">
            <InputGroup id="dm-refresh-note" autoFocus value={note} onChange={e => setNote(e.target.value)} placeholder="예) 계약 담당이 체선료율을 고침" />
          </FormGroup>
          {err && <Callout intent="danger" icon="error" compact>{err}</Callout>}
        </DialogBody>
        <DialogFooter actions={<><Button text="취소" disabled={busy} onClick={onClose} /><Button type="submit" intent="primary" text="다시 계산" loading={busy} disabled={needNote && !note.trim()} /></>} />
      </form>
    </ClaimRefreshDialog>;
}
export default RefreshTermsDialog;
const ClaimRefreshDialog = styled(Dialog)`
  width: 460px;
`;
