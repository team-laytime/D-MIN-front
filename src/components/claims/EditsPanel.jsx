import DataTable from "../common/DataTable.jsx";
import ClaimRej from "./primitives/ClaimRej.jsx";
import styled from "@emotion/styled";
import Panel from "../common/Panel.jsx";
import { NonIdealState } from "@blueprintjs/core";
import { timeText, reasonText, EDIT_ERROR } from "../../utils/demurrage.js";
import { OP, FIELD, valText } from "../../utils/views/ClaimReview.js";
import St from "../common/St.jsx";
function EditsPanel({
  log,
  tz
}) {
  return <Panel code="EDITS" title="수정 이력" desc="원래 판독 결과는 덮어쓰지 않습니다. 서버가 원래 결과와 이 이력 전체를 저장하고, 수정할 때마다 처음부터 다시 적용해 현재 값을 만듭니다">
      {!log.length ? <NonIdealState icon="history" title="수정 이력이 없습니다" description="청구 내역에서 수정 · 확인 · 행 추가를 하면 여기에 남습니다." /> : <ClaimEdits className={"dt dm-edits"}>
            <thead><tr><th>일시</th><th>수정자</th><th>수정 항목</th><th>이전 값</th><th>새 값</th><th>결과</th><th>사유</th></tr></thead>
            <tbody>{[...log].reverse().map((e, i) => {
          const docConfirm = e.op === 'confirm' && !e.id; // 문서 단위 확인: reason이 확인한 사유(서버 꼴)
          return <tr key={i}>
                <td className={"num"}>{timeText(e.at).slice(5)}</td>
                <td>{e.by ?? '—'}</td>
                <td>{OP[e.op] ?? e.op} <span className={"num faint"}>{e.id ?? e.to?.id ?? ''}</span> {docConfirm ? reasonText(e.reason ?? '') : FIELD[e.field] ?? ''}</td>
                <td className={"num"}>{e.op === 'delete_line' || e.op === 'delete_item' || e.op === 'confirm' || e.field ? valText(e.field, e.before, tz) : '—'}</td>
                <td className={"num"}>{e.op.startsWith('add') ? valText(null, e.to, tz) : e.op.startsWith('delete') || e.op === 'confirm' ? '—' : valText(e.field, e.to, tz)}</td>
                <td>{e.applied ? <St tone="ok">적용</St> : <ClaimRej className={"dm-rej"}><St tone="bad">거절</St><span className={"tiny"}>{EDIT_ERROR[e.error] ?? e.error}</span></ClaimRej>}</td>
                <td className={"tiny"}>{docConfirm ? '' : e.reason ?? ''}</td>
              </tr>;
        })}</tbody>
          </ClaimEdits>}
    </Panel>;
}
export default EditsPanel;
const ClaimEdits = styled(DataTable)`
  & td {
    vertical-align: top;
    padding-top: 6px;
    padding-bottom: 6px;
  }
`;
