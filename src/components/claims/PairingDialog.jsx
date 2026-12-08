import styled from "@emotion/styled";
import { useEffect, useState } from "react";
import { Dialog, DialogBody, DialogFooter, Button, Radio, Spinner, Callout } from "@blueprintjs/core";
import St from "../common/St.jsx";
import { getPairing, choosePairing } from "../../api/demurrage.js";
import { timeText } from "../../utils/demurrage.js";
import { PAIR_STATUS, pairReasonText, pairingRequest, dealChecks, bestDeal, dealLine, sofChecks, bestSof, sofLine } from "../../utils/views/ClaimReview.js";
const day = iso => iso ? timeText(iso).slice(0, 10) : '—';
// 청구 ↔ SOF · 계약 거래 연결 확인 · 바꾸기(서버 CLAIM-19). 후보는 서버가 준다: 계약은 같은 배의 거래, SOF는 이 청구에 붙은 서류
function PairingDialog({
  run,
  frozen,
  onClose,
  onDone
}) {
  const [data, setData] = useState(null);
  const [err, setErr] = useState(null);
  const [pick, setPick] = useState({
    sof: null,
    deal: null
  });
  const [busy, setBusy] = useState(false);
  useEffect(() => {
    let live = true;
    getPairing(run.claim_id).then(d => {
      if (!live) return;
      setData(d);
      setPick({
        sof: d.current?.sofDocumentId ?? null,
        deal: d.current?.contractDealId ?? null
      });
    }, e => live && setErr(e.message));
    return () => {
      live = false;
    };
  }, [run.claim_id]);
  const cur = data?.current;
  const req = data ? pairingRequest(cur, pick) : null;
  const [statusLabel, tone] = PAIR_STATUS[cur?.status ?? 'UNMATCHED'] ?? [cur?.status, 'idle'];
  // 추천 후보를 맨 위로(나머지는 서버 순서)
  const goodDeal = data ? bestDeal(data.contractCandidates, data.invoice) : null;
  const goodSof = data ? bestSof(data.sofCandidates, data.invoice) : null;
  const first = id => (x, y) => (y === id) - (x === id);
  const deals = data ? [...data.contractCandidates].sort((x, y) => first(goodDeal)(x.dealId, y.dealId)) : [];
  const sofs = data ? [...data.sofCandidates].sort((x, y) => first(goodSof)(x.documentId, y.documentId)) : [];
  const submit = async () => {
    setBusy(true);
    setErr(null);
    try {
      onDone((await choosePairing(run.claim_id, req)).run);
      onClose();
    } catch (e) {
      setErr(e.message);
      setBusy(false);
    }
  };
  return <ClaimPairDialog isOpen onClose={busy ? undefined : onClose} title="계약 · SOF 연결" className={"dm-dialog"}>
      <DialogBody>
        {!data && !err && <span className={"faint tiny"}><Spinner size={12} /> 후보를 불러오는 중</span>}
        {err && <Callout intent="danger" icon="error" compact>{err}</Callout>}
        {data && <>
            <ClaimPairNow className={"dm-pad tiny"}>
              <St tone={tone}>{statusLabel}</St>
              {cur?.status === 'MANUAL' && cur.decidedBy && <span>{cur.decidedBy} · {timeText(cur.at)}</span>}
              {pairReasonText(cur?.basis) && <span className={"faint"}>{pairReasonText(cur.basis)}</span>}
            </ClaimPairNow>
            <ClaimPairHead><b>계약</b><span className={"faint tiny"}>같은 배({run.vessel})의 계약 · 청구서와 맞춰 본 근거로 하나를 추천합니다</span></ClaimPairHead>
            {deals.length ? <ClaimPairList role="radiogroup" aria-label="계약">{deals.map(c => <li key={c.dealId}>
                  <Radio checked={pick.deal === c.dealId} disabled={frozen || busy} onChange={() => setPick(p => ({
              ...p,
              deal: c.dealId
            }))} labelElement={<>
                      <b>{c.label}</b>
                      <span className={"faint tiny num"}>laycan {day(c.laycanFrom)} ~ {day(c.laycanTo)}</span>
                      {goodDeal === c.dealId && <St tone="ok">추천</St>}
                      {cur?.contractDealId === c.dealId && <span className={"c-blue tiny"}>지금 연결</span>}
                    </>} />
                  <Why rows={dealChecks(c, data.invoice)} line={dealLine(dealChecks(c, data.invoice), goodDeal === c.dealId)} cand="이 계약" />
                </li>)}</ClaimPairList> : <ClaimPairEmpty className={"faint tiny"}>이 배의 계약이 없습니다. 계약 담당이 C/P를 등록하면 여기에 나옵니다.</ClaimPairEmpty>}
            <ClaimPairHead><b>SOF</b><span className={"faint tiny"}>이 청구에 붙은 SOF 서류(앞서 바꾼 서류 포함) · 판독한 SOF의 항구 · 시각을 청구서와 맞춰 봅니다</span></ClaimPairHead>
            {sofs.length ? <ClaimPairList role="radiogroup" aria-label="SOF">{sofs.map(s => <li key={s.documentId}>
                  <Radio checked={pick.sof === s.documentId} disabled={frozen || busy || data.sofCandidates.length < 2} onChange={() => setPick(p => ({
              ...p,
              sof: s.documentId
            }))} labelElement={<>
                      <b>{s.name ?? `SOF ${s.documentId}`}</b>
                      {goodSof === s.documentId && sofs.length > 1 && <St tone="ok">추천</St>}
                      {cur?.sofDocumentId === s.documentId && <span className={"c-blue tiny"}>지금 연결</span>}
                    </>} />
                  <Why rows={sofChecks(s, cur, data.invoice)} line={sofLine(sofChecks(s, cur, data.invoice), sofs.length > 1 && goodSof === s.documentId)} cand="이 SOF" />
                </li>)}</ClaimPairList> : <ClaimPairEmpty className={"faint tiny"}>이 청구에 SOF가 없습니다. 「서류」에서 SOF를 접수하면 연결할 수 있습니다.</ClaimPairEmpty>}
          </>}
      </DialogBody>
      <DialogFooter actions={<><Button text="취소" disabled={busy} onClick={onClose} /><Button intent="primary" text={busy && req?.sofDocumentId != null ? '다시 판독 중' : '바꾸기'} loading={busy} disabled={!req || frozen} onClick={submit} /></>}>
        <span className={"faint tiny"}>{frozen ? '합의 · 지급 뒤에는 연결을 바꾸지 않습니다.' : req?.sofDocumentId != null ? `SOF를 바꾸면 청구서를 다시 판독합니다(몇 분 걸릴 수 있음). 지금까지의 수정 이력 ${run.edits_log?.length ?? 0}건은 새 판독에 적용되지 않습니다.` : '계약을 바꾸면 그 계약 조건으로 바로 다시 계산합니다.'}</span>
      </DialogFooter>
    </ClaimPairDialog>;
}
// 후보 아래 추천 근거 한 줄 + 「근거」를 펼치면 선주 청구서와 후보 값을 나란히(맞음 ✓ · 다름 ✗ · 참고 ·)
function Why({
  rows,
  line,
  cand
}) {
  const [open, setOpen] = useState(false);
  const mark = ok => ok === true ? ['✓', 'c-green', '맞음'] : ok === false ? ['✗', 'c-red', '다름'] : ['', 'faint', ''];
  return <ClaimPairWhy className={"tiny"}>
      <span className={line.startsWith('추천') ? 'c-green' : rows.some(r => r.ok === false) ? 'c-amber' : 'faint'}>{line}</span>
      <Button size="small" variant="minimal" icon={open ? 'chevron-up' : 'chevron-down'} text="근거" aria-expanded={open} onClick={() => setOpen(v => !v)} />
      {open && <>
          <ClaimPairTable>
            <thead><tr><th>항목</th><th>선주 청구서</th><th>{cand}</th><th aria-label="결과" /></tr></thead>
            <tbody>{rows.filter(r => !r.note).map(r => {
            const [sym, cls, label] = mark(r.ok);
            return <tr key={r.n} className={r.ok === false ? 'bad' : ''}>
                  <th scope="row">{r.n}</th>
                  <td className={"num"}>{r.claim}</td>
                  <td className={"num"}>{r.cand}</td>
                  <td className={cls} aria-label={label}>{sym}{label && ` ${label}`}</td>
                </tr>;
          })}</tbody>
          </ClaimPairTable>
          <ClaimPairNotes>{rows.filter(r => r.note).map(r => <span key={r.n} className={r.ok === false ? 'c-amber' : 'faint'}>{r.n === '계약 검토' ? r.cand : `${r.n} ${r.cand}`}</span>)}</ClaimPairNotes>
        </>}
    </ClaimPairWhy>;
}
export default PairingDialog;
const ClaimPairWhy = styled.div`
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  gap: 0 6px;
  margin: 2px 0 0 26px;
`;
const ClaimPairNotes = styled.div`
  flex-basis: 100%;
  display: flex;
  flex-wrap: wrap;
  gap: 2px 14px;
  margin-bottom: 2px;
`;
const ClaimPairTable = styled.table`
  flex-basis: 100%;
  margin: 4px 0 2px;
  border-collapse: collapse;
  background: var(--bg-3);
  border: 1px solid var(--line);

  & th, & td {
    padding: 3px 8px;
    text-align: left;
    border-bottom: 1px solid var(--line);
    vertical-align: top;
  }
  & thead th {
    font-weight: 400;
    color: var(--text-muted, inherit);
  }
  & tbody th {
    white-space: nowrap;
    font-weight: 600;
  }
  & tbody td.num {
    white-space: nowrap;
  }
  & tr.bad td:nth-of-type(2) {
    color: var(--red);
  }
  & td:last-child {
    white-space: nowrap;
  }
`;
const ClaimPairDialog = styled(Dialog)`
  width: min(800px, calc(100vw - 32px));
`;
const ClaimPairNow = styled.div`
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  gap: 6px 10px;
  padding: 8px 10px;
  margin-bottom: 12px;
  border: 1px solid var(--line);
  background: var(--bg-3);
`;
const ClaimPairHead = styled.div`
  display: flex;
  align-items: baseline;
  gap: 8px;
  margin: 12px 0 6px;
`;
const ClaimPairList = styled.ul`
  margin: 0;
  padding: 0;
  list-style: none;
  border: 1px solid var(--line);

  & > li {
    padding: 6px 10px;
    border-bottom: 1px solid var(--line);
  }
  & > li:last-child {
    border-bottom: 0;
  }
  & .bp6-control {
    display: flex;
    flex-wrap: wrap;
    align-items: center;
    gap: 4px 10px;
    margin: 0;
  }
`;
const ClaimPairEmpty = styled.p`
  margin: 0;
  padding: 8px 10px;
  border: 1px dashed var(--line);
`;
