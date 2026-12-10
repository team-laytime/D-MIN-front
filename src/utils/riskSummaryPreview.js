import { KIND, riskLabel } from './risk.js';

/** 요약 글의 {{참조}}를 이름으로 채우고 바로 붙은 조사(은/는 · 이/가 · 을/를 · 과/와)를 받침에 맞춘다. 모르는 참조 · 남은 괄호 · 300자 초과면 null */
export function fillSummaryTemplate(template, bindings) {
  let valid = true;
  const text = template.replace(/\{\{([^{}]+)\}\}(?:(은|는|이|가|을|를|과|와)(?=\s|[,.!?·]|$))?/g, (_, key, particle = '') => {
    if (!Object.hasOwn(bindings, key)) { valid = false; return ''; }
    const value = String(bindings[key]);
    if (particle && /^[가-힣]$/.test(value.at(-1) ?? '')) {
      const closed = (value.charCodeAt(value.length - 1) - 0xAC00) % 28 !== 0;
      const pair = [['은', '는'], ['이', '가'], ['을', '를'], ['과', '와']].find(pair => pair.includes(particle));
      particle = pair[closed ? 0 : 1];
    }
    return value + particle;
  });
  return valid && !/[{}]/.test(text) && Array.from(text).length <= 300 ? text : null;
}

const cleanHeading = heading => typeof heading === 'string' && /^[가-힣 ·]{1,24}$/.test(heading.trim()) ? heading.trim() : null;

/** 꺼 둔 기능 · 실데이터 차단은 보일 것이 없다(데이터 기반 요약만, 실패 안내 없음) */
const QUIET_FALLBACKS = new Set(['RISK_SUMMARY_DISABLED', 'REAL_BLOCKED']);

/**
 * 서버가 후보마다 남긴 위험 요약(GET /runs/{id}/risk-summaries)을 후보별 글로 바꾼다.
 * vesselRefs(익명 참조 → 선박 ID)를 nameOf로 이름을 채운다. 화면의 리스크 건수(totals[slot], 평가가 끝난 후보만)와 다르면 쓰지 않는다.
 * 돌려주는 값: { active: AI 요약을 쓰는 실행인지, summaries: {slot: {text, heading}}, pendingSlots: 요약 중, failedSlots: 리스크가 있는데 요약을 못 쓴 후보 }
 */
export function readServerSummaries(response, totals, nameOf) {
  const candidates = ['DONE', 'PENDING'].includes(response?.status) ? response.candidates ?? [] : [];
  const active = candidates.some(candidate => !QUIET_FALLBACKS.has(candidate.fallback));
  const summaries = {};
  const pendingSlots = [];
  const failedSlots = [];
  for (const item of candidates) {
    const total = totals[item.slot];
    if (total === undefined || QUIET_FALLBACKS.has(item.fallback)) continue;
    if (item.status === 'PENDING') {
      pendingSlots.push(item.slot);
      continue;
    }
    const bindings = Object.fromEntries(Object.entries(item.vesselRefs ?? {}).map(([ref, id]) => [ref, nameOf(id)]));
    const text = (item.source === 'AI' || item.source === 'RULE') && item.total === total && typeof item.summaryTemplate === 'string'
      ? fillSummaryTemplate(item.summaryTemplate, bindings) : null;
    if (text) {
      const heading = item.source === 'AI' ? cleanHeading(item.heading) : null;
      summaries[item.slot] = { text, ...(heading ? { heading } : {}) };
    } else if (total > 0) {
      failedSlots.push(item.slot);
    }
  }
  return { active, summaries, pendingSlots, failedSlots };
}

export function compactSourceSummary(data, name) {
  const rank = { HIGH: 0, MEDIUM: 1, LOW: 2 };
  const priority = { DELAY: 0, LAYTIME: 1, TANK: 2, WEATHER: 3 };
  const risks = [...(data.risks ?? [])].sort((a, b) => (rank[a.severity] ?? 3) - (rank[b.severity] ?? 3)
    || (priority[a.kind] ?? 4) - (priority[b.kind] ?? 4));
  if (!risks.length) return '이번 평가에서 확인된 리스크는 없습니다.';
  const primary = risks[0];
  const ship = primary.vessel_ids?.[0] ? name(primary.vessel_ids[0]) : '해당 선박';
  let first = primary.kind === 'LAYTIME' && Number.isFinite(primary.evidence?.slack_h)
    ? `${ship}의 체선 여유는 ${primary.evidence.slack_h}시간입니다.`
    : `${primary.kind === 'DELAY' ? '지연 시나리오: ' : ''}${riskLabel(primary, name)} 항목을 확인해야 합니다.`;
  const kinds = [...new Set(risks.filter(risk => risk.kind !== primary.kind).map(risk => KIND[risk.kind]).filter(Boolean))];
  const rest = kinds.length ? ` ${kinds.join('·')} 항목도 함께 확인해야 합니다.` : '';
  if (Array.from(first + rest).length > 300) first = `${KIND[primary.kind] ?? '현재 조건의'} 위험을 먼저 확인해야 합니다.`;
  return first + rest;
}
