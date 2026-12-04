// 12-02 문자열 지문 하나만 남았다(확정 기록의 후보 정체성). 엔진 · 전처리 · 리스크 결과를 브라우저 저장소(IndexedDB)에 두던 캐시는
// 서버 통합 4단계에서 지웠다 — 같은 조건의 결과는 서버가 다시 쓴다(D-MIN-server ADR 0010).
export function hashText(s) {
  let h1 = 2166136261,
    h2 = 5381;
  for (let i = 0; i < s.length; i++) {
    const c = s.charCodeAt(i);
    h1 = Math.imul(h1 ^ c, 16777619);
    h2 = Math.imul(h2, 33) + c | 0;
  }
  return `${(h1 >>> 0).toString(36)}${(h2 >>> 0).toString(36)}${s.length.toString(36)}`;
}
