const PX_PER_H = 16;
const WAIT_PX = 16;
const LABEL_W = 132;
const demCentsOf = p => typeof p.dem === 'number' ? p.dem : p.dem?.cents ?? 0;
const demMinOf = p => typeof p.dem === 'number' ? p.demMin ?? 0 : p.dem?.excessMin ?? 0;
const hm = min => {
  const m = Math.round(min),
    h = Math.floor(m / 60),
    r = m % 60;
  return [h && `${h}h`, r && `${r}m`].filter(Boolean).join(' ') || '0m';
};
export { PX_PER_H };
export { WAIT_PX };
export { LABEL_W };
export { demCentsOf };
export { demMinOf };
export { hm };
