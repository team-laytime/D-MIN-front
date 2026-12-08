import { KIND, riskLabel, shownRiskNotes } from './risk.js';

export const RISK_SUMMARY_PREVIEW = import.meta.env?.DEV && import.meta.env?.VITE_RISK_SUMMARY_PREVIEW === '1';
const stable = value => Array.isArray(value) ? value.map(stable) : value && typeof value === 'object'
  ? Object.fromEntries(Object.keys(value).sort().map(key => [key, stable(value[key])])) : value;
const fact = (key, value, required = false) => ({ key, value, required });

/** 로컬 전용 어댑터. 실제 선박명·서버 리스크 ID는 모델 요청에 포함하지 않는다. */
export function prepareRiskSummary({ runId, scen, candidates, risks, sourceType }) {
  const entries = candidates.map(candidate => ({ candidate, state: risks[candidate.id] }))
    .filter(({ candidate, state }) => state?.subject === candidate && state.state === 'done' && state.data);
  if (!entries.length || candidates.some(candidate => risks[candidate.id]?.state === 'running')) return null;
  const ids = [...new Set(entries.flatMap(({ state }) => state.data.risks.flatMap(r => r.vessel_ids ?? [])))].sort();
  const bindings = Object.fromEntries(ids.map((id, index) => {
    const vessel = scen.vessels.find(v => v.id === id);
    return [`entity:vessel-${index}`, vessel?.name ?? scen.nameByCall?.[id.split('-')[0]] ?? id.split('-')[0]];
  }));
  const aliases = Object.fromEntries(ids.map((id, index) => [id, `{{entity:vessel-${index}}}`]));
  const replacements = scen.vessels.flatMap(v => aliases[v.id] ? [[v.id, aliases[v.id]], [v.name, aliases[v.id]]] : [])
    .filter(([name]) => name).sort((a, b) => b[0].length - a[0].length);
  const anonymize = value => replacements.reduce((text, [name, alias]) => text.split(name).join(alias), String(value ?? ''));
  const source = [];
  const normalized = entries.map(({ candidate, state }) => {
    const raw = [...state.data.risks].sort((a, b) => String(a.id).localeCompare(String(b.id)));
    const priority = { DELAY: 0, LAYTIME: 1, TANK: 2, WEATHER: 3 };
    const focus = raw.filter(risk => risk.severity === 'HIGH').sort((a, b) =>
      (priority[a.kind] ?? 4) - (priority[b.kind] ?? 4)
      || (a.evidence?.slack_h ?? a.evidence?.gap_pct ?? a.evidence?.margin_ms ?? 0) - (b.evidence?.slack_h ?? b.evidence?.gap_pct ?? b.evidence?.margin_ms ?? 0))[0];
    const normalizedRisks = raw.map((risk, index) => {
      if (!KIND[risk.kind]) throw Error('요약을 지원하지 않는 리스크 종류입니다.');
      const evidence = risk.evidence ?? {};
      const required = risk === focus;
      let facts;
      if (risk.kind === 'DELAY') {
        // 원본 제목에는 도착·작업시간을 포함한 시나리오 조건이 있다. 없는 조건을 임의로 채우지 않는다.
        if (!risk.title?.trim()) throw Error('원본 지연 시나리오가 없습니다.');
        facts = [fact('scenario', `지연 시나리오: ${anonymize(risk.title)}`, true),
          fact('impact', anonymize(riskLabel(risk, id => aliases[id] ?? '해당 선박')), true)];
      } else if (risk.kind === 'LAYTIME') {
        if (!Number.isFinite(evidence.slack_h)) throw Error('체선 여유 수치가 없습니다.');
        facts = [fact('subject', aliases[risk.vessel_ids?.[0]] ?? '해당 선박', required),
          fact('slack', evidence.slack_h >= 0 ? `체선까지 남은 여유가 ${evidence.slack_h}시간`
            : `허용 정박시간 ${Math.abs(evidence.slack_h)}시간 초과`, required)];
        if (risk.cost_per_hour) facts.push(fact('cost', `허용 정박시간 초과 시 시간당 ${risk.cost_per_hour.amount} USD`));
      } else if (risk.kind === 'WEATHER' && Number.isFinite(evidence.margin_ms)) {
        if (!Number.isFinite(evidence.max_wind_ms) || !Number.isFinite(evidence.stop_ms)) throw Error('기상 기준 수치가 없습니다.');
        facts = [fact('condition', `하역 중단 풍속${evidence.margin_ms >= 0 ? `까지 남은 여유가 ${evidence.margin_ms}m/s` : `을 ${Math.abs(evidence.margin_ms)}m/s 초과한 상태`}`, required),
          fact('limits', `최대 풍속 ${evidence.max_wind_ms}m/s, 하역 중단 기준 ${evidence.stop_ms}m/s`),
          fact('subject', `${risk.berth}부두 ${aliases[risk.vessel_ids?.[0]] ?? '해당 선박'}`),
          ...(risk.start && risk.end ? [fact('window', `${risk.start} ~ ${risk.end}`)] : [])];
      } else if (risk.kind === 'TANK' && Number.isFinite(evidence.gap_pct)) {
        if (!Number.isFinite(evidence.worst_pct) || !Number.isFinite(evidence.limit_pct)) throw Error('탱크 한계 수치가 없습니다.');
        facts = [fact('condition', `${risk.tank} 탱크 재고${evidence.gap_pct >= 0 ? `는 ${evidence.side === 'SHORT' ? '하한' : '상한'} ${evidence.limit_pct}%까지 여유가 ${evidence.gap_pct}%p` : `가 ${evidence.side === 'SHORT' ? '하한' : '상한'} ${evidence.limit_pct}%를 ${Math.abs(evidence.gap_pct)}%p 벗어난 상태`}`, required),
          fact('level', `${evidence.side === 'SHORT' ? '최저' : '최고'} 재고 ${evidence.worst_pct}%`),
          ...(risk.start && risk.end ? [fact('window', `${risk.start} ~ ${risk.end}`)] : [])];
      } else {
        const label = anonymize(riskLabel(risk, id => aliases[id] ?? '해당 선박'));
        if (!label.trim() || /undefined|NaN/.test(label)) throw Error('원본 리스크 설명이 불완전합니다.');
        facts = [fact('detail', `${KIND[risk.kind]}: ${label}`, required)];
      }
      if (risk.severity === 'HIGH' && risk !== focus) {
        facts = facts.map(f => ({ ...f, required: risk.kind === 'DELAY' ? f.required : false }));
        facts.push(fact('category', risk.kind === 'WEATHER' ? '기상 조건' : KIND[risk.kind], true));
      }
      return { id: `risk:${candidate.id}/r-${index}`, kind: risk.kind, severity: risk.severity, facts };
    });
    source.push({ slot: candidate.id, notes: shownRiskNotes(state.data.notes), risks: raw.map(({ checked, ...risk }) => risk) });
    const counts = Object.fromEntries(['HIGH', 'MEDIUM', 'LOW'].map(severity => [severity, normalizedRisks.filter(r => r.severity === severity).length]));
    if (Object.entries(state.data.counts ?? {}).some(([severity, count]) => counts[severity] !== count)) throw Error('전체 리스크 건수가 맞지 않습니다.');
    return { slot: candidate.id, risk_counts: counts, risks: normalizedRisks, assessment_notes: shownRiskNotes(state.data.notes) };
  });
  return {
    request: { request_id: `local-summary-${runId}`, run_id: runId,
      as_of: new Date(scen.baseISO ?? scen.request.start).toISOString(), source_type: sourceType === 'SYNTHETIC' ? 'SYNTHETIC' : 'REAL',
      entity_refs: Object.keys(bindings), candidates: normalized },
    source: JSON.stringify(stable(source)), bindings,
  };
}

export async function riskSummaryFingerprint(source) {
  const bytes = await crypto.subtle.digest('SHA-256', new TextEncoder().encode(source));
  return [...new Uint8Array(bytes)].map(byte => byte.toString(16).padStart(2, '0')).join('');
}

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

export function readPreviewSummaries(response, request, bindings) {
  if (!response?.local_preview || response.run_id !== request.run_id) return {};
  const result = {};
  for (const expected of request.candidates) {
    const item = response.candidates?.find(candidate => candidate.slot === expected.slot);
    if (item?.status !== 'DONE' || item.source !== 'AI' || item.total !== expected.risks.length || typeof item.summary_template !== 'string') continue;
    const text = fillSummaryTemplate(item.summary_template, bindings);
    if (text) {
      const heading = cleanHeading(item.heading);
      result[expected.slot] = { text, ...(heading ? { heading } : {}) };
    }
  }
  return result;
}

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
