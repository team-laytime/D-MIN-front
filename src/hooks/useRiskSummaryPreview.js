import { useEffect, useState } from 'react';
import { post } from '../api/client.js';
import { prepareRiskSummary, readPreviewSummaries, RISK_SUMMARY_PREVIEW, riskSummaryFingerprint } from '../utils/riskSummaryPreview.js';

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
        setState({ ...subject, loading: true, summaries: {} });
        const source_fingerprint = await riskSummaryFingerprint(prepared.source);
        if (controller.signal.aborted) return;
        const response = await post('/local-risk-summaries', { request: prepared.request, source_fingerprint }, { signal: controller.signal });
        if (response.source_fingerprint !== source_fingerprint) throw Error('요약 입력이 현재 리스크와 다릅니다.');
        if (!controller.signal.aborted) {
          const summaries = readPreviewSummaries(response, prepared.request, prepared.bindings);
          setState({ ...subject, loading: false, summaries,
            failed: prepared.request.candidates.some(candidate => candidate.risks.length && !summaries[candidate.slot]) });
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
