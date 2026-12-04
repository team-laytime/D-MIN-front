const engineText = sim => sim.status === 'OPTIMAL' || sim.proven ? '최적 증명' : '제한 시간 안의 최선';
const pctText = (a, b) => {
  if (!b) return '-';
  const p = Math.round((a - b) / b * 1000) / 10;
  return `${p > 0 ? '+' : p < 0 ? '−' : ''}${Math.abs(p)}%`;
};
const shortBerth = (b, id) => !b ? id : /^\d+$/.test(b.code) ? `${b.code}부두` : b.code;
const TOP = 4;
const EMPTY_DECISION = {
  reason: '',
  recheck: '',
  alternativeSlot: '',
  reference: null
};
const CANDIDATE_LABELS = [['후보 A', '기본'], ['후보 B', '상황형'], ['후보 C', '도착 · 작업 지연 대비']];
export { engineText };
export { pctText };
export { shortBerth };
export { TOP };
export { EMPTY_DECISION };
export { CANDIDATE_LABELS };
