// 12-07 상단 「계산 대기열」: 서버가 계산 중이거나 기다리는 실행(GET /runs/queue)을 보여 멈춘 것처럼 보이지 않게 한다.
//   스케줄러에게만. 30초마다 읽고(창이 숨겨지면 멈춤), 펼치면 5초마다. 대기열을 모르는 예전 서버(404)면 버튼을 숨긴다.
//   하지 않는 것: 순서 바꾸기, 행을 눌러 그 날짜로 이동
import { useCallback, useEffect, useRef, useState } from "react";
import styled from "@emotion/styled";
import { ClassNames } from "@emotion/react";
import { Button, PopoverNext } from "@blueprintjs/core";
import { cancelRun, kstText, loadRunQueue } from "../../api/planning.js";
import DataTable from "../common/DataTable.jsx";
import { RUN_QUEUE_REFRESH, queueButtonText, queueCanCancel, queueConditionText, queueElapsedText, queueStatusText, queueStatusTone } from "../../utils/runQueue.js";
const IDLE_MS = 30000;
const OPEN_MS = 5000;
function RunQueue() {
  const [items, setItems] = useState([]);
  // null: 아직 모름(첫 정상 응답 전에는 버튼을 그리지 않는다, 예전 서버에서 깜빡이지 않게), false: 예전 서버(404)
  const [supported, setSupported] = useState(null);
  const [error, setError] = useState(null);
  const [open, setOpen] = useState(false);
  const [now, setNow] = useState(() => Date.now());
  const [cancelling, setCancelling] = useState({});
  const ctlRef = useRef(null);
  const load = useCallback(async () => {
    ctlRef.current?.abort();
    const ctl = new AbortController();
    ctlRef.current = ctl;
    try {
      const list = await loadRunQueue(ctl.signal);
      if (ctl.signal.aborted) return;
      if (list === null) {
        setSupported(false);
        return;
      }
      setSupported(true);
      setItems(list);
      setError(null);
      setNow(Date.now());
    } catch (e) {
      if (e.name === 'AbortError' || ctl.signal.aborted) return;
      setError(`대기열을 읽지 못했습니다: ${e.message}`);
    }
  }, []);

  // 창이 보일 때만 읽는다. 펼치면 바로 한 번 읽고 5초마다, 접으면 바로 읽지 않고 30초 타이머만 다시 건다.
  //   처음 그릴 때와 창이 다시 보일 때는 바로 읽는다. 멈출 때(숨김, 언마운트, 간격 변경) 타이머와 진행 중 요청을 정리한다
  useEffect(() => {
    if (supported === false) return undefined;
    let timer = null;
    const stop = () => {
      clearInterval(timer);
      timer = null;
      ctlRef.current?.abort();
    };
    const start = now => {
      stop();
      if (document.hidden) return;
      if (now) load();
      timer = setInterval(load, open ? OPEN_MS : IDLE_MS);
    };
    const onVisible = () => document.hidden ? stop() : start(true);
    // 아직 첫 정상 응답 전(supported null)이면 바로 읽는다(StrictMode 이중 마운트, 첫 응답 전 재실행에서도 첫 조회가 바로 일어나게)
    start(open || supported === null);
    document.addEventListener('visibilitychange', onVisible);
    return () => {
      stop();
      document.removeEventListener('visibilitychange', onVisible);
    };
  }, [open, supported, load]);
  // 12-07 다른 곳(시연 초기화)이 대기열이 바뀌었다고 알리면 바로 다시 읽는다. 창이 숨겨져 있으면 다음 주기에 맡긴다
  useEffect(() => {
    if (supported === false) return undefined;
    const onRefresh = () => {
      if (!document.hidden) load();
    };
    window.addEventListener(RUN_QUEUE_REFRESH, onRefresh);
    return () => window.removeEventListener(RUN_QUEUE_REFRESH, onRefresh);
  }, [supported, load]);
  const cancel = async item => {
    setCancelling(c => ({
      ...c,
      [item.runId]: true
    }));
    try {
      await cancelRun(item.runId);
      await load();
    } catch (e) {
      setError(`취소하지 못했습니다: ${e.message}`);
    } finally {
      setCancelling(c => {
        const next = {
          ...c
        };
        delete next[item.runId];
        return next;
      });
    }
  };
  if (!supported) return null;
  const content = <QueueBody>
      <QueueHead>
        <b>계산 대기열</b>
        <span className={"faint"}>서버는 계산을 하나씩 돌립니다. 5초마다 새로 읽습니다.</span>
      </QueueHead>
      {error && <p className={"c-red small pad"}>{error}</p>}
      {items.length === 0 ? !error && <p className={"muted pad"}>대기 중인 계산이 없습니다</p> : <DataTable>
          <thead>
            <tr><th>상태</th><th>기준 시각</th><th>조건</th><th className={"r"}>경과</th><th /></tr>
          </thead>
          <tbody>
            {items.map(item => <tr key={item.runId}>
                <td className={`st ${queueStatusTone(item)}`}>{queueStatusText(item)}</td>
                <td className={"num"}>{kstText(item.at) || '-'}{item.days ? <span className={"faint"}> {item.days}일</span> : null}</td>
                <td className={"num"}>{queueConditionText(item)}</td>
                <td className={"num r"}>{queueElapsedText(item, now)}</td>
                <td className={"r"}>
                  <Button size="small" variant="minimal" intent="danger" text="취소" disabled={!queueCanCancel(item) || Boolean(cancelling[item.runId])} onClick={() => cancel(item)} />
                </td>
              </tr>)}
          </tbody>
        </DataTable>}
    </QueueBody>;
  return <ClassNames>
      {({
      css
    }) =>
      // 12-07 옛 Popover는 React 19에서 위치를 못 잡아 왼쪽 위에 떴다(Shell 사용자 메뉴와 같은 이유) → PopoverNext, 화살표 없이
      <PopoverNext placement="bottom-end" arrow={false} isOpen={open} onInteraction={next => setOpen(next)} popoverClassName={css`
            && { box-shadow: none; border-radius: 0; border: 0; }
            && .bp6-popover-content { border-radius: 0; background: var(--bg-3); }
          `} content={content}>
          <Button variant="minimal" size="small" icon="list" text={queueButtonText(items.length)} aria-label={`계산 대기열 ${items.length}건`} />
        </PopoverNext>}
    </ClassNames>;
}
export default RunQueue;
const QueueBody = styled.div`
  width: 460px;
  max-height: 360px;
  overflow: auto;
  font-size: calc(12.5px * var(--fs));

  & .pad {
    padding: 10px 12px;
  }
  & .muted {
    color: var(--fg-2);
  }
  & .faint {
    color: var(--fg-3);
  }
  & .c-red {
    color: var(--red);
  }
  & td.st {
    white-space: nowrap;
  }
  & td.st.fg {
    color: var(--fg);
    font-weight: 600;
  }
  & td.st.amber {
    color: var(--amber);
  }
  & td.st.faint {
    color: var(--fg-3);
  }
`;
const QueueHead = styled.div`
  display: flex;
  flex-direction: column;
  gap: 2px;
  padding: 10px 12px 8px;
  background: var(--bg-1);

  & .faint {
    font-size: calc(11px * var(--fs));
  }
`;
