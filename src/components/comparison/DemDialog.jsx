import styled from "@emotion/styled";
import { Dialog } from "@blueprintjs/core";
import { money } from "../../utils/time.js";
import { DemItems } from "./DemList.jsx";
/** 후보 비교 표의 「체선 발생 N척」을 누르면 뜨는 그 후보의 체선 발생 선박. 배를 누르면 배치 그림에서 짚는다 */
function DemDialog({
  sim,
  items,
  focusVid,
  onClose,
  onPick
}) {
  const sum = items.reduce((s, x) => s + x.cents, 0);
  // 배를 고르면 창을 닫고 배치 그림으로 옮기므로, 닫을 때 「N척」 단추로 포커스를 돌려 화면이 위로 튀지 않게 한다
  return <ComparisonDemDialog isOpen={Boolean(sim)} onClose={onClose} shouldReturnFocusOnClose={false} title={sim ? `${sim.label} 체선 발생 선박 · ${items.length}척 · ${money(sum)}` : ''}>
      <DemItems items={items} focusVid={focusVid} onPick={onPick} />
    </ComparisonDemDialog>;
}
export default DemDialog;
const ComparisonDemDialog = styled(Dialog)`
  &.bp6-dialog {
    width: min(640px, calc(100vw - 40px));
    padding-bottom: 0;
  }
`;
