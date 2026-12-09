import styled from "@emotion/styled";
import { useState } from "react";
import { NEW } from "../../utils/views/ClaimReview.js";
import { chooseForm } from "../../api/demurrage.js";
import St from "../common/St.jsx";
import { FORM_KIND } from "../../utils/demurrage.js";
import { formNo } from "../../utils/contract.js";
import { HTMLSelect, Spinner, Alert } from "@blueprintjs/core";
// 엔진 form_memory.NEW_FORM: 맞추지 않고 양식 기억 없이 다시 추출
function FormBar({
  run,
  by,
  onDone
}) {
  const [ask, setAsk] = useState(null); // { to }: 양식을 바꾸기 전 확인
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState(null);
  const f = run.extract?.form;
  if (!f) return null;
  const chosen = f.score == null; // 사람이 고른 양식(엔진은 고른 경우 score null, 후보는 그대로 준다)
  const fin = run.finished;
  const docs = f.id ? (run.form_docs?.[f.id] ?? 0) - (fin?.form_id === f.id ? 1 : 0) : 0; // 지난 문서: 이 청구를 끝냈으면 그 1건은 뺀다
  const used = Object.entries(f.memory_used.reduce((m, [k]) => ({
    ...m,
    [k]: (m[k] ?? 0) + 1
  }), {}));
  const label = id => id && id !== NEW ? `청구서 서식 ${formNo(id)}` : '새 서식';
  const go = async () => {
    const a = ask;
    setAsk(null);
    setBusy(true);
    setErr(null);
    try {
      onDone((await chooseForm(run.claim_id, a.to)).run);
    } catch (e) {
      setErr(e.message);
    } finally {
      setBusy(false);
    }
  };
  const pickForm = v => {
    const to = v;
    if (to === (f.id ?? NEW)) return;
    if (run.edits_log.length) setAsk({
      to
    });else {
      setAsk(null);
      setBusy(true);
      chooseForm(run.claim_id, to).then(r => onDone(r.run)).finally(() => setBusy(false));
    }
  };
  return <ClaimForm className={"dm-form"}>
      <ClaimFormMain className={"dm-form-main"}>
        <St tone={f.id ? 'ok' : 'warn'}>{label(f.id)}</St>
        <span className={"tiny"}>
          {f.id ? chosen ? '직접 선택한 양식' : <>전에 본 서식과 비슷함(<span className={"num"}>{Math.round(f.score * 100)}%</span> · 같은 서식 <span className={"num"}>{docs}</span>건)</> : chosen ? '직접 선택 — 양식 기억 없이 판독' : '처음 보는 양식 — 양식 기억 없이 판독'}
          {used.length > 0 && <span className={"c-amber"}> · 양식 기억 사용: {used.map(([k, n]) => `${FORM_KIND[k] ?? k} ${n}곳`).join(', ')}</span>}
        </span>
        <HTMLSelect size="small" value={f.id ?? NEW} disabled={busy} onChange={e => pickForm(e.target.value)} aria-label="양식 바꾸기" options={[...f.candidates.map(([id, sc]) => ({
        value: id,
        label: `서식 ${formNo(id)} · ${Math.round(sc * 100)}% 비슷`
      })), ...(f.id && !f.candidates.some(([id]) => id === f.id) ? [{
        value: f.id,
        label: `서식 ${formNo(f.id)}`
      }] : []), {
        value: NEW,
        label: '새 양식'
      }]} />
        {busy && <span className={"faint tiny"}><Spinner size={12} /> 처리 중</span>}
      </ClaimFormMain>
      {err && <span className={"c-red tiny"}>{err}</span>}
      <Alert isOpen={!!ask} intent="warning" icon="warning-sign" cancelButtonText="취소" canEscapeKeyCancel canOutsideClickCancel confirmButtonText="삭제하고 다시 판독" onConfirm={go} onCancel={() => setAsk(null)}>
        {ask && <p>{label(ask.to)}(으)로 다시 판독합니다. 양식이 바뀌면 행 번호가 달라져 지금까지의 수정 이력 {run.edits_log.length}건은 삭제됩니다.</p>}
      </Alert>
    </ClaimForm>;
}

// 서류 · 양식 · 계약 조건: 검토의 배경 정보라 한 줄 요약으로 접어 두고 누르면 펼친다(빠진 서류나 계약 조건이 없으면 처음부터 펼침)
export default FormBar;
const ClaimForm = styled.div`
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  justify-content: space-between;
  gap: 8px 16px;
  padding: 8px 12px;
  border: 1px solid var(--line);
  background: var(--bg-2, transparent);

  & .bp6-spinner {
    display: inline-block;
    vertical-align: middle;
  }
`;
const ClaimFormMain = styled.span`
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  gap: 8px;
`;
