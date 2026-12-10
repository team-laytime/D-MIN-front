import { useEffect, useState } from 'react';
import { get } from '../../api/client.js';

export function useRunDecision(runId, enabled) {
  const [response, setResponse] = useState(null);
  useEffect(() => {
    if (!enabled || !runId) return;
    const controller = new AbortController();
    get(`/runs/${runId}/decisions`, { signal: controller.signal }).then(({ items }) => {
      if (controller.signal.aborted) return;
      const latest = items.at(-1);
      setResponse({ runId, decision: latest?.action === 'SELECT' ? latest : null });
    }).catch(() => {
      if (!controller.signal.aborted) setResponse({ runId, error: true });
    });
    return () => controller.abort();
  }, [runId, enabled]);

  if (!enabled || !runId) return null;
  return response?.runId === runId ? response : { loading: true };
}
