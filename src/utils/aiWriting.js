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

// 기다림은 모든 AI 기능이 같은 순서: 쓰는 중(예상 시간) → 오래 걸림(다시 확인) → 실패(이유 · 다시 시도).
// 예상 시간은 12-09 측정(gpt-6.2-sol low 협상 준비 평균 12초 · 최대 16초, 메일 초안 3~5초, 청구서 판독 6~9초)에 여유를 둔 값
export const AI_WAIT = {
  briefing: '보통 30초 안에 끝납니다',
  negotiation: '보통 30초 안에 끝납니다',
  mailDraft: '보통 10초 안에 끝납니다. 끝나면 아래 본문이 바뀝니다',
  memo: '보통 10초 안에 끝납니다',
  read: '보통 1분 안에 끝납니다',
};
export const AI_SLOW = '예상보다 오래 걸립니다. 뒤에서 계속 만들고 있으니 잠시 뒤 「다시 확인」을 눌러 주세요';
const FRESH_MS = 60_000;
/** 「방금」 꼬리표: 도착 뒤 1분만 */
export const isFresh = (arrivedAt, now) => arrivedAt != null && now - arrivedAt <= FRESH_MS;
export const FRESH_FOR_MS = FRESH_MS;
