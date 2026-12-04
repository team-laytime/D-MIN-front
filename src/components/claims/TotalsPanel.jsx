import EditorDialogs from './EditorDialogs.jsx'
import useEditor from "../../hooks/claims/useEditor.js";
import Panel from "../common/Panel.jsx";
import { TOTALS, FIELD, valText, withReason } from "../../utils/views/ClaimReview.js";
import { Button } from "@blueprintjs/core";
import { withStyles, useCssClassNames } from "../../styles/StyleScope.jsx";
import styles from "./claims.module.css";
function TotalsPanel({
  ex,
  tz,
  edited,
  apply
}) {
  const cx = useCssClassNames([styles]);
  const ed = useEditor(apply, tz);
  const t = ex.claim_totals;
  const changed = new Set(edited.filter(e => e.applied && e.op === 'set_total').map(e => e.field));
  const byLlm = new Set((ex.review ?? []).filter(r => r.startsWith('totals from llm: ')).map(r => r.slice('totals from llm: '.length)));
  const byForm = new Set((ex.review ?? []).filter(r => r.startsWith('from form memory: ')).map(r => r.slice('from form memory: '.length)));
  return <Panel code="TOTALS" title="청구서 합계 항목" desc={`청구서에 적힌 값 · 검산 ${t.arith_mismatch ? '불일치' : '일치'}`}>
      <table className={cx("dt dm-totals")}>
        <tbody>
          {TOTALS.map(k => <tr key={k}>
              <td className={cx("faint")}>{FIELD[k]}</td>
              <td className={cx("num")}>{valText(k, t[k], tz)} {changed.has(k) && <span className={cx("chip accent dm-chip")}>수정됨</span>}{byLlm.has(k) && !changed.has(k) && <span className={cx("chip amber dm-chip")} title="AI가 채운 칸 — 원문 확인">AI</span>}{byForm.has(k) && !changed.has(k) && <span className={cx("chip amber dm-chip")} title="양식 기억으로 읽은 칸 — 확인">양식 기억</span>}</td>
              <td className={cx("dm-acts")}><Button size="small" variant="minimal" icon="edit" aria-label={`${FIELD[k]} 수정`} title="수정" onClick={() => ed.edit({
              title: `${FIELD[k]} 수정`,
              fields: [k],
              values: t,
              make: (c, r) => c.map(x => withReason({
                op: 'set_total',
                field: x.field,
                from: x.from,
                to: x.to
              }, r))
            })} /></td>
            </tr>)}
        </tbody>
      </table>
      <EditorDialogs {...ed.dialogProps} tz={tz} />
    </Panel>;
}
export default withStyles(TotalsPanel, [styles]);
