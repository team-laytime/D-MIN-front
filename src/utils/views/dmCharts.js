const H = 240;
const PAD = {
  l: 64,
  r: 92,
  t: 12,
  b: 26
};
const usdShort = cents => {
  const v = (cents ?? 0) / 100;
  return v >= 1e6 ? `USD ${(v / 1e6).toFixed(v >= 1e7 ? 0 : 1)}M` : v >= 1e3 ? `USD ${Math.round(v / 1e3)}K` : `USD ${Math.round(v)}`;
};
// 깔끔한 눈금: 최댓값 위로 1 · 2 · 2.5 · 5 × 10^n
function ticks(max) {
  if (!max) return [0, 1];
  const raw = max / 4;
  const p = 10 ** Math.floor(Math.log10(raw));
  const step = [1, 2, 2.5, 5, 10].map(m => m * p).find(s => s >= raw);
  return Array.from({
    length: Math.ceil(max / step) + 1
  }, (_, i) => i * step);
}

// 그리는 폭 = 실제 칸 폭(글자가 늘어나지 않게 viewBox를 늘리지 않는다)
export { H };
export { PAD };
export { usdShort };
export { ticks };
