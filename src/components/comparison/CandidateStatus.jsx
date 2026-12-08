import Chip from "../common/Chip.jsx";
import styled from "@emotion/styled";
/** 후보 칸 상태 칩. waiting(앞 후보를 기다림 · 대기열)이면 파랑 대신 회색 */
function CandidateStatus({
  children,
  waiting = false
}) {
  return <ComparisonStatus className={`chip ${waiting ? '' : 'blue'} cmp-status`} role="status">{children}</ComparisonStatus>;
}
export default CandidateStatus;
const ComparisonStatus = styled(Chip)`
  &.chip {
    display: flex;
    width: fit-content;
    gap: 5px;
    margin-top: 5px;
    background: var(--bg-2);
    font-family: var(--sans);
  }
  &::before {
    content: '';
    width: 5px;
    height: 5px;
    border-radius: 50%;
    background: currentColor;
  }
`;
