import { useEffect, useState } from "react";
import { getRun } from "../../api/demurrage.js";
import { CLAIM_CONTRACT_SERVER } from "../../api/client.js";
import { briefingPollMax } from "../../utils/briefing.js";
const POLL_MS = 3000;

// AI 브리핑을 기다리는 동안(C/P 연결 직후 · 쓰는 중) run만 3초마다 다시 읽어 onRun에 넘긴다. 정한 횟수를 다 봐도 그대로면 false
export function useBriefingWait(run, onRun) {
  const id = run?.claim_id;
  const max = CLAIM_CONTRACT_SERVER ? briefingPollMax(run) : 0;
  const phase = `${id}:${max}`;
  const [gaveUp, setGaveUp] = useState(null);
  useEffect(() => {
    if (!max) return undefined;
    let live = true;
    let tries = 0;
    const timer = setInterval(() => {
      if (++tries > max) {
        clearInterval(timer);
        setGaveUp(phase);
        return;
      }
      getRun(id).then(next => live && onRun(next), () => {});
    }, POLL_MS);
    return () => {
      live = false;
      clearInterval(timer);
    };
  }, [phase]); // eslint-disable-line react-hooks/exhaustive-deps
  return max > 0 && gaveUp !== phase;
}
