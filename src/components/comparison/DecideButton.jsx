import { Button } from "@blueprintjs/core";
/** 후보 비교 맨 위 「확정하기」. 후보를 불러오는 동안에도 같은 자리에 두고(누를 수는 없음), 후보가 있으면 확정 창을 연다 */
function DecideButton({
  disabled = false,
  onClick
}) {
  return <Button intent="primary" icon="endorsed" endIcon="arrow-right" data-tour="decide" disabled={disabled} onClick={onClick}>확정하기</Button>;
}
export default DecideButton;
