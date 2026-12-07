import styled from "@emotion/styled";
import { useApp } from "../../stores/AppProvider.jsx";
import { Tooltip } from "@blueprintjs/core";
import { fmtFull } from "../../utils/time.js";
// 시계 자리에는 데이터셋의 기준 시각 T(화면의 「지금」)를 보인다. 실제 오늘 날짜와 섞이면 재생 중인 데이터가 헷갈린다.
function Clock() {
  const {
    scen,
    scheduleKnown
  } = useApp();
  // 계획을 불러오지 않는 지불 · 계약 담당은 확정 일정 기준 시각, 확정이 없으면 그렇게 적는다
  if (!scen && scheduleKnown === false) return <ClockElement className={"clock"}><span className={"faint"}>아직 정해진 스케줄 없음</span></ClockElement>;
  return <Tooltip content="현재 시각. 이 시각 뒤의 일은 계획에 쓰지 않습니다" placement="bottom">
      <ClockElement className={"clock mono"}>
        <span className={"faint"}>현재</span> <b>{scen || scheduleKnown ? fmtFull(0) : '-'}</b> <span className={"faint"}>KST</span>
      </ClockElement>
    </Tooltip>;
}
export default Clock;
const ClockElement = styled.span`
  font-size: calc(12px * var(--fs));
  color: var(--fg);

  & b {
    font-weight: 500;
  }
`;
