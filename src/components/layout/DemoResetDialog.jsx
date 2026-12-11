// 12-07 스케줄러의 「시연 초기화」: 확인을 받은 뒤 서버에서 이 기준 시각의 데이터를 지우고(POST /demo/reset) 화면도 처음으로 돌린다.
//   확인 없이 지우는 경로는 없다. 서버 초기화가 꺼졌으면(404) 화면만 처음으로 돌린다. 409(계산이 남음, 또는 시연 기준점 전 자료)는 서버 문구를
//   그대로 대화상자 안에 보이고 닫지 않는다. 기준점을 쓸 수 있으면(onUseCheckpoint) 「시연 처음으로」로 바로 넘어가는 단추를 둔다.
import { useRef, useState } from "react";
import styled from "@emotion/styled";
import { ClassNames } from "@emotion/react";
import { Button, Dialog, OverlayToaster } from "@blueprintjs/core";
import { kstText, resetDemoData, resetDeletedCount } from "../../api/planning.js";
import { requestRunQueueRefresh } from "../../utils/runQueue.js";
const REMOVED = ['계산 결과', '확정과 확정 일정', '보낸 메일', '조건 변경 요청', '이 시각의 선례'];
function DemoResetDialog({
  isOpen,
  onClose,
  planInputId,
  baseAt,
  resetDemo,
  onUseCheckpoint
}) {
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState(null);
  const [conflict, setConflict] = useState(false);
  const toasterRef = useRef(null);
  // 같은 틱 연타도 막는다(상태 busy는 다음 렌더에야 보여 POST가 두 번 나갈 수 있음)
  const busyRef = useRef(false);
  const atText = kstText(baseAt) || '-';
  const close = () => {
    if (busy) return;
    setError(null);
    setConflict(false);
    onClose();
  };
  const confirm = async () => {
    if (busyRef.current || planInputId == null) return;
    busyRef.current = true;
    setBusy(true);
    setError(null);
    setConflict(false);
    try {
      const res = await resetDemoData(planInputId);
      resetDemo();
      requestRunQueueRefresh();
      toasterRef.current?.show(res ? {
        intent: 'success',
        message: `기준 시각 ${atText}의 데이터를 지웠습니다(${resetDeletedCount(res)}건)`
      } : {
        intent: 'warning',
        message: '서버 초기화를 쓸 수 없어 화면만 처음으로 돌렸습니다'
      });
      onClose();
    } catch (e) {
      setConflict(e.status === 409);
      setError(e.status === 409 ? `지우지 못했습니다. ${e.message}` : `지우지 못했습니다: ${e.message}`);
    } finally {
      busyRef.current = false;
      setBusy(false);
    }
  };
  return <ClassNames>
      {({
      css
    }) => <>
          <ResetDialog isOpen={isOpen} onClose={close} canEscapeKeyClose={!busy} canOutsideClickClose={!busy} title="이 기준 시각을 처음 상태로 돌릴까요?" aria-label="이 기준 시각을 처음 상태로 돌릴까요?">
            <ResetBody>
              <p>기준 시각 <b className={"num"}>{atText}</b> (KST)</p>
              <div>
                <p className={"sub"}>서버에서 지워지는 것</p>
                <ul>{REMOVED.map(x => <li key={x}>{x}</li>)}</ul>
              </div>
              <p className={"sub"}>다른 날짜와 미리 넣은 선례는 남습니다.</p>
              <p className={"warn"}>되돌릴 수 없습니다.</p>
              {error && <p className={"err"} role="alert">{error}</p>}
            </ResetBody>
            <ResetActions>
              <Button text="취소" disabled={busy} onClick={close} />
              {conflict && onUseCheckpoint && <Button icon="history" text="시연 처음으로" disabled={busy} onClick={() => {
                close();
                onUseCheckpoint();
              }} />}
              <Button intent="danger" text={busy ? '지우는 중' : '처음 상태로'} loading={busy} disabled={busy || planInputId == null} onClick={confirm} />
            </ResetActions>
          </ResetDialog>
          <OverlayToaster ref={toasterRef} position="top" className={css`
              & .bp6-toast { box-shadow: none; border-radius: 0; }
            `} />
        </>}
    </ClassNames>;
}
export default DemoResetDialog;
const ResetDialog = styled(Dialog)`
  && {
    width: 440px;
    padding-bottom: 0;
    border-radius: 0;
    box-shadow: none;
    background: var(--bg-2);
  }
  && .bp6-dialog-header {
    border-radius: 0;
    box-shadow: none;
    background: var(--bg-3);
    border-bottom: 1px solid var(--line-2);
  }
`;
const ResetBody = styled.div`
  display: flex;
  flex-direction: column;
  gap: 12px;
  padding: 16px;
  font-size: calc(13px * var(--fs));
  color: var(--fg);

  & p {
    margin: 0;
  }
  & .num {
    font-family: var(--mono);
  }
  & .sub {
    color: var(--fg-2);
  }
  & ul {
    margin: 4px 0 0;
    padding-left: 18px;
  }
  & li {
    line-height: 1.7;
  }
  & .warn {
    color: var(--red);
    font-weight: 600;
  }
  & .err {
    color: var(--red);
  }
`;
const ResetActions = styled.footer`
  display: flex;
  justify-content: flex-end;
  gap: 8px;
  padding: 12px 16px;
  border-top: 1px solid var(--line);
`;
