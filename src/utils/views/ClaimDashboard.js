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
export { UNITS };
export { pct };
export { PAGE };
