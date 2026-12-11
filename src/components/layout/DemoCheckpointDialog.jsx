// 시연 기준점 확인창. mode 'restore': 저장해 둔 처음 상태로 되돌린다 / 'save': 지금 상태를 기준점으로 덮어 저장한다(관리자).
import { useRef, useState } from "react";
import styled from "@emotion/styled";
import { ClassNames } from "@emotion/react";
import { Button, Dialog, OverlayToaster } from "@blueprintjs/core";
import { kstText } from "../../api/planning.js";
import { checkpointCount, restoreCheckpoint, saveCheckpoint } from "../../api/demoCheckpoint.js";
import { requestRunQueueRefresh } from "../../utils/runQueue.js";
function DemoCheckpointDialog({
  isOpen,
  onClose,
  mode,
  status,
  onSaved,
  resetDemo
}) {
  const restore = mode === 'restore';
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState(null);
  const [done, setDone] = useState(null);
  const toasterRef = useRef(null);
  const busyRef = useRef(false);
  const close = () => {
    if (busy) return;
    setError(null);
    setDone(null);
    onClose();
  };
  const confirm = async () => {
    if (busyRef.current) return;
    busyRef.current = true;
    setBusy(true);
    setError(null);
    try {
      if (restore) {
        const res = await restoreCheckpoint();
        resetDemo();
        requestRunQueueRefresh();
        setDone(checkpointCount(res));
      } else {
        await saveCheckpoint();
        onSaved?.();
        toasterRef.current?.show({ intent: 'success', message: '시연 기준점을 저장했습니다' });
        onClose();
      }
    } catch (e) {
      setError(e.status === 409 ? e.message : `${restore ? '되돌리지' : '저장하지'} 못했습니다: ${e.message}`);
    } finally {
      busyRef.current = false;
      setBusy(false);
    }
  };
  const savedAt = status?.savedAt ? `${kstText(status.savedAt) || '-'} (KST)` : '-';
  const title = restore ? '시연을 처음으로 되돌릴까요?' : '시연 기준점을 저장할까요?';
  return <ClassNames>
      {({
      css
    }) => <>
          <CkDialog isOpen={isOpen} onClose={close} canEscapeKeyClose={!busy} canOutsideClickClose={!busy} title={title} aria-label={title}>
            <CkBody>
              <p>기준점 저장 시각 <b className={"num"}>{savedAt}</b></p>
              {done ? <>
                  <p>되돌렸습니다 (지운 {done.deleted}건 · 되돌린 {done.restored}건)</p>
                  <p className={"sub"}>화면을 새로고침하면 처음 상태로 보입니다.</p>
                </> : restore ? <>
                  <p><span className={"sub"}>되돌아가는 것</span> 계획 · 확정, 계약 수정 · 잠금, SOF, 청구 · 협상 · 메일 초안, 올린 파일</p>
                  <p><span className={"sub"}>남는 것</span> 계정, 기록 로그, 모의 사례</p>
                  <p className={"warn"}>AI 작업이 도는 중이면 끝난 뒤 누르세요</p>
                </> : <p>지금 상태를 시연 처음 상태로 저장합니다. 이전 기준점은 덮어씁니다.</p>}
              {error && <p className={"err"} role="alert">{error}</p>}
            </CkBody>
            <CkActions>
              {done ? <Button intent="primary" text="새로고침" onClick={() => window.location.reload()} /> : <>
                  <Button text="취소" disabled={busy} onClick={close} />
                  <Button intent={restore ? 'danger' : 'primary'} text={busy ? '진행 중' : restore ? '처음으로' : '저장'} loading={busy} disabled={busy} onClick={confirm} />
                </>}
            </CkActions>
          </CkDialog>
          <OverlayToaster ref={toasterRef} position="top" className={css`
              & .bp6-toast { box-shadow: none; border-radius: 0; }
            `} />
        </>}
    </ClassNames>;
}
export default DemoCheckpointDialog;
const CkDialog = styled(Dialog)`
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
const CkBody = styled.div`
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
    margin-right: 6px;
  }
  & .warn,
  & .err {
    color: var(--red);
  }
  & .warn {
    font-weight: 600;
  }
`;
const CkActions = styled.footer`
  display: flex;
  justify-content: flex-end;
  gap: 8px;
  padding: 12px 16px;
  border-top: 1px solid var(--line);
`;
