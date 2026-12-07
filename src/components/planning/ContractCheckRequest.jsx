import styled from "@emotion/styled";
import { useState } from "react";
import { Button, Dialog, DialogBody, DialogFooter, TextArea } from "@blueprintjs/core";
import { requestContractCheck } from "../../api/contractCheck.js";

/**
 * 12-07 계획 조건의 계약 값은 스케줄러가 고치지 않는다(청구 계산도 같은 값). 이상하면 사유를 적어 계약 담당에게 확인을 요청하고,
 * 요청은 계약 담당 받은메일함으로 간다(값 출처가 계약 거래면 누르면 그 거래가 열림).
 */
function ContractCheckRequest({ v }) {
  const [open, setOpen] = useState(false);
  const [reason, setReason] = useState('');
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState(null);
  const [sent, setSent] = useState(false);
  const source = v.contract?.source;
  const close = () => {
    setOpen(false);
    setError(null);
  };
  const send = async () => {
    setBusy(true);
    setError(null);
    try {
      await requestContractCheck({ dealId: source?.dealId ?? null, vesselId: v.id, vesselName: v.name, reason: reason.trim() });
      setSent(true);
      setReason('');
      setOpen(false);
    } catch (e) {
      setError(e.message);
    } finally {
      setBusy(false);
    }
  };
  return <CcrRow>
      <Button size="small" variant="minimal" icon="envelope" onClick={() => setOpen(true)}>계약 담당에게 확인 요청</Button>
      {sent && <span className="tiny c-green" role="status">요청을 보냈습니다(계약 담당 메일함)</span>}
      <Dialog isOpen={open} onClose={close} title={`계약 값 확인 요청: ${v.name}`} icon="envelope">
        <DialogBody>
          <p className="small">계약 값은 계약 담당이 고칩니다. 확인이 필요한 까닭을 적으면 계약 담당 모두의 메일함으로 갑니다.</p>
          <p className="small muted">값 출처: {source ? `계약 ${source.label}(이 거래로 바로 열림)` : '데이터셋(확인을 마친 계약 거래 없음)'}</p>
          <label className="small strong" htmlFor="ccr-reason">사유</label>
          <TextArea id="ccr-reason" fill rows={4} maxLength={500} placeholder="예: 일 체선료가 지난 항차 계약($70,000)과 다릅니다" value={reason} onChange={e => setReason(e.target.value)} />
          {error && <p className="small c-red" role="alert">{error}</p>}
        </DialogBody>
        <DialogFooter actions={<>
            <Button text="취소" onClick={close} />
            <Button intent="primary" text="요청 보내기" disabled={busy || !reason.trim()} loading={busy} onClick={send} />
          </>} />
      </Dialog>
    </CcrRow>;
}
export default ContractCheckRequest;
const CcrRow = styled.div`
  display: flex;
  align-items: center;
  gap: 8px;
  margin: -4px 0 10px;
`;
