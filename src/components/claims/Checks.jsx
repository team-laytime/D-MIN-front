import styled from "@emotion/styled";
import St from "../common/St.jsx";
function Checks({
  checks
}) {
  const C = [['lines_ok', '행 계산'], ['continuity_ok', '시간 연속'], ['required_ok', '필수 항목'], ['totals_ok', '합계 일치']];
  return <ClaimChecks className={"dm-checks"}>{C.map(([k, l]) => <St key={k} tone={checks[k] ? 'ok' : 'warn'}>{l}</St>)}</ClaimChecks>;
}
export default Checks;
const ClaimChecks = styled.span`
  display: inline-flex;
  gap: 10px;
  margin-right: 6px;
  font-size: calc(11px * var(--fs));
`;
