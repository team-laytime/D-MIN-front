/** 기준 시각(KST 'YYYY-MM-DD HH:MM')부터 days일 안에 걸리는 선석 겹침 구간 */
function clashesOf(start, days, overlaps) {
  const t = x => Date.parse(`${x.replace(' ', 'T')}:00+09:00`);
  const t0 = t(start),
    t1 = t0 + days * 864e5;
  return overlaps.filter(w => t(w.start) < t1 && t(w.end) > t0);
}
export { clashesOf };
