import DataTable from "../common/DataTable.jsx";
import ClaimChip from "./primitives/ClaimChip.jsx";
import ClaimActs from "./primitives/ClaimActs.jsx";
import styled from "@emotion/styled";
import EditorDialogs from './EditorDialogs.jsx';
import useEditor from "../../hooks/claims/useEditor.js";
import Panel from "../common/Panel.jsx";
import { TOTALS, FIELD, valText, withReason, totalSearch } from "../../utils/views/ClaimReview.js";
import { Button } from "@blueprintjs/core";
import { useState } from "react";
import { claimDoc } from "../../api/demurrage.js";
import OriginalViewer from "./OriginalViewer.jsx";
function TotalsPanel({
  run,
  ex,
  tz,
  edited,
  apply
}) {
  const ed = useEditor(apply, tz);
  const [look, setLook] = useState(null); // 「원문」으로 연 칸
  const t = ex.claim_totals;
  const invoice = run.documents.find(d => d.kind === 'invoice');
  const urls = invoice ? claimDoc(run.claim_id, 'invoice') : null;
  const changed = new Set(edited.filter(e => e.applied && e.op === 'set_total').map(e => e.field));
  const orig = look ? edited.find(e => e.applied && e.op === 'set_total' && e.field === look)?.from : null; // 첫 수정의 from = 청구서에서 읽은 값
  const byLlm = new Set((ex.review ?? []).filter(r => r.startsWith('totals from llm: ')).map(r => r.slice('totals from llm: '.length)));
  const byForm = new Set((ex.review ?? []).filter(r => r.startsWith('from form memory: ')).map(r => r.slice('from form memory: '.length)));
  return <Panel code="TOTALS" title="청구서 합계 항목" desc={`청구서에 적힌 값 · 합계 다시 셈 ${t.arith_mismatch ? '청구서와 다름' : '청구서와 같음'}`}>
      <ClaimTotals className={"dt dm-totals"}>
        <tbody>
          {TOTALS.map(k => <tr key={k}>
              <td className={"faint"}>{FIELD[k].replace('(h)', '')}</td>
              <td className={"num"}>{valText(k, t[k], tz)} {changed.has(k) && <ClaimChip className={"chip accent dm-chip"}>수정됨</ClaimChip>}{byLlm.has(k) && !changed.has(k) && <ClaimChip className={"chip amber dm-chip"} title="AI가 채운 칸 — 원문 확인">AI</ClaimChip>}{byForm.has(k) && !changed.has(k) && <ClaimChip className={"chip amber dm-chip"} title="양식 기억으로 읽은 칸 — 확인">양식 기억</ClaimChip>}</td>
              <ClaimActs className={"dm-acts"}>{urls && t[k] != null && <Button size="small" variant="minimal" icon="document-open" text="원문" aria-label={`${FIELD[k]} 원문에서 보기`} onClick={() => setLook(k)} />}<Button size="small" variant="minimal" text="수정" aria-label={`${FIELD[k]} 수정`} onClick={() => ed.edit({
              title: `${FIELD[k]} 수정`,
              fields: [k],
              values: t,
              make: (c, r) => c.map(x => withReason({
                op: 'set_total',
                field: x.field,
                from: x.from,
                to: x.to
              }, r))
            })} /></ClaimActs>
            </tr>)}
        </tbody>
      </ClaimTotals>
      <EditorDialogs {...ed.dialogProps} tz={tz} />
      {/* 엔진이 합계 칸 위치를 아직 주지 않아 값(있으면 엔진 근거 문장 먼저)을 글자로 찾는다. 고친 칸은 원문에 고치기 전 값이 있으니 그것도 찾는다 */}
      {look && urls && <OriginalViewer url={urls.file} name={invoice.name} title={`청구서 원본 · ${FIELD[look].replace('(h)', '')} ${valText(look, t[look], tz)}${orig != null ? ` (고치기 전 ${valText(look, orig, tz)})` : ''}`} page={t.evidence?.[look]?.page} finds={[t.evidence?.[look]?.quote, ...totalSearch(look, t[look], tz), ...(orig != null ? totalSearch(look, orig, tz) : [])]} onClose={() => setLook(null)} />}
    </Panel>;
}
export default TotalsPanel;
const ClaimTotals = styled(DataTable)`
  max-width: 720px;

  & td:first-child {
    width: 160px;
  }
`;
