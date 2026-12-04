import Chip from "../common/Chip.jsx";
import styled from "@emotion/styled";
import St from "../common/St.jsx";
import MemoryChip from "./MemoryChip.jsx";
import { REASON } from "../../utils/contract.js";
function StatusCell({
  row,
  rv
}) {
  if (rv) {
    return <CtRv className={"ct-rv"}>
        {rv.from ? <Chip className={"chip blue"}>{rv.from} 값 적용</Chip> : 'value' in rv ? <Chip className={"chip blue"}>직접 수정</Chip> : <St tone="ok">{row.reason === 'scan' ? '변경 조항 없음' : '원문과 일치'}</St>}
        <span className={"faint tiny"}>{rv.by}{rv.at && <> · <span className={"num"}>{rv.at.slice(11)}</span></>}</span>
        {row.memory && <MemoryChip />}
      </CtRv>;
  }
  if (row.status === 'review') return <CtRv className={"ct-rv"}><St tone="warn">검토 필수</St><Chip className={"chip amber"}>{REASON[row.reason]}</Chip>{row.memory && row.reason !== 'memory' && <MemoryChip />}</CtRv>;
  if (row.status === 'rule') return row.memory ? <CtRv className={"ct-rv"}><St tone="idle">자동 추출</St><MemoryChip /></CtRv> : <St tone="idle">자동 추출</St>;
  if (row.status === 'default') return <St tone="idle">양식 기본값</St>;
  return <span className={"faint"}>값 없음</span>;
}

// 값 고치기: 원본과 다르면 검토하는 사람이 바로잡는다(모든 칸). 입력 꼴은 칸 종류마다(editKind), 저장 값은 문서 JSON과 같은 꼴(fromDraft).
// 계산에는 「계산」 표시가 있는 4개만 쓰이고, 나머지 칸의 고친 값은 검토 기록(직접 수정)으로 남는다.
export default StatusCell;
const CtRv = styled.span`
  display: inline-flex;
  align-items: center;
  gap: 6px;
  white-space: nowrap;

  & .chip {
    min-width: 96px;
    justify-content: center;
    text-align: center;
  }
`;
