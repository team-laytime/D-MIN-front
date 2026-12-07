import styled from "@emotion/styled";
import St from "../common/St.jsx";
function Checks({
  checks
}) {
  const C = [['lines_ok', '행마다 시간 계산이 맞음', '행 시간 계산이 안 맞음'], ['continuity_ok', '시간이 빈틈없이 이어짐', '중간에 빈 시간이 있음'], ['required_ok', '꼭 필요한 칸이 다 있음', '꼭 필요한 칸이 빠짐'], ['totals_ok', '합계가 청구서와 같음', '합계가 청구서와 다름']];
  const bad = C.filter(([k]) => !checks[k]);
  // 다 통과면 한 줄, 아니면 걸린 것만 — 자세한 목록은 마우스를 올리면
  return <ClaimChecks className={"dm-checks"} title={C.map(([k, ok, no]) => checks[k] ? `통과: ${ok}` : `확인 필요: ${no}`).join('\n')}>{bad.length ? bad.map(([k, , no]) => <St key={k} tone="warn">{no}</St>) : <St tone="ok">청구서 검산 4가지 모두 통과</St>}</ClaimChecks>;
}
export default Checks;
const ClaimChecks = styled.span`
  display: inline-flex;
  gap: 10px;
  margin-right: 6px;
  font-size: calc(11px * var(--fs));
`;
