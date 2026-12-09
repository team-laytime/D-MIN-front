// AI 글이 화면에 들어올 때의 표시(한 글자씩 · 방금 도착). 화면 효과일 뿐, 글은 서버에서 한 번에 온다.

/** 한 글자씩 채울 때 지금까지 보일 글자 수 */
export function typedLength(total, elapsed, duration) {
  if (total <= 0) return 0;
  if (elapsed >= duration) return total;
  return Math.min(total, Math.floor(total * Math.max(0, elapsed) / duration));
}

/** 「만드는 중」을 이 화면에서 본 뒤 끝날 때마다 n이 는다(처음 열 때 이미 있던 글은 n = 0) */
export function nextArrival(state, pending) {
  if (pending) return state.pending ? state : { pending: true, n: state.n };
  if (state.pending) return { pending: false, n: state.n + 1 };
  return state;
}

/** 글 길이에 맞춘 채우는 시간: 한 글자 30ms(눈에 보이게), 짧아도 0.8초 · 길어도 4초 */
export const typeDuration = len => Math.min(4000, Math.max(800, len * 30));
