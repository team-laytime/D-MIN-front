// 12-07 상단 「계산 대기열」에 보일 글자(서버 GET /runs/queue 한 행 → 화면 칸). 화면 없이 테스트한다.
import { fmtDur } from "./time.js";

/** 행 상태 글자. 취소를 요청한 행은 서버 상태와 관계없이 「취소 요청됨」 */
export function queueStatusText(item) {
  if (item?.cancelRequested) return '취소 요청됨';
  if (item?.status === 'RUNNING') return '계산 중';
  if (item?.status === 'QUEUED') return '대기';
  return item?.status ?? '';
}

/** 상태 글자색(theme 변수 이름). 계산 중은 기본 글자, 대기는 호박, 취소 요청됨은 흐리게 */
export function queueStatusTone(item) {
  if (item?.cancelRequested) return 'faint';
  if (item?.status === 'QUEUED') return 'amber';
  return 'fg';
}

/** 경과 기준 시각: 계산 중이면 시작(startedAt), 대기면 접수(createdAt). 시작 시각이 없으면 접수 시각 */
export function queueSince(item) {
  if (item?.status === 'RUNNING' && item.startedAt) return item.startedAt;
  return item?.createdAt ?? null;
}

/** 경과 시간 글자(1분 미만은 초, 그 위는 분 단위). 시각을 모르면 '-' */
export function queueElapsedText(item, nowMs = Date.now()) {
  const since = Date.parse(queueSince(item));
  if (!Number.isFinite(since)) return '-';
  const sec = Math.max(0, Math.floor((nowMs - since) / 1000));
  if (sec < 60) return `${sec}초`;
  return fmtDur(Math.floor(sec / 60));
}

/** 조건 칸: 계획 입력 버전, 새로 계산이면 덧붙임 */
export function queueConditionText(item) {
  const v = item?.planInputVersion != null ? `v${item.planInputVersion}` : '-';
  return item?.fresh ? `${v}, 새로 계산` : v;
}

/** 상단 버튼 글자. 0건(또는 모름)이면 개수를 붙이지 않는다 */
export function queueButtonText(count) {
  return count > 0 ? `계산 대기열 ${count}` : '계산 대기열';
}

/** 「취소」를 누를 수 있는가(이미 취소를 요청한 행은 못 누름) */
export const queueCanCancel = item => Boolean(item) && !item.cancelRequested;

/** 12-07 대기열을 바로 다시 읽게 하는 화면 이벤트(시연 초기화 뒤 등). RunQueue가 듣는다 */
export const RUN_QUEUE_REFRESH = 'dmin:run-queue-refresh';
export const requestRunQueueRefresh = () => globalThis.window?.dispatchEvent(new Event(RUN_QUEUE_REFRESH));
