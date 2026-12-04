import St from "../common/St.jsx";
import MemoryChip from "./MemoryChip.jsx";
import { REASON } from "../../utils/contract.js";
import { withStyles, useCssClassNames } from "../../styles/StyleScope.jsx";
import styles from "./contracts.module.css";
function StatusCell({
  row,
  rv
}) {
  const cx = useCssClassNames([styles]);
  if (rv) {
    return <span className={cx("ct-rv")}>
        {rv.from ? <span className={cx("chip blue")}>{rv.from} 값 적용</span> : 'value' in rv ? <span className={cx("chip blue")}>직접 수정</span> : <St tone="ok">{row.reason === 'scan' ? '변경 조항 없음' : '원문과 일치'}</St>}
        <span className={cx("faint tiny")}>{rv.by} · <span className={cx("num")}>{rv.at.slice(11)}</span></span>
        {row.memory && <MemoryChip />}
      </span>;
  }
  if (row.status === 'review') return <span className={cx("ct-rv")}><St tone="warn">검토 필수</St><span className={cx("chip amber")}>{REASON[row.reason]}</span>{row.memory && row.reason !== 'memory' && <MemoryChip />}</span>;
  if (row.status === 'rule') return row.memory ? <span className={cx("ct-rv")}><St tone="idle">자동 추출</St><MemoryChip /></span> : <St tone="idle">자동 추출</St>;
  if (row.status === 'default') return <St tone="idle">양식 기본값</St>;
  return <span className={cx("faint")}>값 없음</span>;
}

// 값 고치기: 원본과 다르면 검토하는 사람이 바로잡는다(모든 칸). 입력 꼴은 칸 종류마다(editKind), 저장 값은 문서 JSON과 같은 꼴(fromDraft).
// 계산에는 「계산」 표시가 있는 4개만 쓰이고, 나머지 칸의 고친 값은 검토 기록(직접 수정)으로 남는다.
export default withStyles(StatusCell, [styles]);
