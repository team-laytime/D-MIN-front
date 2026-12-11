// 시연 기준점: 저장(관리자) · 처음으로 되돌리기(모든 역할). 서버 기능이 꺼졌으면(404) 상태는 null
import { get, post } from "./client.js";
const orNull = e => {
  if (e.status === 404) return null;
  throw e;
};
export const getCheckpoint = () => get('/demo/checkpoint').then(r => r ?? null, orNull);
export const saveCheckpoint = () => post('/demo/checkpoint', { confirm: 'SAVE' });
export const restoreCheckpoint = () => post('/demo/checkpoint/restore', { confirm: 'RESET' });
const sum = m => Object.values(m ?? {}).reduce((n, x) => n + (Number(x) || 0), 0);
export const checkpointCount = res => ({ deleted: sum(res?.deleted), restored: sum(res?.restored) });
/** 계정 메뉴 표시 규칙. status: getCheckpoint() 결과 */
export const checkpointMenu = (roleId, status) => ({
  showRestore: true,
  restoreDisabledReason: !status ? '저장된 기준점이 없습니다' : status.usable ? null : status.reason ?? '쓸 수 없는 기준점입니다',
  showSave: roleId === 'admin'
});
