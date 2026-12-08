import { scheduleBase } from "../api/planning.js";

// 스케줄러가 아닌 역할(이용자 · 지불 · 계약 담당)이 이 브라우저에서만 고른 기준 시각(ISO). 서버에는 남기지 않는다.
const key = roleId => `dmin.timeBase.${roleId}`;
export const pickedBase = roleId => globalThis.localStorage?.getItem(key(roleId)) ?? null;
/** iso가 비면 고른 값을 지워 스케줄러 기준 시각으로 돌아간다 */
export function pickBase(roleId, iso) {
  if (iso) globalThis.localStorage?.setItem(key(roleId), iso);
  else globalThis.localStorage?.removeItem(key(roleId));
}
/** 화면 기준 시각: 고른 시각, 없으면 확정 일정의 스케줄러 기준 시각 */
export const viewBase = (roleId, sc) => pickedBase(roleId) ?? scheduleBase(sc);
