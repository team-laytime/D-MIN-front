// 에이전트 서버 미들웨어가 같이 쓰는 JSON 응답과 본문 읽기.
const BODY_LIMIT = 32 * 1024 * 1024

export function json(res, status, body) {
  res.statusCode = status
  res.setHeader('Content-Type', 'application/json; charset=utf-8')
  res.setHeader('Cache-Control', 'no-store')
  res.end(JSON.stringify(body))
}

export async function readBody(req) {
  const chunks = []
  let size = 0
  for await (const b of req.iterator({ destroyOnReturn: false })) {
    size += b.length
    if (size > BODY_LIMIT) { req.resume(); throw Error('요청 본문이 32MB를 넘습니다.') }
    chunks.push(b)
  }
  return JSON.parse(Buffer.concat(chunks, size).toString('utf8'))
}

/** 같은 사이트 JSON 요청만 받는다. 문제가 있으면 응답을 보내고 true. */
export function rejectRequest(req, res, needsBody) {
  if (req.headers['sec-fetch-site'] === 'cross-site') { json(res, 403, { error: '같은 사이트에서 호출해야 합니다.' }); return true }
  if (needsBody && !req.headers['content-type']?.startsWith('application/json')) { json(res, 415, { error: 'JSON 요청이 필요합니다.' }); return true }
  return false
}
