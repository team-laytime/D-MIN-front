import DataTable from "../common/DataTable.jsx";
import ClaimChip from "./primitives/ClaimChip.jsx";
import ClaimActs from "./primitives/ClaimActs.jsx";
import styled from "@emotion/styled";
import EditorDialogs from './EditorDialogs.jsx';
import useEditor from "../../hooks/claims/useEditor.js";
import Panel from "../common/Panel.jsx";
import { TOTALS, FIELD, valText, withReason } from "../../utils/views/ClaimReview.js";
import { Button } from "@blueprintjs/core";
function TotalsPanel({
  ex,
  tz,
  edited,
  apply
}) {
  const ed = useEditor(apply, tz);
  const t = ex.claim_totals;
  const changed = new Set(edited.filter(e => e.applied && e.op === 'set_total').map(e => e.field));
  const byLlm = new Set((ex.review ?? []).filter(r => r.startsWith('totals from llm: ')).map(r => r.slice('totals from llm: '.length)));
  const byForm = new Set((ex.review ?? []).filter(r => r.startsWith('from form memory: ')).map(r => r.slice('from form memory: '.length)));
  return <Panel code="TOTALS" title="청구서 합계 항목" desc={`청구서에 적힌 값 · 합계 다시 셈 ${t.arith_mismatch ? '청구서와 다름' : '청구서와 같음'}`}>
      <ClaimTotals className={"dt dm-totals"}>
        <tbody>
          {TOTALS.map(k => <tr key={k}>
              <td className={"faint"}>{FIELD[k].replace('(h)', '')}</td>
              <td className={"num"}>{valText(k, t[k], tz)} {changed.has(k) && <ClaimChip className={"chip accent dm-chip"}>수정됨</ClaimChip>}{byLlm.has(k) && !changed.has(k) && <ClaimChip className={"chip amber dm-chip"} title="AI가 채운 칸 — 원문 확인">AI</ClaimChip>}{byForm.has(k) && !changed.has(k) && <ClaimChip className={"chip amber dm-chip"} title="양식 기억으로 읽은 칸 — 확인">양식 기억</ClaimChip>}</td>
              <ClaimActs className={"dm-acts"}><Button size="small" variant="minimal" text="수정" aria-label={`${FIELD[k]} 수정`} onClick={() => ed.edit({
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
    </Panel>;
}
export default TotalsPanel;
const ClaimTotals = styled(DataTable)`
  max-width: 720px;

  & td:first-child {
    width: 160px;
  }
`;
