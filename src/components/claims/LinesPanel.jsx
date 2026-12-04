import EditorDialogs from './EditorDialogs.jsx'
import useEditor from "../../hooks/claims/useEditor.js";
import Panel from "../common/Panel.jsx";
import Checks from "./Checks.jsx";
import { Button } from "@blueprintjs/core";
import { adds, nextId, sourceText, LINE_EDIT, sets } from "../../utils/views/ClaimReview.js";
import { isGuess, hoursText, isFormMemory } from "../../utils/demurrage.js";
import When from "./When.jsx";
import Rv from "./Rv.jsx";
import { withStyles, useCssClassNames } from "../../styles/StyleScope.jsx";
import styles from "./claims.module.css";
function LinesPanel({
  run,
  edited,
  focusId,
  onFocus,
  apply
}) {
  const cx = useCssClassNames([styles]);
  const ex = run.extract;
  const tz = ex.port_tz;
  const ed = useEditor(apply, tz);
  return <Panel code="LINES" title="청구 내역" desc={`시각은 KST${tz !== 'Asia/Seoul' ? `, 아래는 현지 시각(${tz})` : ''}`} actions={<><Checks checks={ex.checks} /><Button size="small" icon="add" text="행 추가" onClick={() => ed.edit({
      title: '행 추가',
      add: true,
      fields: ['start', 'end', 'counted_ratio', 'rate_factor', 'description'],
      values: {
        counted_ratio: 1,
        rate_factor: 1
      },
      make: adds('add_line', nextId(ex.claim_lines, 'h'))
    })} /></>}>
      <table className={cx("dt dm-lines")}>
        <thead><tr><th>#</th><th>시작</th><th>끝</th><th className={cx("r")}>시간</th><th className={cx("r")}>산입</th><th className={cx("r")}>요율</th><th className={cx("r")}>산입 시간</th><th>설명</th><th>출처</th><th>확인 필요</th><th aria-label="동작" /></tr></thead>
        <tbody>
          {!ex.claim_lines.length && <tr><td colSpan={11} className={cx("faint")}>청구 내역이 없습니다. 행을 추가해 주세요.</td></tr>}
          {ex.claim_lines.map(l => {
          const g = (l.review ?? []).filter(isGuess);
          const guessed = k => g.some(r => r.startsWith(k)) && <span className={cx("chip red dm-chip")} title="모델 추정 — 확인 필요">추정</span>;
          return <tr key={l.id} id={`dm-row-${l.id}`} className={cx(`click ${focusId === l.id ? 'on' : ''} ${g.length ? 'dm-guess' : ''}`)} onClick={() => onFocus(l)}>
              <td className={cx("num")}>{l.line_no}<div className={cx("faint tiny")}>{l.id}</div></td>
              <td><When iso={l.start} tz={tz} /></td>
              <td><When iso={l.end} tz={tz} /></td>
              <td className={cx(`r num ${l.arith_mismatch ? 'c-amber' : ''}`)}>{hoursText(l.hours)}</td>
              <td className={cx("r num")}>{l.counted_ratio == null ? '—' : `${l.counted_ratio * 100}%`} {guessed('ratio')}</td>
              <td className={cx("r num")}>{(l.rate_factor ?? 1) * 100}%</td>
              <td className={cx("r num")}>{hoursText(l.hours_counted)} {guessed('counted')}</td>
              <td>{l.description} {edited.has(l.id) && <span className={cx("chip accent dm-chip")}>수정됨</span>}</td>
              <td className={cx("tiny dm-nowrap")}>{sourceText(l.source ?? (l.review?.includes('from llm') ? 'llm' : l.review?.some(isFormMemory) ? 'form' : ex.source))}</td>
              <td><Rv row={l} /></td>
              <td className={cx("dm-acts")} onClick={e => e.stopPropagation()}>
                <div className={cx("dm-act-stack")}>
                  <span>
                    <Button size="small" variant="minimal" icon="edit" aria-label={`${l.line_no}행 수정`} title="수정" onClick={() => ed.edit({
                    title: `${l.line_no}행 수정`,
                    fields: LINE_EDIT,
                    values: l,
                    make: sets('set_line', l.id)
                  })} />
                    <Button size="small" variant="minimal" icon="trash" aria-label={`${l.line_no}행 삭제`} title="삭제" onClick={() => ed.remove({
                    label: `${l.line_no}행`,
                    edit: {
                      op: 'delete_line',
                      id: l.id
                    }
                  })} />
                  </span>
                  {g.length > 0 ? <>
                    <Button size="small" intent="danger" variant="outlined" icon="tick" text="값 확인" title="모델 값을 원본과 대조해 그대로 둡니다(이 행 확인)" onClick={() => apply([{
                    op: 'confirm',
                    id: l.id
                  }])} />
                    <Button size="small" intent="danger" variant="minimal" icon="edit" text="값 수정" title="산입 비율 · 산입 시간을 넣습니다" onClick={() => ed.edit({
                    title: `${l.line_no}행 산입 값 수정`,
                    fields: ['counted_ratio', 'hours_counted'],
                    values: l,
                    make: sets('set_line', l.id)
                  })} />
                  </> : l.review?.length > 0 && <Button size="small" variant="minimal" icon="tick" text="확인" onClick={() => apply([{
                  op: 'confirm',
                  id: l.id
                }])} />}
                </div>
              </td>
            </tr>;
        })}
        </tbody>
      </table>
      <EditorDialogs {...ed.dialogProps} tz={tz} />
    </Panel>;
}
export default withStyles(LinesPanel, [styles]);
