import { KIND, sortRisks } from './risk.js';

const unique = values => [...new Set(values.filter(Boolean))];
const finite = value => typeof value === 'number' && Number.isFinite(value);
const shortList = values => {
  const list = unique(values);
  return list.slice(0, 2).join('·') + (list.length > 2 ? ` 외 ${list.length - 2}곳` : '');
};

// 원본의 수치와 조건만 사용한다. AI 응답을 대신 생성하거나 위험도를 다시 판정하지 않는다.
function highlight(risk, name) {
  const e = risk.evidence ?? {};
  const [ship, fixed] = (risk.vessel_ids ?? []).map(name);
  switch (risk.kind) {
    case 'DELAY':
      // 지연·작업시간 등 상세 가정은 원본 상세창에 둔다. 실제 발생한 지연으로 표현하지 않는다.
      if (e.condition === 'FIX' && ship && fixed && finite(e.amount)) {
        return `지연 시나리오에서는 ${ship}의 지연으로 ${fixed}의 고정 접안이 ${e.amount}시간 밀릴 수 있습니다.`;
      }
      return `지연 시나리오에서 ${ship ? `${ship} 관련 ` : ''}조건 위반 가능성을 확인하세요.`;
    case 'LAYTIME':
      if (ship && finite(e.slack_h) && e.slack_h >= 0) return `${ship}의 체선까지 남은 여유는 ${e.slack_h}시간입니다.`;
      if (ship && finite(e.slack_h)) return `${ship}의 허용 정박시간 초과분은 ${Math.abs(e.slack_h)}시간입니다.`;
      return `${ship ?? '선박'}의 체선 여유를 먼저 확인하세요.`;
    case 'WORK_GAP':
      return `${risk.berth ? `${risk.berth}부두에 ` : ''}연속 접안 구간이 있어 선박 간 작업 전환을 확인해야 합니다.`;
    case 'WEATHER':
      if (finite(e.margin_ms)) return e.margin_ms < 0
        ? `${ship ?? '선박'}의 접안 중 최대 풍속이 하역 중단 기준을 ${Math.abs(e.margin_ms)}m/s 넘습니다.`
        : `${ship ?? '선박'}의 접안 중 최대 풍속은 하역 중단 기준까지 ${e.margin_ms}m/s의 여유가 있습니다.`;
      return `${ship ?? '선박'}의 접안 시간대 기상 조건을 확인하세요.`;
    case 'TANK':
      return `${risk.tank ?? '탱크'}의 ${e.side === 'SHORT' ? '하한' : '상한'} 재고를 먼저 확인하세요.`;
    case 'RATE_BASIS':
      return `${ship ?? '선박'}에 적용된 하역 속도의 근거를 확인하세요.`;
    case 'BERTH_FIT':
      return `${ship ?? '선박'}의 제원과 ${risk.berth ? `${risk.berth}부두의 ` : '부두의 '}접안 한도를 확인하세요.`;
    default:
      return `${risk.label || risk.title || '추가 리스크'} 항목을 확인하세요.`;
  }
}

function groupedText(risks, name) {
  const groups = new Map();
  for (const risk of risks) {
    if (!groups.has(risk.kind)) groups.set(risk.kind, []);
    groups.get(risk.kind).push(risk);
  }
  return [...groups].map(([kind, items]) => {
    if (kind === 'WORK_GAP') {
      const berths = shortList(items.map(r => r.berth));
      return `${berths ? `${berths}부두의 ` : ''}연속 접안 ${items.length}건`;
    }
    if (kind === 'LAYTIME') {
      const ships = unique(items.flatMap(r => r.vessel_ids ?? []).map(name));
      const targets = ships.slice(0, 2).join('·');
      return `${targets ? `${targets}${ships.length > 2 ? ` 외 ${ships.length - 2}척` : ''}의 ` : ''}체선 여유 ${items.length}건`;
    }
    return `${KIND[kind] ?? '기타 리스크'} ${items.length}건`;
  }).join(', ');
}

/** 현재 후보의 전체 리스크로 만든 규칙 기반 요약. 후보명이나 예시 문구를 고정하지 않는다. */
export function summarizeRisks(data, name = id => id) {
  const risks = sortRisks(data?.risks ?? []);
  const counts = Object.fromEntries(['HIGH', 'MEDIUM', 'LOW'].map(s => [s, risks.filter(r => r.severity === s).length]));
  const high = risks.filter(r => r.severity === 'HIGH');
  const medium = risks.filter(r => r.severity === 'MEDIUM');
  const low = risks.filter(r => r.severity === 'LOW');
  const unclassified = risks.filter(r => !['HIGH', 'MEDIUM', 'LOW'].includes(r.severity));
  const primary = (high.length ? high : medium).slice(0, high.length ? 2 : 1);
  const sentences = primary.map(r => highlight(r, name));
  const extraHigh = high.slice(primary.length);
  if (extraHigh.length) sentences.push(`추가 높음 등급은 ${groupedText(extraHigh, name)}입니다.`);
  const remaining = medium.filter(r => !primary.includes(r));
  if (remaining.length) sentences.push(`함께 확인할 항목은 ${groupedText(remaining, name)}입니다.`);
  if (!high.length && !medium.length) sentences.unshift('높음·중간 등급으로 분류된 리스크는 없습니다.');
  if (low.length) sentences.push(`낮음 등급은 ${groupedText(low, name)}입니다.`);
  if (unclassified.length) sentences.push(`등급을 확인할 추가 리스크 ${unclassified.length}건이 있습니다.`);
  const notes = (data?.notes ?? []).map(note => note.includes('RATE_BASIS를 보지 않았습니다')
    ? '하역 속도 근거는 이번 평가에 포함되지 않았습니다.' : note);
  return { text: sentences.join(' '), counts, total: risks.length, notes };
}
