import { CONTRACT_SERVER, pageCount } from "../../hooks/useContract.js";
import { KIND, REASON } from "../contract.js";
const PAGE_RATIO = 1.414;
// 목업만 시연용으로 날짜를 옮겼다. 서버는 원본 날짜 그대로다
const DATE_HINT = CONTRACT_SERVER ? null : '시연용으로 날짜를 옮겨, 화면 값과 원본(2028년)의 날짜가 다릅니다.';
const CONFIRM = {
  scan: '변경 조항 없음 확인',
  unread: '원본 확인함'
};
const span = ([a, b]) => a === b ? `${a}쪽` : `${a}~${b}쪽`;
const riderRange = c => {
  if (c.range) return span(c.range);
  const n = pageCount(c.doc_id);
  return n > c.page ? `${c.page}~${n}쪽` : `${c.page}쪽부터`;
};
const checkHint = c => c?.section === 'rider' && c.page ? `${c.boxM ? `Box M(${span(c.boxM)})과 ` : ''}특약 ${riderRange(c)}에 이 조항을 바꾸는 문장이 없는지 확인합니다.` : null;
const checkText = c => `${c.doc_id}${c.scan ? ' 스캔' : ''}${c.boxM ? ` · Box M ${span(c.boxM)}` : ''}${c.section === 'rider' && c.page ? ` · 특약 ${riderRange(c)}` : ''}`;
const checkTitle = c => `확인할 곳: ${KIND[c.kind]} ${checkText(c)}`;
const UNIT = {
  usd: 'USD /일',
  h: '시간',
  t: 't'
};
const rowKeyOf = k => k === 'weather_rule' || k === 'bad_weather_half' ? 'weather' : k;
const MARKS = [['field', '이 항목'], ['review', '검토 필수'], ['all', '전체'], ['off', '끄기']];
const ZOOM = [1, 4];
function rowStatus(r, rv) {
  if (!r) return '표에 없는 항목';
  if (rv) return rv.from ? `${rv.from} 값 적용` : 'value' in rv ? '직접 수정' : r.reason === 'scan' ? '변경 조항 없음 확인' : '원문과 일치 확인';
  return r.status === 'review' ? `검토 필수 · ${REASON[r.reason]}` : r.status === 'rule' ? r.memory ? '자동 추출 · 양식 기억에서 옴' : '자동 추출' : r.status === 'default' ? '양식 기본값' : '값 없음';
}

// 칠한 곳을 눌렀을 때의 설명(쪽 이미지에서는 그 위치 아래, 본문에서는 위쪽 줄)
export { PAGE_RATIO };
export { DATE_HINT };
export { CONFIRM };
export { span };
export { riderRange };
export { checkHint };
export { checkText };
export { checkTitle };
export { UNIT };
export { rowKeyOf };
export { MARKS };
export { ZOOM };
export { rowStatus };
