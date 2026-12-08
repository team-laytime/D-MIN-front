import { useEffect, useState } from 'react';
import { post } from '../api/client.js';
import { prepareRiskSummary, readPreviewSummaries, RISK_SUMMARY_PREVIEW, riskSummaryFingerprint } from '../utils/riskSummaryPreview.js';

// 화면 메모리에 둔 요약: `${runId}|${원본 해시}` → 요약. 다른 메뉴에 갔다 와도 같은 실행 · 같은 리스크면 모델을 다시 부르지 않는다.
//   다 받은 것만 둔다(일부 후보가 빠졌거나 실패하면 다음에 다시 부른다). 새로고침하면 비고, 오래된 것부터 지운다
const CACHE_MAX = 20;
const cache = new Map();
const remember = (key, summaries) => {
  cache.delete(key);
  cache.set(key, summaries);
  if (cache.size > CACHE_MAX) cache.delete(cache.keys().next().value);
};

/** 검수 플래그가 켜진 개발 화면에서만 호출한다. 운영 빌드의 서버 경로는 추가하지 않는다. */
export default function useRiskSummaryPreview({ runId, scen, candidates, risks, enabled, sourceType }) {
  const [state, setState] = useState(null);
  useEffect(() => {
    setState(null);
    if (!RISK_SUMMARY_PREVIEW || !enabled || !runId || !scen || !candidates.length) return undefined;
    const controller = new AbortController();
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
          setState({ ...subject, loading: false, summaries: hit, failed: false });
          return;
        }
        setState({ ...subject, loading: true, summaries: {} });
        const response = await post('/local-risk-summaries', { request: prepared.request, source_fingerprint }, { signal: controller.signal });
        if (response.source_fingerprint !== source_fingerprint) throw Error('요약 입력이 현재 리스크와 다릅니다.');
        if (!controller.signal.aborted) {
          const summaries = readPreviewSummaries(response, prepared.request, prepared.bindings);
          const failed = prepared.request.candidates.some(candidate => candidate.risks.length && !summaries[candidate.slot]);
          if (!failed) remember(key, summaries);
          setState({ ...subject, loading: false, summaries, failed });
        }
      } catch (error) {
        if (!controller.signal.aborted && error.name !== 'AbortError') setState({ ...subject, loading: false, summaries: {}, failed: true });
      }
    };
    load();
    return () => controller.abort();
  }, [runId, scen, candidates, risks, enabled, sourceType]);
  return enabled && state?.runId === runId && state.candidates === candidates && state.risks === risks ? state : null;
}
