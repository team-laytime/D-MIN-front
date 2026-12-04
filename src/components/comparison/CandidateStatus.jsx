import Chip from "../common/Chip.jsx";
import styled from "@emotion/styled";
function CandidateStatus({
  children
}) {
  return <ComparisonStatus className={"chip blue cmp-status"} role="status">{children}</ComparisonStatus>;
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
