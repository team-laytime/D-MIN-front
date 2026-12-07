import { Alert } from "@blueprintjs/core";
import { clearFailed } from "../../hooks/useContract.js";
/** 계약 화면에서 바꾸는 요청(삭제 · 검토 · 잠금)이 거절되면 그 이유를 팝업으로 보인다. */
function FailedAlert({
  message
}) {
  return <Alert isOpen={!!message} intent="danger" icon="error" confirmButtonText="확인" canEscapeKeyCancel canOutsideClickCancel onConfirm={clearFailed} onCancel={clearFailed}>
      {/* 서버 문구는 「…입니다. 거래를 다시 열고 …」처럼 여러 문장이라 문장마다 줄을 나눈다 */}
      {message?.split(/(?<=[.。])\s+/).map((line, i) => <p key={i}>{line}</p>)}
    </Alert>;
}
export default FailedAlert;
