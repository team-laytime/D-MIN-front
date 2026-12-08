import { useEffect, useState } from 'react';
import { get, post } from '../api/client.js';
import { prepareRiskSummary, readPreviewSummaries, readServerSummaries, RISK_SUMMARY_PREVIEW, riskSummaryFingerprint } from '../utils/riskSummaryPreview.js';

const POLL_MS = 2000;
const POLL_MAX = 60; // PENDING을 2분까지만 본다(실행이 끝난 뒤라 보통 바로 DONE)

// 화면 메모리에 둔 요약: `${runId}|${원본 해시}` → 요약. 다른 메뉴에 갔다 와도 같은 실행 · 같은 리스크면 모델을 다시 부르지 않는다.
//   다 받은 것만 둔다(일부 후보가 빠졌거나 실패하면 다음에 다시 부른다). 새로고침하면 비고, 오래된 것부터 지운다
const CACHE_MAX = 20;
const cache = new Map();
const remember = (key, summaries) => {
  cache.delete(key);
  cache.set(key, summaries);
  if (cache.size > CACHE_MAX) cache.delete(cache.keys().next().value);
};

/**
 * 후보별 AI 리스크 요약.
 *  - 기본: 서버가 실행 안(RISK_SUMMARY 단계)에서 만들어 둔 요약을 읽는다(GET /runs/{id}/risk-summaries). 아직 그 단계 전(PENDING)이면
 *    잠깐씩 다시 본다. 서버에서 꺼 두었거나(RISK_SUMMARY_DISABLED) 실데이터라 막혔으면 active가 false라 데이터 기반 요약만 보인다.
 *  - 로컬 검수(개발 화면 + VITE_RISK_SUMMARY_PREVIEW=1): 화면이 요청을 만들어 로컬 연결(8004)로 부른다(아래 메모리 캐시 포함).
 */
export default function useRiskSummaryPreview({ runId, scen, candidates, risks, enabled, sourceType }) {
  const [state, setState] = useState(null);
  useEffect(() => {
    setState(null);
    if (!enabled || !runId || !scen || !candidates.length) return undefined;
    const controller = new AbortController();
    if (!RISK_SUMMARY_PREVIEW) return loadFromServer({ runId, scen, candidates, risks }, setState, controller);
    const subject = { runId, candidates, risks };
    const load = async () => {
      try {
        const prepared = prepareRiskSummary({ runId, scen, candidates, risks, sourceType });
        if (!prepared) return;
        const source_fingerprint = await riskSummaryFingerprint(prepared.source);
        if (controller.signal.aborted) return;
        const key = `${runId}|${source_fingerprint}`;
        const hit = cache.get(key);
        if (hit) {
          setState({ ...subject, active: true, loading: false, summaries: hit, failed: false });
          return;
        }
        setState({ ...subject, active: true, loading: true, summaries: {} });
        const response = await post('/local-risk-summaries', { request: prepared.request, source_fingerprint }, { signal: controller.signal });
        if (response.source_fingerprint !== source_fingerprint) throw Error('요약 입력이 현재 리스크와 다릅니다.');
        if (!controller.signal.aborted) {
          const summaries = readPreviewSummaries(response, prepared.request, prepared.bindings);
          const failed = prepared.request.candidates.some(candidate => candidate.risks.length && !summaries[candidate.slot]);
          if (!failed) remember(key, summaries);
          setState({ ...subject, active: true, loading: false, summaries, failed });
        }
      } catch (error) {
        if (!controller.signal.aborted && error.name !== 'AbortError') setState({ ...subject, active: true, loading: false, summaries: {}, failed: true });
      }
    };
    load();
    return () => controller.abort();
  }, [runId, scen, candidates, risks, enabled, sourceType]);
  return enabled && state?.runId === runId && state.candidates === candidates && state.risks === risks ? state : null;
}

// 서버에 남은 요약을 읽는다. 리스크 평가가 끝난 후보만 대조하고(건수가 다르면 쓰지 않음), 이름은 계획 입력의 선박명으로 채운다.
function loadFromServer({ runId, scen, candidates, risks }, setState, controller) {
  const subject = { runId, candidates, risks };
  const totals = Object.fromEntries(candidates
    .filter(candidate => risks[candidate.id]?.subject === candidate && risks[candidate.id]?.state === 'done' && risks[candidate.id]?.data)
    .map(candidate => [candidate.id, risks[candidate.id].data.risks?.length ?? 0]));
  const nameOf = id => scen.vessels.find(vessel => vessel.id === id)?.name ?? scen.nameByCall?.[id.split('-')[0]] ?? id.split('-')[0];
  let timer = null;
  let tries = 0;
  const load = () => get(`/runs/${runId}/risk-summaries`, { signal: controller.signal }).then(response => {
    if (controller.signal.aborted) return;
    if (response?.status === 'PENDING') {
      setState({ ...subject, active: true, loading: true, summaries: {} });
      if (++tries < POLL_MAX) timer = setTimeout(load, POLL_MS);
      else setState({ ...subject, active: true, loading: false, summaries: {}, failed: true });
      return;
    }
    setState({ ...subject, loading: false, ...readServerSummaries(response, totals, nameOf) });
  }).catch(error => {
    if (controller.signal.aborted || error.name === 'AbortError') return;
    // 요약 API가 없는 서버(404)는 조용히 데이터 기반 요약만 보인다
    setState({ ...subject, active: error.status !== 404, loading: false, summaries: {}, failed: error.status !== 404 });
  });
  load();
  return () => {
    controller.abort();
    clearTimeout(timer);
  };
}
