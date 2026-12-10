import { useEffect, useState } from 'react';
import { get } from '../api/client.js';
import { readServerSummaries } from '../utils/riskSummaryPreview.js';

const POLL_MS = 2000;
const POLL_MAX = 90; // 요약 중(PENDING)인 후보가 있으면 3분까지만 다시 본다(후보 하나는 보통 몇 초)

/**
 * 후보별 AI 리스크 요약.
 *  서버가 후보마다 리스크 평가가 끝나는 대로 만들어 둔 요약을 읽는다(GET /runs/{id}/risk-summaries). 계산 중에도 읽고,
 *  요약 중(PENDING)인 후보가 있으면 잠깐씩 다시 본다. 리스크가 갱신돼 다시 읽는 동안에는 이미 받은 요약을 그대로 둔다.
 *  서버에서 꺼 두었거나(RISK_SUMMARY_DISABLED) 실데이터라 막혔으면 active가 false라 데이터 기반 요약만 보인다.
 *  pendingSlots · failedSlots는 후보별 상태다.
 */
export default function useRiskSummaryPreview({ runId, scen, candidates, risks, enabled, running, waitForPending = true }) {
  const [state, setState] = useState(null);
  useEffect(() => {
    if (!enabled || !runId || !scen || !candidates.length) {
      setState(null);
      return undefined;
    }
    return loadFromServer({ runId, scen, candidates, risks, waitForPending }, setState, new AbortController());
  }, [runId, scen, candidates, risks, enabled, running, waitForPending]); // running: 실행이 끝나면 한 번 더 읽는다
  return enabled && state?.runId === runId && state.candidates === candidates && state.risks === risks ? state : null;
}

// 서버에 남은 요약을 읽는다. 리스크 평가가 끝난 후보만 대조하고(건수가 다르면 쓰지 않음), 이름은 계획 입력의 선박명으로 채운다.
// 리스크가 갱신돼 다시 읽는 동안 같은 실행의 이전 결과를 그대로 보여 준다(깜빡이지 않게).
function loadFromServer({ runId, scen, candidates, risks, waitForPending }, setState, controller) {
  const subject = { runId, candidates, risks };
  setState(previous => previous?.runId === runId ? { ...previous, ...subject } : null);
  const totals = Object.fromEntries(candidates
    .filter(candidate => risks[candidate.id]?.subject === candidate && risks[candidate.id]?.state === 'done' && risks[candidate.id]?.data)
    .map(candidate => [candidate.id, risks[candidate.id].data.risks?.length ?? 0]));
  const nameOf = id => scen.vessels.find(vessel => vessel.id === id)?.name ?? scen.nameByCall?.[id.split('-')[0]] ?? id.split('-')[0];
  let timer = null;
  let tries = 0;
  const load = () => get(`/runs/${runId}/risk-summaries`, { signal: controller.signal }).then(response => {
    if (controller.signal.aborted) return;
    const read = readServerSummaries(response, totals, nameOf);
    const waiting = waitForPending && response?.status === 'PENDING' && ++tries < POLL_MAX;
    // 시간이 다 돼도 요약 중이면 그 후보는 실패로 보인다(데이터 기반 요약)
    const failedSlots = waiting || !waitForPending ? read.failedSlots : [...read.failedSlots, ...read.pendingSlots];
    setState({ ...subject, ...read, failedSlots, pendingSlots: waiting ? read.pendingSlots : [], failed: failedSlots.length > 0, loading: waiting });
    if (waiting) timer = setTimeout(load, POLL_MS);
  }).catch(error => {
    if (controller.signal.aborted || error.name === 'AbortError') return;
    // 요약 API가 없는 서버(404)는 조용히 데이터 기반 요약만 보인다
    const failedSlots = error.status === 404 ? [] : Object.keys(totals).filter(slot => totals[slot] > 0);
    setState({ ...subject, active: error.status !== 404, loading: false, summaries: {}, pendingSlots: [], failedSlots, failed: failedSlots.length > 0 });
  });
  load();
  return () => {
    controller.abort();
    clearTimeout(timer);
  };
}
