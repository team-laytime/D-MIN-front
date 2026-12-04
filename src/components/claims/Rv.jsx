import styled from "@emotion/styled";
import { reasonText } from "../../utils/demurrage.js";
function Rv({
  row
}) {
  if (row.confirmed) return <span className={"c-green tiny"}>확인 완료</span>;
  if (!row.review?.length) return <span className={"faint"}>—</span>;
  return <ClaimRv className={"dm-rv"}>{row.review.map(x => <span key={x} className={"c-amber tiny"}>{reasonText(x)}</span>)}</ClaimRv>;
}
export default Rv;
const ClaimRv = styled.span`
  display: flex;
  flex-direction: column;
  gap: 1px;
`;
