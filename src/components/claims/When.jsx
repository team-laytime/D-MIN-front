import styled from "@emotion/styled";
import { timeText } from "../../utils/demurrage.js";
/** 시각 칸: KST, 항구가 다른 시간대면 아래에 현지 시각 */
function When({
  iso,
  tz
}) {
  return <ClaimWhen className={"dm-when"}><div className={"num"}>{timeText(iso).slice(5)}</div>{tz !== 'Asia/Seoul' && <div className={"faint tiny"}>현지 <span className={"num"}>{timeText(iso, tz).slice(5)}</span></div>}</ClaimWhen>;
}
export default When;
const ClaimWhen = styled.div`
  white-space: nowrap;
`;
