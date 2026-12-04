import Panel from "../common/Panel.jsx";
import { NonIdealState } from "@blueprintjs/core";
import { timeText, reasonText, EDIT_ERROR } from "../../utils/demurrage.js";
import { OP, FIELD, valText } from "../../utils/views/ClaimReview.js";
import St from "../common/St.jsx";
import { withStyles, useCssClassNames } from "../../styles/StyleScope.jsx";
import styles from "./claims.module.css";
function EditsPanel({
  log,
  tz
}) {
  const cx = useCssClassNames([styles]);
  return <Panel code="EDITS" title="수정 이력" desc="원래 판독 결과는 덮어쓰지 않습니다. 서버가 원래 결과와 이 이력 전체를 저장하고, 수정할 때마다 처음부터 다시 적용해 현재 값을 만듭니다">
      {!log.length ? <NonIdealState icon="history" title="수정 이력이 없습니다" description="청구 내역에서 수정 · 확인 · 행 추가를 하면 여기에 남습니다." /> : <table className={cx("dt dm-edits")}>
            <thead><tr><th>일시</th><th>수정자</th><th>수정 항목</th><th>이전 값</th><th>새 값</th><th>결과</th><th>사유</th></tr></thead>
            <tbody>{[...log].reverse().map((e, i) => {
          const docConfirm = e.op === 'confirm' && !e.id; // 문서 단위 확인: reason이 확인한 사유(서버 꼴)
          return <tr key={i}>
                <td className={cx("num")}>{timeText(e.at).slice(5)}</td>
                <td>{e.by ?? '—'}</td>
                <td>{OP[e.op] ?? e.op} <span className={cx("num faint")}>{e.id ?? e.to?.id ?? ''}</span> {docConfirm ? reasonText(e.reason ?? '') : FIELD[e.field] ?? ''}</td>
                <td className={cx("num")}>{e.op === 'delete_line' || e.op === 'delete_item' || e.op === 'confirm' || e.field ? valText(e.field, e.before, tz) : '—'}</td>
                <td className={cx("num")}>{e.op.startsWith('add') ? valText(null, e.to, tz) : e.op.startsWith('delete') || e.op === 'confirm' ? '—' : valText(e.field, e.to, tz)}</td>
                <td>{e.applied ? <St tone="ok">적용</St> : <span className={cx("dm-rej")}><St tone="bad">거절</St><span className={cx("tiny")}>{EDIT_ERROR[e.error] ?? e.error}</span></span>}</td>
                <td className={cx("tiny")}>{docConfirm ? '' : e.reason ?? ''}</td>
              </tr>;
        })}</tbody>
          </table>}
    </Panel>;
}
export default withStyles(EditsPanel, [styles]);
