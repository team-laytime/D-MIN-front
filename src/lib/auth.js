// 12-02 로그인 · 계정 신청을 서버(D-MIN-server identity)로. 목업 계정(아이디 = 역할, 비밀번호 1234)은 지웠다.
//   서버 역할 → 화면 역할 id(workspace.js ROLES · NAV가 쓰는 이름)로 바꾼다.
//   가입 신청으로 고를 수 있는 역할은 SCHEDULER · VIEWER뿐이고, PAYER · CONTRACT는 관리자가 권한 변경으로 준다.
import { get, post } from './api.js'

export const ROLE_OF = { SCHEDULER: 'scheduler', VIEWER: 'user', PAYER: 'payer', CONTRACT: 'contract', ADMIN: 'admin' }

/** 서버 me → 화면 계정. 서버에 없는 역할이면 null(로그인 화면에 안내). */
export function toAccount(me) {
  const roleId = ROLE_OF[me?.role]
  if (!roleId) return null
  return { roleId, id: me.id, loginId: me.loginId, employeeNo: me.employeeNo, name: me.name, email: me.email, title: me.title, team: me.team, pierCodes: me.pierCodes ?? [], serverRole: me.role }
}

/** 지금 세션의 계정. 로그인 전이거나 세션이 끝났으면 null. */
export async function fetchMe(signal) {
  try { return toAccount(await get('/auth/me', { signal })) } catch (e) { if (e.status === 401) return null; throw e }
}

export async function signIn(loginId, password) {
  const me = await post('/auth/login', { loginId: loginId.trim(), password })
  return toAccount(me)
}

export async function signOut() {
  try { await post('/auth/logout') } catch { /* 세션이 이미 끝났어도 화면은 로그아웃한다 */ }
}

/** 계정 신청(AUTH-04). role: 'scheduler' | 'user'. 승인하면 사번이 로그인 아이디가 된다. */
export function submitSignup({ name, employeeNo, email, role, team, password }) {
  return post('/auth/signup-requests', { name, employeeNo, email, requestedRole: role === 'scheduler' ? 'SCHEDULER' : 'VIEWER', team, password })
}

export const SIGNUP_LABELS = { name: '이름', employeeNo: '사번', email: '회사 메일', requestedRole: '요청 역할', team: '소속 팀', password: '비밀번호' }
