// 12-02 서버(D-MIN-server) 호출은 모두 여기를 거친다. 화면 · 상태 코드는 fetch를 직접 쓰지 않는다.
//   - 같은 주소(/api, 개발은 vite 프록시)라 세션 쿠키(SESSION)가 그대로 간다.
//   - 바꾸는 요청(POST · PUT · PATCH · DELETE)은 XSRF-TOKEN 쿠키 값을 X-XSRF-TOKEN 헤더로 보낸다(없으면 GET /api/auth/me로 먼저 받는다).
//   - 오류는 RFC 9457 ProblemDetail({status, code: ERR_*, detail, errors[{field, message}]})을 ApiError로 바꾼다.
//   - 401(로그인 안 함 · 세션 만료)은 onUnauthorized로 알려 로그인 화면으로 보낸다(로그인 · 내 정보 요청 자체는 빼고).
//   - 목록은 {items, nextCursor}(최신순, limit 기본 20 · 최대 100). listAll이 끝까지 읽는다.
// 서버 규칙: D-MIN-server README 「API 규칙」 · 「인증 · 권한」 · 「숫자·시간 규칙」.

export const BASE = '/api';
/**
 * 청구 · 계약 화면이 서버를 부르는가(빌드 때 VITE_CLAIM_CONTRACT_API=server). 기본은 목업:
 * 래퍼 배포 위치가 정해지기 전에 머지돼도 배포 화면(목업으로 도는 청구 · 계약)이 그대로다.
 */
export const CLAIM_CONTRACT_SERVER = import.meta.env?.VITE_CLAIM_CONTRACT_API === 'server';
export class ApiError extends Error {
  constructor(status, problem, fallback) {
    super(problem?.detail || problem?.title || fallback || `서버 오류 (${status})`);
    this.name = 'ApiError';
    this.status = status;
    this.code = problem?.code ?? null;
    this.errors = Array.isArray(problem?.errors) ? problem.errors : [];
    this.problem = problem ?? null;
  }
}
let onUnauthorized = null;
/** 세션이 끝났을 때(401) 부를 함수. 앱 상태가 한 번 등록한다. */
export const setUnauthorizedHandler = fn => {
  onUnauthorized = fn;
};
export const readCookie = name => {
  const hit = document.cookie.split('; ').find(c => c.startsWith(`${name}=`));
  return hit ? decodeURIComponent(hit.slice(name.length + 1)) : null;
};
async function xsrfToken() {
  let token = readCookie('XSRF-TOKEN');
  if (!token) {
    // 서버는 아무 요청에서나 XSRF-TOKEN 쿠키를 준다(로그인 전 401도). 처음 바꾸는 요청 전에 한 번 받는다.
    await fetch(`${BASE}/auth/me`, {
      credentials: 'same-origin',
      headers: {
        Accept: 'application/json'
      }
    }).catch(() => null);
    token = readCookie('XSRF-TOKEN');
  }
  return token;
}
const SILENT_401 = ['/auth/login', '/auth/me'];

/**
 * 서버 호출. path는 /api 뒤 경로('/runs/1').
 * opts: method · body(객체는 JSON, FormData는 그대로) · query(객체) · idempotencyKey(true면 새로 만듦) · signal · raw(Response 그대로)
 */
export async function api(path, {
  method = 'GET',
  body,
  query,
  idempotencyKey,
  signal,
  raw = false
} = {}) {
  const headers = {
    Accept: 'application/json'
  };
  let payload;
  if (body instanceof FormData) payload = body;else if (body !== undefined) {
    payload = JSON.stringify(body);
    headers['Content-Type'] = 'application/json';
  }
  if (method !== 'GET' && method !== 'HEAD') {
    const token = await xsrfToken();
    if (token) headers['X-XSRF-TOKEN'] = token;
  }
  if (idempotencyKey) headers['Idempotency-Key'] = idempotencyKey === true ? crypto.randomUUID() : idempotencyKey;
  const qs = query ? new URLSearchParams(Object.entries(query).filter(([, v]) => v !== undefined && v !== null && v !== '')).toString() : '';
  let res;
  try {
    res = await fetch(`${BASE}${path}${qs ? `?${qs}` : ''}`, {
      method,
      headers,
      body: payload,
      signal,
      credentials: 'same-origin'
    });
  } catch (e) {
    if (e.name === 'AbortError') throw e;
    throw new ApiError(0, null, '서버에 연결하지 못했습니다. 네트워크와 서버 상태를 확인해 주세요.');
  }
  if (res.status === 401 && !SILENT_401.some(p => path.startsWith(p))) onUnauthorized?.();
  if (raw && res.ok) return res;
  if (res.status === 204) return null;
  const text = await res.text();
  let data = null;
  if (text) {
    try {
      data = JSON.parse(text);
    } catch {
      data = text;
    }
  }
  if (!res.ok) throw new ApiError(res.status, typeof data === 'object' ? data : null, typeof data === 'string' ? data.slice(0, 200) : null);
  return data;
}
export const get = (path, opts) => api(path, {
  ...opts,
  method: 'GET'
});
export const post = (path, body, opts) => api(path, {
  ...opts,
  method: 'POST',
  body
});
export const put = (path, body, opts) => api(path, {
  ...opts,
  method: 'PUT',
  body
});
export const patch = (path, body, opts) => api(path, {
  ...opts,
  method: 'PATCH',
  body
});
export const del = (path, opts) => api(path, {
  ...opts,
  method: 'DELETE'
});

/** 커서 목록을 끝까지 읽는다. max를 넘으면 멈춘다(화면 보호). */
export async function listAll(path, {
  query,
  limit = 100,
  max = 2000,
  signal
} = {}) {
  const items = [];
  let cursor;
  do {
    const page = await get(path, {
      query: {
        ...query,
        limit,
        cursor
      },
      signal
    });
    items.push(...(page?.items ?? []));
    cursor = page?.nextCursor;
  } while (cursor && items.length < max);
  return items;
}

/** 화면에 보일 오류 한 줄. 입력 칸 오류(errors[])는 labels로 칸 이름을 바꿔 붙인다. */
export function errorText(e, labels = {}) {
  if (!(e instanceof ApiError)) return e?.message ?? String(e);
  if (e.errors.length) {
    // 문구는 서버가 한국어로 준다(D-MIN-server ADR 0037)
    return e.errors.map(x => `${labels[x.field] ?? x.field}: ${x.message}`).join(' · ');
  }
  return e.message;
}
