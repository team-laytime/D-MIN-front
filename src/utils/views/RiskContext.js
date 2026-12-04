import { dayStart } from "../time.js";
const W = 420;
/** 시간축 도우미: [t0, t1] → [l, W − r] */
function axis(t0, t1, l = 8, r = 8) {
  const x = t => l + (Math.min(Math.max(t, t0), t1) - t0) / Math.max(1, t1 - t0) * (W - l - r);
  const ticks = [];
  const span = t1 - t0;
  const step = span > 60 * 60 ? 1440 : span > 30 * 60 ? 720 : 360; // 길면 날짜만, 중간이면 12시간, 짧으면 6시간 눈금
  for (let t = dayStart(t0); t <= t1; t += step) if (t >= t0) ticks.push(t);
  return {
    x,
    ticks
  };
}
export { W };
export { axis };
