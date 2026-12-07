const escapePattern = value => value.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');

/** 본문은 그대로 두고 원본 선박명·탱크명과 단위가 붙은 주요 수치만 강조한다. */
export function riskSummaryEmphasis(text, data, name) {
  const labels = [...new Set((data.risks ?? []).flatMap(risk => [
    ...(risk.vessel_ids ?? []).map(id => name(id)),
    ...(risk.tank ? [`${risk.tank} 탱크`] : []),
  ]).filter(value => typeof value === 'string' && value.length > 1))].sort((a, b) => b.length - a.length);
  const metric = String.raw`(?:\$\d[\d,]*(?:\.\d+)?|[-−]?\d+(?:[.,]\d+)*(?:\s*[~–-]\s*\d+(?:[.,]\d+)*)?\s*(?:시간|분|초|m/s|%p|%|배|USD|달러|톤|t)(?![A-Za-z]))`;
  const entities = labels.map(label => /^[A-Za-z0-9]/.test(label)
    ? `(?<![A-Za-z0-9])${escapePattern(label)}(?![A-Za-z0-9])` : escapePattern(label));
  const pattern = new RegExp([metric, ...entities].join('|'), 'gu');
  const parts = [];
  let end = 0;
  for (const match of text.matchAll(pattern)) {
    if (match.index > end) parts.push({ text: text.slice(end, match.index), strong: false });
    parts.push({ text: match[0], strong: true });
    end = match.index + match[0].length;
  }
  if (end < text.length) parts.push({ text: text.slice(end), strong: false });
  return parts;
}
