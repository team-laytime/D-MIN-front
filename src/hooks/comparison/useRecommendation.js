// 후보 추천(GET /runs/{id}/recommendation): 실행이 끝나면 한 번 받고, 아직 RECOMMEND 전(PENDING)이면 잠깐씩 다시 본다.
// 기준 계산이면 그 실행, 조건 반영 미리보기면 그 What-If 실행의 추천이다.
// 결정 보조용이다. 확정은 스케줄러가 「이 안으로 확정」에서 한다. 글은 서버가 준 그대로 보이고 화면에서 다시 만들지 않는다.
import { useEffect, useState } from "react";
import { errorText } from "../../api/client.js";
import { loadRecommendation, toRecommendation } from "../../utils/agent.js";
const POLL_MS = 2000;
const POLL_MAX = 60; // PENDING을 2분까지만 본다(실행이 끝난 뒤라 보통 바로 DONE · NONE)

/** 실행 runId의 추천. on이 아니면(계산 중 · 스케줄러 아님) 부르지 않는다. {status:'ERROR', error}는 못 받음 */
export function useRecommendation(runId, on) {
  const [rec, setRec] = useState(null);
  useEffect(() => {
    setRec(null);
    if (!runId || !on) return undefined;
    const ctl = new AbortController();
    let timer = null;
    let tries = 0;
    const load = () => loadRecommendation(runId, ctl.signal).then(res => {
      if (ctl.signal.aborted) return;
      const m = toRecommendation(res);
      setRec(m);
      if (m?.status === 'PENDING' && ++tries < POLL_MAX) timer = setTimeout(load, POLL_MS);
    }).catch(e => {
      if (ctl.signal.aborted || e.name === 'AbortError') return;
      // 추천이 없는 서버(404)는 조용히 넘어간다
      setRec(e.status === 404 ? null : {
        status: 'ERROR',
        error: errorText(e)
      });
    });
    load();
    return () => {
      ctl.abort();
      clearTimeout(timer);
    };
  }, [runId, on]);
  return rec;
}
