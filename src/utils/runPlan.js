// 12-04 계산은 「후보 비교」에 들어갈 때만, 늘 하나만. 날짜를 열 때는 서버의 최근 실행(GET /runs/latest)을 보기만 하고 새로 접수하지 않는다.
//   서버 실행기는 계산을 하나씩 돌린다. 날짜만 바꿔도 접수하던 때는 같은 입력의 실행이 쌓여(12-04 실행 45 · 46) 보고 싶은 계산이 뒤로 밀렸다.

const WITH_RESULTS = ['SUCCEEDED', 'PARTIAL'];
const FINISHED = ['SUCCEEDED', 'PARTIAL', 'FAILED', 'CANCELLED'];

/**
 * 최근 실행 → 할 일.
 * 'show' 끝난 결과를 보인다 · 'follow' 기다리거나 도는 실행을 따라간다 · 'idle' 아무것도 하지 않는다(계산 전).
 * 실패 · 취소 · 없음은 'idle'이다. 접수는 후보 비교에 들어갈 때(ensureRun)와 「다시 계산」에서만 한다.
 */
export function openPlan(run) {
  if (!run) return 'idle';
  if (WITH_RESULTS.includes(run.status)) return 'show';
  if (!FINISHED.includes(run.status)) return 'follow';
  return 'idle';
}

/** 실행기가 아직 꺼내지 않은 실행인가(앞선 계산이 끝나야 시작) */
export const isQueued = run => run?.status === 'QUEUED';
