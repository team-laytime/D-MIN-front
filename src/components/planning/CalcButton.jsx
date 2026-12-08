import { Button, Spinner } from "@blueprintjs/core";
/** 계획 조건 맨 위 「계산하기」. 화면을 불러오는 동안에도 같은 자리 · 모양으로 두어, 누르면 바로 후보 비교로 넘어간다 */
function CalcButton({
  running = false,
  disabled = false,
  title,
  onClick
}) {
  return <Button intent="primary" icon={running ? <Spinner size={14} /> : 'calculator'} endIcon="arrow-right" disabled={disabled} title={title} onClick={onClick}>
      {running ? '계산 중' : '계산하기'}
    </Button>;
}
export default CalcButton;
