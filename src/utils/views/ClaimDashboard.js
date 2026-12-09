const UNITS = [{
  value: 'month',
  label: '월'
}, {
  value: 'quarter',
  label: '분기'
}, {
  value: 'year',
  label: '연'
}, {
  value: 'custom',
  label: '직접 지정'
}];
const pct = (part, whole) => whole ? `${Math.round(part / whole * 1000) / 10}%` : '—';
const PAGE = 8;
// 과다 청구액(청구 − 재계산) 가운데 협상으로 줄인 몫. 재계산이 없거나 청구가 재계산 이하면 0.
// 합의액이 재계산보다 낮으면 줄인 몫은 과다 청구액에서 멈추고, 넘친 금액(beyond)은 따로 보인다
const cutOf = r => {
  const found = r.recalculated_cents == null ? 0 : Math.max(0, r.claimed_cents - r.recalculated_cents);
  const saved = Math.max(0, r.saved_cents);
  return { found, kept: Math.min(found, saved), beyond: found > 0 ? Math.max(0, saved - found) : 0 };
};
export { cutOf };
export { UNITS };
export { pct };
export { PAGE };
