import { ourSofLabel } from "./sofDiff.js";
// 체선료 청구 검토(지불 담당) 순수 함수: 표시 · 고치기 적용(가짜 rerun) · 볼 것 순서.
// 진짜 계산은 D-MIN-claim(src/claim/review.py · pipeline.py)이 한다. 목업 데이터는 그 실제 출력이고(tools/demurrage-mock/from_claim.py),
// 고치기 적용만 여기서 흉내 낸다(대조 · 의견서는 다시 하지 않음). 시나리오는 실제 scenario()를 조합마다 미리 계산해 둔 값을 찾아 쓴다.
// 값 규칙: 시각은 KST "+09:00" ISO, 금액은 USD 센트 정수, 시간은 시간 단위 소수.

export const STATUS = {
  CLEAN: {
    label: '일치',
    tone: 'ok'
  },
  DISPUTED: {
    label: '쟁점 있음',
    tone: 'live'
  },
  NEEDS_REVIEW: {
    label: '확인 필요',
    tone: 'warn'
  },
  ERROR: {
    label: '대조 불가',
    tone: 'bad'
  }
};
export const RATIOS = [0, 0.5, 1];
export const RATE_FACTORS = [1, 0.5, 0];
export const PERCENTS = [0, 50, 100];

// 거절 코드 → 화면 문구
export const EDIT_ERROR = {
  'unknown op': '알 수 없는 수정 종류',
  'unknown id': '없는 행',
  'unknown field': '수정할 수 없는 항목',
  'bad time': '시각 형식이 틀렸거나 끝이 시작보다 앞섬',
  'bad ratio': '산입 비율은 0 · 0.5 · 1만 됩니다',
  'bad percent': '공제 비율은 0 · 50 · 100만 됩니다',
  'bad value': '값이 올바르지 않음',
  'duplicate id': '이미 있는 행 번호',
  stale: '그사이 다른 사람이 같은 항목을 수정했습니다. 현재 값을 확인하고 다시 수정해 주세요',
  'not a deduction form': '공제형 청구서가 아님',
  'derived lines — edit deductions': '산출 내역은 직접 수정할 수 없습니다. 총 기간이나 공제 행을 수정해 주세요'
};

// D-MIN-claim이 내는 사유 문자열 → 화면 문구(pipeline blockers · warnings · extract_review · 줄 review). 없는 문자열은 그대로 보인다.
export const REASON = {
  'SOF not found': 'SOF가 없어 대조할 수 없음',
  'CP not found': '용선계약 조건이 없어 대조할 수 없음',
  // 서버가 계약 검토가 끝난 조건만 엔진에 넘겨(서버 ADR 0036 §4.5) 막힌 것. 엔진 「CP not found」를 화면에서 바꿔 단다(serverClaim.toRun)
  'CP under review': '계약 검토가 끝나지 않아 대조할 수 없음',
  // 계약서 양식(cp_form)이 비었거나 계산하는 양식(ASBATANKVOY 2025)이 아님(D-MIN-claim pre_blockers, 서버 ADR 0045)
  'CP form missing': '계약서 양식(cp_form)이 비어 계산하지 못함 — 계약서 검토에서 양식을 입력',
  'CP form not supported': '이 계약서 양식은 아직 자동 계산하지 않음 — 사람 확인 필요',
  'file not found': '청구서 파일이 없음',
  'no claim lines': '청구 내역을 판독하지 못함',
  'port timezone unknown': '항구 시간대를 모름',
  'claim period does not overlap SOF': '청구 기간이 SOF 기간과 겹치지 않음',
  'claim period extends outside SOF': '청구 기간이 SOF 기간을 벗어남',
  'vessel not confirmed by document': '문서에서 선박명을 확인하지 못함',
  'SOF pairing not confirmed by period': '기간으로 SOF 연결을 확인하지 못함',
  ocr: '스캔본 OCR 판독 · 원본 확인',
  llm: 'AI 판독 값',
  time: '시각 판독 확인',
  ratio: '산입 비율 판독 확인',
  counted: '산입 시간 판독 확인',
  'hours vs times': '시각 차와 적힌 시간이 다름',
  'amount vs rate×hours': '금액이 요율 × 시간과 다름',
  'amount vs parts': '금액이 항목 합과 다름',
  'hours unverified': '시간을 검산하지 못함',
  'lines out of order': '행 순서가 시간순이 아님',
  'ratio not 0/0.5/1': '산입 비율이 0 · 0.5 · 1이 아님',
  'missing value': '값이 비어 있음',
  'gross hours vs times': '총 기간 시간이 시각 차와 다름',
  'net vs gross-deductions': '순 사용 시간이 총 기간 − 공제와 다름',
  'period lines and deduction table': '기간 행과 공제표가 함께 있음',
  // 로컬 LLM이 채운 값(D-MIN-claim extract_llm). 근거 없는 비율 · 산입 시간은 사람이 그 줄을 확인하기 전엔 대조를 막는다
  'ratio from llm, no evidence': '산입 비율 — 모델 추정(근거 없음), 확인 필요',
  'counted hours from llm, no evidence': '산입 시간 — 모델 추정(근거 없음), 확인 필요',
  'from llm': 'AI 판독 — 원문 확인 필요',
  'no counted hours': '산입 시간이 비어 있었음',
  'columns not readable': '열 구분을 판독하지 못함',
  'gap before line': '앞 행과의 사이에 빈 시간',
  'port not confirmed by document': '문서에서 항구를 확인하지 못함',
  'used_h vs lines': '사용 시간이 행 합계와 다름',
  hours_vs_times: '시각 차와 적힌 시간이 다름',
  // 양식 기억(D-MIN-claim form_memory): 같은 양식에서 사람이 고친 기록으로 읽은 값. 막지 않고 강조만(확인 문서 두 건이 쌓이면 엔진이 뗀다)
  'from form memory': '양식 기억으로 판독 — 확인 필요',
  'from form memory: skip_section': '양식 기억으로 한 구역을 청구 내역이 아닌 것으로 건너뜀',
  'from form memory: date_order': '양식 기억으로 일/월 순서를 정함',
  'form memory skip not applied': '건너뛸 구역 기억이 너무 많은 행을 지울 것 같아 적용하지 않음'
};
// 합계 칸 이름(사유 'from form memory: <칸>' · 'totals from llm: <칸>'에 쓴다)
const TOTAL_NAME = {
  laytime_start: '기산 시각',
  laytime_end: '끝 시각',
  used_h: '사용 시간',
  allowance_h: '허용 시간',
  over_h: '체선 시간',
  billed_h: '청구 시간',
  rate_per_day_cents: '체선료율',
  amount_cents: '청구액'
};
export const isFormMemory = r => r === 'from form memory' || r.startsWith('from form memory: ');
/** 양식 기억 항목 종류(form.memory_used의 [kind, key]) */
export const FORM_KIND = {
  total_label: '합계 라벨',
  skip_section: '건너뛸 구역',
  column: '열 순서',
  ratio_word: '비율 표기',
  date_order: '날짜 순서'
};
/** 근거 없이 채운 모델 값의 사유 끝(서버 extract_llm.UNVERIFIED). 그 줄을 id로 확인하거나 비율 · 산입 시간을 넣어야 풀린다 */
export const UNVERIFIED = 'from llm, no evidence';
export const isGuess = r => r.endsWith(UNVERIFIED);
const NOT_CONFIRMED = 'not confirmed: ';
// 앞부분이 정해진 사유(뒤는 칸 이름 등)
const REASON_PREFIX = [['missing ', '항목 없음: '], ['conflicting ', '문서 안 값이 서로 다름: '], ['pipeline error: ', '처리 오류: '], ['totals from llm: ', 'AI가 채운 합계 칸: ', true], ['from form memory: ', '양식 기억으로 채운 합계 칸: ', true]];
export const FINDING = {
  START_BEFORE_NOR: 'NOR 전부터 기산',
  START_NO_NOTICE: 'NOR 없이 기산',
  SHIFT_COUNTED: '이동 시간 산입',
  SHIP_STOP_COUNTED: '선박 사유 정지 산입',
  WEATHER_HALF_NOT_APPLIED: '기상 중단 시간 과다 계산',
  AFTER_HOSE_OFF: '호스 분리 뒤 산입',
  RATE_ERROR: '요율 오류',
  CONVERSION_ERROR: '단위 환산 오류',
  RATE_FACTOR: '요율 적용 비율 오류',
  START_INVALID_NOR: '유효하지 않은 NOR로 기산',
  START_BEFORE_LAYDAYS: 'Laydays 전부터 기산'
};
// 감액 요소 사유(엔진 nego_points.reason, SOF 문구라 영어) → 화면 문구. 없는 문구는 그대로
export const NEGO_REASON = {
  'awaiting berth': '선석 대기',
  'berth occupied': '선석 사용 중',
  'awaiting cargo calculations': '화물 계산 대기',
  "ship's pump trouble": '선박 펌프 고장',
  'port authority inspection': '항만 당국 검사',
  'port authority instruction': '항만 당국 지시'
};
export const NEGO = {
  WAITING: '정박지 대기',
  SHIFTING: '이동',
  STOP_OTHER: '기타 정지',
  STOP_SHIP: '선박 사유 정지',
  PUMP_SLOW: '펌프 성능 미달',
  OWNER_DELAY: '선주 사유 대기',
  STOP_WEATHER: '기상 정지',
  STOP_SHORE: '육상 설비 정지',
  STOP_MEASURE: '검량 · 검사 정지'
};
export const UNEXPLAINED = {
  gap: '청구에 없는 빈 시간'
};
export const ITEM_KIND = {
  blocker: '대조 불가',
  pairing: 'SOF 연결 확인',
  extract: '판독 확인',
  unexplained: '설명 안 되는 시간',
  finding: '쟁점'
};
// 받은 서류. 대조에 꼭 있어야 하는 것은 청구서(laytime 계산서 포함)와 SOF(D-MIN-claim pre_blockers). 용선계약 조건은 서버가 따로 가진다.
export const DOC_KIND = {
  invoice: '청구서 · 정박시간 계산서',
  sof: 'SOF',
  nor: 'NOR',
  lop: '항의서(LOP)'
};
export const REQUIRED_DOCS = ['invoice', 'sof'];
export const RECEIPT_ERROR = {
  kind: '문서 종류 미확인',
  empty: '빈 파일 · 빈 본문',
  duplicate: '중복 등록',
  nomatch: '첨부할 청구를 찾지 못함(선박명 · 청구 번호)',
  port: 'SOF 항구 시간대를 몰라 시각을 한국 시간으로 바꾸지 못함(항구 시간대 등록 필요)',
  pool: '시연용 판독 결과 없음',
  // 서버 접수 오류(claim-wrapper-api.md): SOF 짝이 여럿 · 래퍼 판독 실패 · 시간 초과 · 받지 않는 형식
  ambiguous: 'SOF와 맞는 청구가 여러 건이라 고르지 못 했습니다',
  failed: '판독 실패',
  timeout: '판독 시간 초과',
  unsupported: '지원하지 않는 파일 형식'
};
/** 파일 이름 · 메일 본문으로 서류 종류 판정(목업). 서버가 붙으면 서버 판정을 쓴다. */
export function detectDoc(text) {
  const s = text.toLowerCase();
  const word = w => new RegExp(`(^|[^a-z])${w}([^a-z]|$)`).test(s); // 파일 이름의 _ 도 낱말 경계로
  if (word('sof') || s.includes('statement of facts')) return 'sof';
  if (word('nor') || s.includes('notice of readiness')) return 'nor';
  if (word('lop') || s.includes('protest')) return 'lop';
  if (/laytime|invoice|demurrage|claim|체선/.test(s)) return 'invoice';
  return null;
}
const PIPELINE_ERROR = '이 서류 · 계약 조건으로는 계산하지 못했습니다 — 연결한 계약의 기간 · 검토 상태와 서류를 확인해 주세요';
export function reasonText(code) {
  if (REASON[code] ?? FINDING[code] ?? UNEXPLAINED[code]) return REASON[code] ?? FINDING[code] ?? UNEXPLAINED[code];
  // 엔진 내부 오류(ValueError 등)는 사용자에게 의미가 없어 할 일만 알린다
  if (/^(자동 대조 불가: )?pipeline error:/.test(code)) return PIPELINE_ERROR;
  if (code.startsWith(NOT_CONFIRMED)) return `확인 전에는 대조하지 않음 — ${reasonText(code.slice(NOT_CONFIRMED.length))}`;
  const m = /^line (\d+): (.*)$/.exec(code);
  if (m) return `${m[1]}행: ${reasonText(m[2])}`;
  const p = REASON_PREFIX.find(([k]) => code.startsWith(k));
  if (!p) return code;
  const rest = code.slice(p[0].length);
  return p[1] + (p[2] ? TOTAL_NAME[rest] ?? rest : rest);
}
/** 줄 이름: 서버(review.line_id)와 같게, 추출 줄은 e<줄 번호>, 사람이 넣은 줄은 그 id */
export const lineId = l => l.id ?? `e${l.line_no}`;

/** 요약 카드용: 달러 단위로 반올림(센트 생략). 표 · 협상 금액은 usd()로 센트까지 */
export function usdWhole(cents) {
  if (cents == null) return '—';
  return `${cents < 0 ? '-' : ''}USD ${Math.round(Math.abs(cents) / 100).toLocaleString('en-US')}`;
}
/** USD 센트 정수 → "USD 12,345.67". null은 '—' */
export function usd(cents) {
  if (cents == null) return '—';
  const a = Math.abs(cents);
  return `${cents < 0 ? '-' : ''}USD ${Math.floor(a / 100).toLocaleString('en-US')}.${String(a % 100).padStart(2, '0')}`;
}
/** 시간(소수 h) → "86시간 22분"(분 단위 반올림). 0분 · 0시간은 뺀다 */
export function hoursText(h) {
  if (h == null) return '—';
  const m = Math.round(Math.abs(h) * 60), sign = h < 0 ? '-' : '';
  const hh = Math.floor(m / 60), mm = m % 60;
  return sign + ([hh && `${hh}시간`, mm && `${mm}분`].filter(Boolean).join(' ') || '0분');
}
/** 항구 코드 → 화면 이름. 모르는 코드는 그대로 */
const PORT_NAME = { KRUSN: '울산', KRYOS: '여수', KRPUS: '부산', KRINC: '인천', KRTSN: '대산' };
export const portText = code => PORT_NAME[code] ? `${PORT_NAME[code]}(${code})` : code;
/** 감액 요소 근거(엔진 basis 앞머리) → 쉬운 한 줄. 맞는 것이 없으면 null(근거 원문만 접어 보인다) */
const NEGO_PLAIN = [
  ['6조 NOR 뒤 선석 지연(기상', '기상 때문에 접안하지 못하고 기다린 시간입니다. 계약서 기상 조항 · Rider에 따라 뺄 수 있어 확인이 필요합니다'],
  ['7조 정박지→선석 이동 후보', '선석 사이 정박지를 거쳐 옮긴 시간입니다. 이동 시간으로 볼 수 있으면 뺄 수 있습니다'],
  // 엔진은 선석이 차 있어 기다린 대기를 감액 후보로 주지 않는다(2025판 예외 없음). 남는 것은 물때 · 도선 · 예인 · 화물 대기 등
  ['6조 NOR 뒤 선석 지연', '정박지에서 기다린 시간입니다. 계약서(2025판)에는 빼는 조항이 없어 Rider에 해당 조항(물때 · 도선 · 예인 등)이 있어야 뺄 수 있습니다'],
  ['7조 정박지→선석 이동', '정박지에서 선석으로 옮긴 시간입니다. 계약서상 정박시간에 넣지 않는 시간이라 뺄 수 있습니다'],
  ['선석→선석 이동', '선석을 옮긴 시간입니다. Rider에 조항이 있으면 뺄 수 있습니다'],
  ['7조 선박 상태', '배 쪽 고장 · 설비 문제로 멈춘 시간입니다. 계약서상 선주 부담입니다'],
  ['7조 선박 원인이지만 한 제품만', '배 쪽 원인으로 한 제품만 멈춘 시간입니다. 하역 전체가 늦어졌다는 기록이 있으면 뺄 수 있습니다'],
  ['7조 야간', '야간이라 접안하지 못하고 기다린 시간입니다. 계약서에 야간 대기 조항이 있어야 뺄 수 있습니다'],
  ['7조 밸러스트', '밸러스트 · 슬롭 배출 시간입니다. 계약서상 정박시간에 넣지 않습니다'],
  ['8조 체선료 없음', '선원 · 예선 · 도선사 파업 시간입니다. 체선료 중이면 체선료를 내지 않습니다'],
  ['8조 반액', '체선료를 반만 내는 사유(계약서 8조)에 해당하는 시간입니다'],
  ['Rider 반액', '항만 혼잡으로 체선료를 반만 내는 시간입니다(Rider)'],
  ['CP 기상 조항', '기상으로 멈춘 시간입니다. 계약서 기상 조항상 세지 않습니다'],
  ['사유 미분류', '사유가 분류되지 않은 정지 시간입니다. 근거를 직접 확인해야 합니다'],
];
// 선주가 선석 대기라고 적었지만 운항정보로는 부두가 비어 있던 대기(엔진이 근거 끝에 붙임)는 그 사실을 먼저 말한다
const EMPTY_BERTH = '선주 SOF는 선석 대기라고 적었지만 운항정보로는 그동안 부두가 비어 있었습니다. 대기한 까닭을 확인해 보세요';
export const negoPlain = basis => basis?.includes('부두가 비어 있었음') ? EMPTY_BERTH : NEGO_PLAIN.find(([k]) => basis?.startsWith(k))?.[1] ?? null;
const fmt = tz => new Intl.DateTimeFormat('sv-SE', {
  timeZone: tz,
  year: 'numeric',
  month: '2-digit',
  day: '2-digit',
  hour: '2-digit',
  minute: '2-digit',
  hour12: false
});
const fmts = {};
/** ISO → 'YYYY-MM-DD HH:MM' (tz 기준, 기본 KST) */
export function timeText(iso, tz = 'Asia/Seoul') {
  if (!iso) return '—';
  const d = new Date(iso);
  return Number.isFinite(d.getTime()) ? (fmts[tz] ??= fmt(tz)).format(d).replace(',', '') : '—';
}
const kstIso = ms => `${new Date(ms + 9 * 3600e3).toISOString().slice(0, 19)}+09:00`;

/** 시각 입력: KST ISO 그대로, 또는 'YYYY-MM-DD HH:MM'을 항구 현지 시각(tz)으로 읽어 KST ISO로. 틀리면 null */
export function parseTime(s, tz) {
  if (typeof s !== 'string') return null;
  if (/^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}(:\d{2})?\+09:00$/.test(s)) return Number.isFinite(Date.parse(s)) ? kstIso(Date.parse(s)) : null;
  const m = /^(\d{4})-(\d{2})-(\d{2}) (\d{2}):(\d{2})$/.exec(s.trim());
  if (!m || +m[2] > 12 || +m[3] > 31 || +m[4] > 23 || +m[5] > 59) return null;
  const guess = Date.UTC(+m[1], +m[2] - 1, +m[3], +m[4], +m[5]);
  // shortcut: 시간대 차이를 한 번만 맞춘다. 서머타임이 바뀌는 그 한 시간은 어긋날 수 있다(서버가 붙으면 서버가 읽는다).
  const local = Date.parse(timeText(new Date(guess).toISOString(), tz).replace(' ', 'T') + 'Z');
  return kstIso(guess - (local - guess));
}
const H = (a, b) => Math.round((Date.parse(b) - Date.parse(a)) / 36e3) / 100;
const r2 = x => Math.round(x * 100) / 100;
const LINE_FIELDS = ['start', 'end', 'counted_ratio', 'rate_factor', 'hours', 'hours_counted', 'description'];
const ITEM_FIELDS = ['start', 'end', 'hours', 'percent', 'rate_factor', 'description', 'kind'];
const GROSS_FIELDS = ['start', 'end', 'hours'];
const TOTAL_FIELDS = ['laytime_start', 'laytime_end', 'used_h', 'allowance_h', 'over_h', 'billed_h', 'rate_per_day_cents', 'amount_cents'];

// 칸 하나에 값 넣기. 실패하면 거절 코드를 돌려준다. obj는 이미 복사본.
function setField(obj, field, to, tz) {
  if (field === 'start' || field === 'end' || field === 'laytime_start' || field === 'laytime_end') {
    const v = parseTime(to, tz);
    if (!v) return 'bad time';
    const next = {
      ...obj,
      [field]: v
    };
    if (next.start && next.end && Date.parse(next.end) < Date.parse(next.start)) return 'bad time';
    obj[field] = v;
    if ((field === 'start' || field === 'end') && obj.start && obj.end) obj.hours = H(obj.start, obj.end);
    return null;
  }
  if (field === 'counted_ratio') {
    if (!RATIOS.includes(to)) return 'bad ratio';
    obj[field] = to;
    return null;
  }
  if (field === 'rate_factor') {
    if (!RATE_FACTORS.includes(to)) return 'bad value';
    obj[field] = to;
    return null;
  }
  if (field === 'percent') {
    if (!PERCENTS.includes(to)) return 'bad percent';
    obj[field] = to;
    return null;
  }
  if (field === 'description') {
    if (typeof to !== 'string') return 'bad value';
    obj[field] = to;
    return null;
  }
  if (field === 'kind') {
    if (!['deduction', 'addition'].includes(to)) return 'bad value';
    obj[field] = to;
    return null;
  }
  if (typeof to !== 'number' || !Number.isFinite(to) || to < 0 && field !== 'hours_counted') return 'bad value';
  obj[field] = field.endsWith('_cents') ? Math.round(to) : to;
  if (field === 'hours_counted') obj.counted_manual = true; // 사람이 넣은 산입 시간은 다시 계산하지 않는다
  return null;
}
const same = (a, b, tz) => a === b || typeof b === 'string' && parseTime(b, tz) != null && parseTime(b, tz) === a;

/**
 * 가짜 rerun: 원래 추출에 고치기 목록 전체를 차례로 적용한다. 원래 추출은 건드리지 않는다.
 * 거절은 예외가 아니라 기록: log[i] = {...edit, applied, error, before}
 */
export function applyEdits(original, edits) {
  const ex = structuredClone(original);
  for (const l of ex.claim_lines) l.id = lineId(l);
  const tz = ex.port_tz;
  const ded = ex.deduction_form;
  // 서버 apply_edits처럼: 고치거나 확인한 줄(touched)은 끝에서 사유를 다시 정한다. valued = 비율 · 산입 시간을 사람이 넣은 줄
  const st = {
    touched: new Set(),
    confirmed: new Set(),
    valued: new Set()
  };
  const log = edits.map(e => {
    const out = (error, before = null) => ({
      ...e,
      applied: !error,
      error: error ?? null,
      before
    });
    const dedOps = ['set_item', 'add_item', 'delete_item', 'set_gross'];
    if (dedOps.includes(e.op) && !ded) return out('not a deduction form');
    if (ded && ['set_line', 'add_line', 'delete_line'].includes(e.op)) return out('derived lines — edit deductions');
    if (e.op === 'set_line' || e.op === 'set_item' || e.op === 'set_gross') {
      const list = e.op === 'set_line' ? ex.claim_lines : ded?.items;
      const target = e.op === 'set_gross' ? ded.gross : list.find(l => l.id === e.id);
      if (!target) return out('unknown id');
      const fields = e.op === 'set_line' ? LINE_FIELDS : e.op === 'set_item' ? ITEM_FIELDS : GROSS_FIELDS;
      if (!fields.includes(e.field)) return out('unknown field');
      const before = target[e.field];
      if ('from' in e && !same(before, e.from, tz)) return out('stale', before);
      const copy = {
        ...target
      };
      const err = setField(copy, e.field, e.to, tz);
      if (err) return out(err, before);
      Object.assign(target, copy);
      if (e.op === 'set_line') {
        st.touched.add(e.id);
        st.confirmed.delete(e.id); // 확인한 것은 고치기 전 값이다
        if (e.field === 'counted_ratio' || e.field === 'hours_counted') st.valued.add(e.id);
      }
      return out(null, before);
    }
    if (e.op === 'add_line' || e.op === 'add_item') {
      const list = e.op === 'add_line' ? ex.claim_lines : ded.items;
      const to = e.to ?? {};
      if (!to.id) return out('bad value');
      if (list.some(l => l.id === to.id)) return out('duplicate id');
      const row = e.op === 'add_line' ? {
        counted_ratio: 1,
        rate_factor: 1,
        description: '',
        quote: null,
        page: null,
        arith_mismatch: false,
        review: [],
        ...to,
        source: 'human',
        line_no: Math.max(0, ...list.map(l => l.line_no)) + 1
      } : {
        kind: 'deduction',
        percent: 100,
        rate_factor: 1,
        description: '',
        quote: null,
        page: null,
        review: [],
        ...to,
        source: 'human'
      };
      for (const f of ['start', 'end']) {
        if (row[f] == null) return out('bad time');
        const v = parseTime(row[f], tz);
        if (!v) return out('bad time');
        row[f] = v;
      }
      if (Date.parse(row.end) < Date.parse(row.start)) return out('bad time');
      if (e.op === 'add_line' && !RATIOS.includes(row.counted_ratio)) return out('bad ratio');
      if (e.op === 'add_item' && !PERCENTS.includes(row.percent)) return out('bad percent');
      if (!RATE_FACTORS.includes(row.rate_factor)) return out('bad value');
      row.hours ??= H(row.start, row.end);
      list.push(row);
      return out(null);
    }
    if (e.op === 'delete_line' || e.op === 'delete_item') {
      const key = e.op === 'delete_line' ? 'claim_lines' : 'items';
      const owner = e.op === 'delete_line' ? ex : ded;
      const before = owner[key].find(l => l.id === e.id);
      if (!before) return out('unknown id');
      owner[key] = owner[key].filter(l => l.id !== e.id);
      return out(null, before);
    }
    if (e.op === 'set_total') {
      if (!TOTAL_FIELDS.includes(e.field)) return out('unknown field');
      const before = ex.claim_totals[e.field];
      if ('from' in e && !same(before, e.from, tz)) return out('stale', before);
      const copy = {
        ...ex.claim_totals
      };
      const err = setField(copy, e.field, e.to, tz);
      if (err) return out(err, before);
      ex.claim_totals = copy;
      return out(null, before);
    }
    if (e.op === 'confirm') {
      // 문서 단위 사유는 id 없이 reason으로(서버와 같은 꼴). 'line N: …'을 적어도 근거 없는 모델 값 막기는 풀리지 않는다(막기는 줄 사유로 본다)
      if (!e.id) {
        if (!e.reason) return out('unknown field');
        ex.confirmed = [...(ex.confirmed ?? []), e.reason];
        return out(null);
      }
      if (ded) {
        const row = e.id === 'gross' ? ded.gross : ded.items.find(l => l.id === e.id);
        if (!row) return out('unknown id');
        const before = row.review ?? [];
        row.review = [];
        row.confirmed = true;
        return out(null, before);
      }
      const row = ex.claim_lines.find(l => l.id === e.id);
      if (!row) return out('unknown id');
      st.touched.add(e.id);
      st.confirmed.add(e.id);
      return out(null);
    }
    return out('unknown op');
  });
  // 아무것도 적용되지 않았으면 서버 값 그대로(다시 계산하면 실제 출력과 어긋날 수 있다)
  return {
    extract: log.some(l => l.applied) ? recompute(ex, st) : ex,
    log
  };
}

// 고친 뒤 계산된 칸 · 점검 다시: 산입 시간, 공제형 기간 줄 · 순시간, 이어짐 · 산식 · 합계 점검
function recompute(ex, st) {
  const ded = ex.deduction_form;
  if (ded) {
    // 서버(devclaim8 규칙)와 같게: 총 기간을 공제 줄 경계에서 자르고, 조각 비율 = 1 − 덮는 공제 중 가장 큰 %/100, 가산 줄은 뒤에 더한다
    const g = ded.gross;
    const deds = ded.items.filter(i => i.kind === 'deduction');
    const cuts = [...new Set([g.start, g.end, ...deds.flatMap(i => [i.start, i.end]).filter(t => t > g.start && t < g.end)])].sort();
    const slices = cuts.slice(1).map((b, i) => {
      const a = cuts[i];
      const cover = deds.filter(d => d.start <= a && d.end >= b);
      const top = cover.reduce((m, d) => !m || d.percent > m.percent ? d : m, null);
      const ratio = 1 - (top?.percent ?? 0) / 100;
      return {
        start: a,
        end: b,
        description: top?.description ?? 'laytime',
        source_id: top?.id ?? 'gross',
        counted_ratio: ratio,
        rate_factor: Math.min(1, ...cover.map(d => d.rate_factor ?? 1)),
        hours: H(a, b),
        hours_counted: r2(H(a, b) * ratio),
        quote: (top ?? g).quote,
        page: (top ?? g).page
      };
    });
    const adds = ded.items.filter(i => i.kind === 'addition').map(i => ({
      start: i.start,
      end: i.end,
      description: i.description,
      source_id: i.id,
      counted_ratio: i.percent / 100,
      rate_factor: i.rate_factor ?? 1,
      hours: i.hours,
      hours_counted: r2(i.hours * i.percent / 100),
      quote: i.quote,
      page: i.page
    }));
    ex.claim_lines = [...slices, ...adds].map((l, i) => ({
      ...l,
      line_no: i + 1,
      id: `e${i + 1}`,
      arith_mismatch: false,
      review: [],
      derived: true
    }));
    ded.net_hours = r2(ex.claim_lines.reduce((n, l) => n + l.hours_counted, 0));
  } else {
    // 서버처럼 시작 시각 순으로 줄 번호를 다시 매긴다(id는 그대로 — 고치기는 늘 id로 가리킨다)
    ex.claim_lines.sort((a, b) => Date.parse(a.start) - Date.parse(b.start) || a.line_no - b.line_no);
    ex.claim_lines.forEach((l, i) => {
      l.line_no = i + 1;
      if (!l.counted_manual && l.counted_ratio != null && l.hours != null) l.hours_counted = r2(l.hours * l.counted_ratio);
      l.arith_mismatch = Math.abs(l.hours - H(l.start, l.end)) > 0.01;
      if (!st.touched.has(l.id)) return;
      // 고치거나 확인한 줄: 추출 사유는 지우고 검산만 다시. 비율 · 산입 시간을 넣지 않았으면(설명만 고침 등) 근거 없는 모델 값 사유는 남는다
      // shortcut: 검산은 시간 산식 하나만(서버 line_problems는 더 많다). 서버가 붙으면 rerun 결과를 그대로 쓴다
      l.source = 'human';
      l.confirmed = st.confirmed.has(l.id);
      l.review = l.confirmed ? [] : [...(st.valued.has(l.id) ? [] : (l.review ?? []).filter(isGuess)), ...(l.arith_mismatch ? ['hours vs times'] : [])];
    });
  }
  const lines = ex.claim_lines;
  const used = ded ? ded.net_hours : r2(lines.reduce((n, l) => n + l.hours_counted, 0));
  ex.checks = {
    ...ex.checks,
    lines_ok: lines.every(l => !l.arith_mismatch),
    continuity_ok: ded ? true : lines.every((l, i) => i === 0 || l.start === lines[i - 1].end),
    totals_ok: Math.abs(used - ex.claim_totals.used_h) < 0.01
  };
  return ex;
}
const MONEY_REASONS = /time|start|end|ratio|counted|rate|amount|missing value/;
/** 볼 것 목록: 서버 review.items(run)과 같은 규칙 · 같은 꼴(테스트가 실제 출력과 비교). 고치기 뒤에도 화면이 같은 규칙으로 다시 만든다. */
export function itemsOf(run) {
  const ex = run.extract ?? {};
  const info = run.pipeline;
  const rec = run.reconcile;
  const byNo = new Map((ex.claim_lines ?? []).map(l => [l.line_no, l]));
  const perLine = new Map();
  const doc = [];
  for (const r of info.extract_review) {
    const m = /^line (\d+): (.*)$/.exec(r);
    const l = m && byNo.get(Number(m[1]));
    // 사유 하나가 한 항목. 서버 items()는 ','로 더 자르는데 그러면 'ratio from llm, no evidence'가 둘로 쪼개진다(엔진에 알릴 것) — 화면은 약속대로 한 사유로 둔다
    if (l) {
      const id = l.source_id ?? lineId(l);
      perLine.set(`${id} ${m[2]}`, {
        kind: 'extract',
        reason: m[2],
        id,
        page: l.page,
        quote: l.quote
      });
    } else if (!r.startsWith('line ') && !r.startsWith('item ')) doc.push({
      kind: 'extract',
      reason: r
    });
  }
  const lines = [...perLine.values()];
  return [...info.blockers.map(reason => ({
    kind: 'blocker',
    reason
  })), ...info.warnings.map(reason => ({
    kind: 'pairing',
    reason
  })), ...lines.filter(x => MONEY_REASONS.test(x.reason)), ...lines.filter(x => !MONEY_REASONS.test(x.reason)), ...doc, ...[...(rec.unexplained ?? [])].sort((a, b) => Math.abs(b.hours) - Math.abs(a.hours)).map(u => ({
    kind: 'unexplained',
    reason: u.kind,
    hours: u.hours
  })), ...[...(rec.findings ?? [])].sort((a, b) => b.amount_impact_cents - a.amount_impact_cents).map(f => ({
    kind: 'finding',
    reason: f.type,
    amount_impact_cents: f.amount_impact_cents
  }))];
}
/** 고친 추출로 extract_review 다시 만들기(서버 apply_edits의 review처럼: 문서 사유 + 줄 사유 'line N: 사유' 하나씩, 문서 단위로 확인한 사유는 뺌) */
export function extractReview(ex) {
  if (!ex) return [];
  const done = new Set(ex.confirmed ?? []);
  const lines = ex.claim_lines.flatMap(l => (l.review ?? []).map(r => `line ${l.line_no}: ${r}`));
  return [...new Set([...ex.review.filter(r => !r.startsWith('line ')), ...lines])].filter(r => !done.has(r));
}
// 추출 전에 막는 이유(서버 pre_blockers · run_claim 예외). 이게 있으면 서버는 추출 사유도 근거 없는 값 막기도 보지 않는다
const PRE_EXTRACT = /^(SOF not found|CP not found|CP under review|CP form missing|CP form not supported|file not found|SOF pairing: |pipeline error: )/;
/**
 * 고친 추출로 pipeline 다시(서버 after_extract의 앞부분): 근거 없는 모델 값이 남은 줄마다 'not confirmed: line N: 사유'로 막는다.
 * 대조(reconcile) · SOF 짝 확인은 목업이 다시 하지 않는다.
 */
export function pipelineOf(pipeline, ex) {
  if (!ex || pipeline.blockers.some(b => PRE_EXTRACT.test(b))) return pipeline;
  const guess = ex.claim_lines.flatMap(l => (l.review ?? []).filter(isGuess).map(r => `${NOT_CONFIRMED}line ${l.line_no}: ${r}`));
  return {
    ...pipeline,
    blockers: [...pipeline.blockers.filter(b => !b.startsWith(NOT_CONFIRMED)), ...guess],
    extract_review: extractReview(ex)
  };
}
export const negoKey = p => `${p.doc_id ?? ''}#${p.seq}`;
export const DEFAULT_CHOICES = {
  concede: [],
  claim_nego: []
};
/** 미리 계산해 둔 실제 scenario() 값의 열쇠: '양보한 쟁점,…|주장한 감액 후보,…'(정렬) */
export const scenarioKey = c => `${[...c.concede].sort().join(',')}|${[...c.claim_nego].sort().join(',')}`;

// ── 처리 상태(업무 흐름): 대조 결과(STATUS)와 따로, 사람이 진행하는 단계. 서버가 저장한다(엔진 출력 아님) ──
export const STAGE = {
  received: {
    label: '접수',
    tone: 'idle'
  },
  reviewing: {
    label: '검토 중',
    tone: 'live'
  },
  negotiating: {
    label: '협상 중',
    tone: 'warn'
  },
  agreed: {
    label: '합의',
    tone: 'ok'
  },
  paid: {
    label: '지급 완료',
    tone: 'ok'
  },
  on_hold: {
    label: '보류',
    tone: 'bad'
  }
};
export const STAGE_FLOW = ['received', 'reviewing', 'negotiating', 'agreed', 'paid'];
// 단계마다 할 수 있는 일: [동작, 다음 단계(null = 그대로), 금액을 받는지]
export const ACTIONS = {
  start: {
    label: '검토 시작',
    from: ['received'],
    to: 'reviewing'
  },
  offer: {
    label: '선주에게 의견 보냄',
    from: ['reviewing', 'negotiating'],
    to: 'negotiating',
    amount: '제시액'
  },
  counter: {
    label: '선주 회신',
    from: ['negotiating'],
    to: null,
    amount: '선주 역제안액'
  },
  agree: {
    label: '합의',
    from: ['negotiating'],
    to: 'agreed',
    amount: '합의액'
  },
  pay: {
    label: '지급 완료',
    from: ['agreed'],
    to: 'paid',
    amount: '지급액'
  },
  hold: {
    label: '보류',
    from: ['received', 'reviewing', 'negotiating', 'agreed'],
    to: 'on_hold',
    note: true
  },
  resume: {
    label: '다시 진행',
    from: ['on_hold'],
    to: null
  }
};
/**
 * 처리 기록(덧붙이기만) → 지금 상태. events = [{at, by, action, amount_cents?, note?}]
 * @returns {{ stage, before, offer_cents, counter_cents, agreed_cents, agreed_at, paid_cents, paid_at }}
 */
export function workflowOf(events) {
  const w = {
    stage: 'received',
    before: null,
    offer_cents: null,
    counter_cents: null,
    agreed_cents: null,
    agreed_at: null,
    paid_cents: null,
    paid_at: null
  };
  // 기록 정정: {action: 'void', ref: 취소한 기록의 순번}을 덧붙인다(지우지 않음). 취소된 기록은 없던 것으로 친다
  const voided = new Set(events.filter(e => e.action === 'void').map(e => e.ref));
  for (const [i, e] of events.entries()) {
    if (voided.has(i)) continue;
    const a = ACTIONS[e.action];
    if (!a || !a.from.includes(w.stage)) continue; // 순서가 맞지 않는 기록은 건너뛴다(서버도 거절)
    if (e.action === 'offer') w.offer_cents = e.amount_cents;
    if (e.action === 'counter' && e.amount_cents != null) w.counter_cents = e.amount_cents; // 금액 없는 회신은 앞 금액을 둔다
    if (e.action === 'agree') Object.assign(w, {
      agreed_cents: e.amount_cents,
      agreed_at: e.at
    });
    if (e.action === 'pay') Object.assign(w, {
      paid_cents: e.amount_cents,
      paid_at: e.at
    });
    if (e.action === 'hold') w.before = w.stage;
    w.stage = e.action === 'resume' ? w.before : a.to ?? w.stage;
  }
  return w;
}
/** 처리 기록 한 줄의 금액 칸 글자: 금액 없는 선주 회신은 「금액 없음」 */
export const eventAmountText = e => e.amount_cents != null ? usd(e.amount_cents) : e.action === 'counter' ? '금액 없음' : '—';
/** 취소할 수 있는 마지막 기록의 순번(취소 · 이미 취소된 기록은 건너뜀). 없으면 -1 */
// 선주 회신 근거 메일은 마지막(취소 안 된) 의견 보냄의 받는 주소에서 온 것만. 서버도 같은 규칙으로 AI에 보낼지 정한다(REPLY_NOT_LINKED).
export function isReplyFromOffer(alert, events) {
  const voided = new Set(events.filter(e => e.action === 'void').map(e => e.ref));
  const offer = events.findLast((e, i) => e.action === 'offer' && !voided.has(i));
  const to = offer?.mail?.to?.trim().toLowerCase();
  return !!to && alert.fromAddr?.trim().toLowerCase() === to;
}
/** 회신 · 합의 기록의 근거 메일 기본값: 서버가 이 청구의 회신으로 붙인 알림(action.claimId) 중 아직 기록에 안 쓴 가장 최근 메일 id.
 * 합의(act 'agree')면 마지막 산 역제안에 붙인 메일(그 역제안을 받아들이는 것)도 후보다. 없으면 '' */
export function defaultReplyMail(alerts, claimId, events, act) {
  const used = new Set(events.map(e => e.owner_mail?.id).filter(id => id != null));
  const ids = alerts.filter(a => a.action?.claimId === claimId && a.action?.ownerMailId && !used.has(a.action.ownerMailId)).map(a => a.action.ownerMailId);
  if (act === 'agree') {
    const voided = new Set(events.filter(e => e.action === 'void').map(e => e.ref));
    const counter = events.findLast((e, i) => e.action === 'counter' && !voided.has(i));
    if (counter?.owner_mail?.id != null) ids.push(counter.owner_mail.id);
  }
  return ids.length ? String(Math.max(...ids)) : '';
}
/** 메일함에서 「선주 회신으로 기록」을 눌러 왔으면 그 메일 번호(그 청구 · 회신을 기록할 수 있는 단계일 때만), 아니면 null */
export const replyToOpen = (reply, claimId, stage) => reply?.claimId === claimId && ACTIONS.counter.from.includes(stage) ? String(reply.mailId) : null;
export function lastLive(events) {
  const voided = new Set(events.filter(e => e.action === 'void').map(e => e.ref));
  for (let i = events.length - 1; i >= 0; i--) if (events[i].action !== 'void' && !voided.has(i)) return i;
  return -1;
}

// ── 체선료 현황(대시보드): 청구는 접수일, 합의는 합의일, 지급은 지급일 기준으로 기간에 넣는다 ──
// row = { claim_id, vessel, owner, received_at, claimed_cents, recalculated_cents, issues[], stage, agreed_cents, agreed_at, paid_cents, paid_at }
const ymd = iso => iso?.slice(0, 10);
const inP = (iso, p) => iso != null && ymd(iso) >= p.from && ymd(iso) < p.to;
const sum = (xs, k) => xs.reduce((n, x) => n + (x[k] ?? 0), 0);
const DAY = 864e5;
/** 기간 = { from: 'YYYY-MM-DD', to: 'YYYY-MM-DD'(포함 안 함) }. unit = month | quarter | year, at = 그 기간 안의 날 */
export function periodOf(unit, at) {
  const [y, m] = at.split('-').map(Number);
  const pad = n => String(n).padStart(2, '0');
  const start = unit === 'year' ? [y, 1] : unit === 'quarter' ? [y, Math.floor((m - 1) / 3) * 3 + 1] : [y, m];
  const len = unit === 'year' ? 12 : unit === 'quarter' ? 3 : 1;
  const end = [start[0] + Math.floor((start[1] - 1 + len) / 12), (start[1] - 1 + len) % 12 + 1];
  const label = unit === 'year' ? `${y}년` : unit === 'quarter' ? `${y}년 ${Math.floor((m - 1) / 3) + 1}분기` : `${y}년 ${m}월`;
  return {
    from: `${start[0]}-${pad(start[1])}-01`,
    to: `${end[0]}-${pad(end[1])}-01`,
    label
  };
}
/** 기간 옮기기: dir = -1 | 1 */
export function shiftPeriod(unit, p, dir) {
  const [y, m] = p.from.split('-').map(Number);
  const step = unit === 'year' ? 12 : unit === 'quarter' ? 3 : 1;
  const t = y * 12 + (m - 1) + dir * step;
  return periodOf(unit, `${Math.floor(t / 12)}-${String(t % 12 + 1).padStart(2, '0')}-01`);
}
export function dashboardOf(rows, p) {
  const received = rows.filter(r => inP(r.received_at, p));
  const agreed = rows.filter(r => inP(r.agreed_at, p));
  const paid = rows.filter(r => inP(r.paid_at, p));
  const open = rows.filter(r => r.stage !== 'paid');
  const days = paid.map(r => (Date.parse(r.paid_at) - Date.parse(r.received_at)) / DAY);
  const group = (xs, keyOf) => Object.values(xs.reduce((m, r) => {
    for (const k of [keyOf(r)].flat()) {
      const g = m[k] ??= {
        key: k,
        count: 0,
        claimed_cents: 0
      };
      g.count++;
      g.claimed_cents += r.claimed_cents ?? 0;
    }
    return m;
  }, {})).sort((a, b) => b.claimed_cents - a.claimed_cents);
  return {
    received: {
      count: received.length,
      claimed_cents: sum(received, 'claimed_cents')
    },
    agreed: {
      count: agreed.length,
      agreed_cents: sum(agreed, 'agreed_cents'),
      claimed_cents: sum(agreed, 'claimed_cents'),
      saved_cents: sum(agreed, 'claimed_cents') - sum(agreed, 'agreed_cents')
    },
    // 협상 성과(합의 건): 대조로 찾은 차액(청구 − 재계산) 중 협상으로 줄인 금액(청구 − 합의)과 선주 청구 수용 금액(합의 − 재계산). 재계산이 없는 건(대조 불가)은 차액에서 뺀다
    nego: (() => {
      const known = agreed.filter(r => r.recalculated_cents != null);
      const found = known.reduce((n, r) => n + Math.max(0, r.claimed_cents - r.recalculated_cents), 0);
      const kept = known.reduce((n, r) => n + Math.max(0, Math.min(r.claimed_cents, r.claimed_cents - r.agreed_cents)), 0);
      return {
        found_cents: found,
        kept_cents: kept,
        conceded_cents: Math.max(0, found - kept),
        rows: agreed.map(r => ({
          claim_id: r.claim_id,
          vessel: r.vessel,
          owner: r.owner,
          claimed_cents: r.claimed_cents,
          recalculated_cents: r.recalculated_cents,
          agreed_cents: r.agreed_cents,
          agreed_at: r.agreed_at,
          saved_cents: r.claimed_cents - r.agreed_cents
        })).sort((x, y) => y.saved_cents - x.saved_cents)
      };
    })(),
    paid: {
      count: paid.length,
      paid_cents: sum(paid, 'paid_cents')
    },
    open: {
      count: open.length,
      claimed_cents: sum(open, 'claimed_cents')
    },
    // 기간과 상관없이 지금 진행 중
    avg_days: days.length ? Math.round(days.reduce((a, b) => a + b, 0) / days.length) : null,
    by_stage: Object.keys(STAGE).map(k => ({
      key: k,
      ...(({
        count,
        claimed_cents
      }) => ({
        count,
        claimed_cents
      }))({
        count: open.filter(r => r.stage === k).length,
        claimed_cents: sum(open.filter(r => r.stage === k), 'claimed_cents')
      })
    })).filter(g => g.count),
    // 위쪽 할 일 카드(기간과 상관없이 지금): 지급 대기(합의)는 합의액도
    to_pay_agreed_cents: sum(open.filter(r => r.stage === 'agreed'), 'agreed_cents'),
    by_owner: group(received, r => r.owner ?? '선주 미상'),
    by_issue: group(received.filter(r => r.issues?.length), r => [...new Set(r.issues)])
  };
}
/** 월별: 기준일이 든 달부터 앞으로 n달(오래된 달 먼저) */
export function monthlyOf(rows, at, n = 6) {
  let p = periodOf('month', at);
  const out = [];
  for (let i = 0; i < n; i++) {
    out.unshift({
      label: p.label,
      ...dashboardOf(rows, p)
    });
    p = shiftPeriod('month', p, -1);
  }
  return out;
}

// 청구 목록 · 검토 선택 순서: 진행 중(접수 · 검토 중 · 협상 중 · 합의) → 보류 → 완료(지급), 같은 묶음 안에서는 최신 접수 순(접수일 없으면 맨 앞)
const STAGE_RANK = {
  received: 0,
  reviewing: 0,
  negotiating: 0,
  agreed: 0,
  on_hold: 1,
  paid: 2
};
export const byPriority = (a, b) => (STAGE_RANK[a.stage] ?? 0) - (STAGE_RANK[b.stage] ?? 0) || (b.received_at ?? '9').localeCompare(a.received_at ?? '9');

// 의견 메일 「AI 초안」 출처 표시(서버 POST /claims/{id}/mail-draft의 source · reason). 모르는 이유는 「규칙 초안」만
const MAIL_DRAFT_REASON = {
  MAIL_DRAFT_DISABLED: 'AI 초안이 꺼져 있음',
  REAL_BLOCKED: '실데이터는 AI에 보내지 않음',
  NO_ISSUES: '다툴 쟁점 없음',
  AGENT_UNAVAILABLE: 'AI에 연결하지 못함',
  AGENT_TIMEOUT: 'AI 응답 시간 초과',
  INVALID_ANSWER: 'AI 답을 읽지 못함',
  ALL_DROPPED: 'AI 문단이 숫자 검사에 모두 걸림'
};
// 초안 요청 본문. 「AI에게 요청」 한 줄은 앞뒤 공백을 떼고 300자까지, 빈 글이면 키를 뺀다(서버 instruction)
export const mailDraftRequest = (amountCents, choices, instruction) => {
  const text = (instruction ?? '').trim().slice(0, 300);
  return { amountCents, choices, ...(text && { instruction: text }) };
};
export const mailDraftLabel = (source, reason) => source === 'AGENT' ? 'AI 초안' : MAIL_DRAFT_REASON[reason] ? `규칙 초안(${MAIL_DRAFT_REASON[reason]})` : '규칙 초안';
// 본문을 고친 뒤(mail.body가 글)에만 덮어쓰기 전에 묻는다. null이면 아직 제안액으로 채운 기본 본문
export const shouldConfirmOverwrite = body => body != null;
/** 메일 초안에서 AI 문단을 빼거나 줄인 안내(서버 notes의 AGENT_DROPPED:문단:이유). 없으면 null.
 *  NUMBER·QUOTE는 문단을 통째로 뺐고, UNSUPPORTED는 문단은 두고 근거 없는 원인 문장만 잘랐다. 그 밖(UNKNOWN_ID 등)은 사람이 알 일 없음 */
export const droppedNote = notes => {
  const why = (notes ?? []).filter(x => x.startsWith('AGENT_DROPPED:')).map(x => x.split(':').pop());
  const out = why.filter(w => w === 'NUMBER' || w === 'QUOTE').length;
  const cut = why.filter(w => w === 'UNSUPPORTED').length;
  const parts = [out && `AI가 쓴 문단 ${out}개는 숫자나 인용이 맞지 않아 넣지 않았습니다`, cut && `${out ? '' : 'AI가 쓴 '}${cut}개 문단에서${out ? '는' : ''} 근거 없는 원인 문장을 뺐습니다`].filter(Boolean);
  return parts.length ? parts.join(' · ') : null;
};
// AI 초안을 받은 뒤 본문은 그대로인데 제시액만 바뀌었으면 본문의 제시액이 옛 값이다(보내기 막음). 본문을 고쳤으면 사람 몫
export const isDraftStale = (drafted, cents, body) => drafted != null && body === drafted.body && cents !== drafted.cents;
// 협상 준비(서버 negotiationPrep)를 건너뛰거나 못 만든 까닭. 모르는 이유는 일반 문구
const NEGOTIATION_REASON = {
  NEGOTIATION_DISABLED: '협상 준비가 꺼져 있습니다',
  REAL_BLOCKED: '실데이터는 AI에 보내지 않습니다',
  NO_REPLY_MAIL: '선주 회신 메일을 붙이지 않고 기록했습니다',
  NO_OFFER_CHOICES: '앞서 보낸 의견에 고른 쟁점 조합이 남아 있지 않습니다',
  REPLY_NOT_LINKED: '의견을 보낸 주소에서 온 회신이 아니라 AI에 보내지 않았습니다',
  NO_RUN: '청구를 다시 계산하지 못했습니다',
  NO_ISSUES: '더 다툴 쟁점이 없습니다',
  AGENT_UNAVAILABLE: 'AI에 연결하지 못했습니다',
  AGENT_TIMEOUT: 'AI 응답이 너무 오래 걸렸습니다',
  INVALID_ANSWER: 'AI 답을 읽지 못했습니다',
  ALL_DROPPED: 'AI 답이 검사에 모두 걸렸습니다'
};
export const negotiationReasonLabel = reason => NEGOTIATION_REASON[reason] ?? '협상 준비를 만들지 못했습니다';
// 「만드는 중」이면 5초마다 다시 묻되 4분이 지나면 멈춘다(서버는 10분 지나면 실패로 보임)
export const PREP_POLL_MS = 5_000;
const PREP_POLL_LIMIT_MS = 4 * 60_000;
// AI가 실패한 준비(FAILED)만 다시 묻는다. SKIPPED(실데이터 · 회신 없음 등)는 다시 해도 같고, 이미 다시 제시한 회신은 지난 일
// 협상 준비 쟁점 상태(서버 status). 다투는 중(CLAIMED)은 표시 없음. 주장 안 한 항목을 선주가 다투면 AI가 「확인 필요」로 넘긴다
const ISSUE_STATUS = { CONCEDED: '양보한 항목', NOT_CLAIMED: '주장 안 한 항목' };
export const issueStatusLabel = status => ISSUE_STATUS[status] ?? null;
// 처리한 선주 메일(서버 GET /claims/mails/{id}): 할 일 버튼 대신 보일 한 줄. 아직이면 null
export const ownerMailDone = state => !state ? null
  : state.repliedClaimNo ? `${state.repliedClaimNo}의 선주 회신으로 기록함`
    : state.taken ? '청구로 접수함' : null;
export const canRetryPrep = prep => prep?.status === 'FAILED' && !prep.superseded;
export const shouldPollPrep = (prep, startedAt, now) => prep?.status === 'PENDING' && now - startedAt <= PREP_POLL_LIMIT_MS;
/**
 * 회신 메일 금액(ownerMailAmounts) → 역제안 칸. 서버가 선주 제안액(proposedCents)을 골랐으면 그 값을 채운다.
 * 못 골랐으면(옛 서버 포함) 원 청구액 · 우리가 앞서 제시한 금액(known)을 빼고 하나면 채우고, 여럿이면 고르게 하고, 없으면 비워 직접 넣게 한다
 */
export function counterFromMail({ usdCents, proposedCents } = {}, known = []) {
  if (typeof proposedCents === 'number') return { fill: proposedCents, choices: [], hint: '회신 메일에서 선주가 제안한 금액입니다. 맞는지 확인해 주세요' };
  const rest = (usdCents ?? []).filter(c => !known.includes(c));
  const cents = rest.length ? rest : usdCents; // 다 빠지면(청구액을 그대로 고집한 회신 등) 메일 금액을 그대로 보인다
  if (!cents?.length) return { fill: null, choices: [], hint: '메일에서 금액을 찾지 못했습니다. 직접 넣어 주세요' };
  if (cents.length === 1) return { fill: cents[0], choices: [], hint: '회신 메일에서 읽은 금액입니다. 맞는지 확인해 주세요' };
  return { fill: null, choices: cents, hint: '메일에 금액이 여럿 있습니다. 선주가 제안한 금액을 골라 주세요' };
}
// 근거 메일을 바꿨을 때 역제안 칸: 사람이 고친 값은 그대로, 비었거나 앞 메일에서 채운 값이면 새 메일 금액(하나로 못 읽으면 빈 칸)
export const nextCounterAmount = (now, filled, fill) => now.trim() !== '' && now !== filled ? now : fill == null ? '' : (fill / 100).toFixed(2);
// 제시안 금액이 선주 역제안액 이상이면 표시(사람이 판단)
export const vsCounterLabel = vs => vs === 'ABOVE' ? '역제안보다 높음' : vs === 'AT' ? '역제안과 같음' : null;

// 협상 준비 「AI가 확인한 것」: 에이전트 도구 이름을 한국어 단계로(같은 도구가 이어지면 ×n). 모르는 도구는 「자료 확인」
const TOOL = { read_reply: '회신 읽음', list_issues: '쟁점 목록', get_issue: '쟁점 자세히', history: '지난 기록', sof_view: '선주 SOF', our_sof: '우리 SOF', claim_lines: '청구 내역', wind: '바람 기록', berth_traffic: '선석 사용', port_rules: '항만 규칙', clause: '계약 조항', scenario: '금액 계산' };
export function toolsText(tools) {
  if (!tools?.length) return null;
  const steps = [];
  for (const t of tools) {
    const name = TOOL[t] ?? '자료 확인';
    const last = steps[steps.length - 1];
    if (last?.name === name) last.n += 1;
    else steps.push({ name, n: 1 });
  }
  return steps.map(s => s.n > 1 ? `${s.name} ×${s.n}` : s.name).join(' → ');
}
// ── 지급 결정 메모(합의 · 지급 창): 경과 줄 · 금액 확인은 화면이 바로, 문단 · 남은 위험은 서버 POST /claims/{id}/decision-memo ──
const TIMELINE_LABEL = { offer: '제시', counter: '역제안', agree: '합의' };
// 청구액(있으면) 다음 산 제시 · 역제안 · 합의를 기록 순서대로(취소한 기록은 뺌)
export function decisionTimeline(events, claimedCents) {
  const voided = new Set(events.filter(e => e.action === 'void').map(e => e.ref));
  const lines = events.filter((e, i) => TIMELINE_LABEL[e.action] && !voided.has(i)).map(e => ({ label: TIMELINE_LABEL[e.action], cents: e.amount_cents, at: e.at }));
  return claimedCents != null ? [{ label: '청구', cents: claimedCents, at: null }, ...lines] : lines;
}
/** 경과 줄의 금액 글자: 금액 없는 선주 회신은 「금액 없음」(처리 기록과 같게) */
export const timelineAmountText = t => t.cents != null ? usd(t.cents) : '금액 없음';
// 창에 넣은 금액(cents)의 확인 줄. 합의: 마지막 역제안 · 제시와 같은가, 지급: 합의액과 같은가, 둘 다 청구액 이하인가
export function decisionChecks(act, cents, w, claimedCents) {
  if (cents == null) return [];
  const out = [];
  if (act === 'agree' && (w.counter_cents != null || w.offer_cents != null)) {
    out.push(cents === w.counter_cents ? { ok: true, text: '합의액 = 마지막 역제안' } : cents === w.offer_cents ? { ok: true, text: '합의액 = 마지막 제시' } : { ok: false, text: '마지막 역제안 · 제시와 다릅니다' });
  }
  if (act === 'pay' && w.agreed_cents != null) {
    out.push(cents === w.agreed_cents ? { ok: true, text: '지급액 = 합의액' } : { ok: false, text: `합의액 ${usd(w.agreed_cents)}과 다릅니다` });
  }
  if (claimedCents != null) out.push(cents <= claimedCents ? { ok: true, text: '청구액 이하' } : { ok: false, text: `청구액 ${usd(claimedCents)}보다 큽니다` });
  return out;
}
const DECISION_MEMO_REASON = {
  DECISION_MEMO_DISABLED: 'AI 문단이 꺼져 있습니다',
  REAL_BLOCKED: '실데이터는 AI에 보내지 않습니다',
  NO_REPLY: '붙인 선주 회신 메일이 없습니다',
  AGENT_UNAVAILABLE: 'AI에 연결하지 못했습니다',
  AGENT_TIMEOUT: 'AI 응답이 너무 오래 걸렸습니다',
  INVALID_ANSWER: 'AI 답을 읽지 못했습니다',
  ALL_DROPPED: 'AI 문단이 검사에 걸렸습니다'
};
export const decisionMemoReasonLabel = reason => DECISION_MEMO_REASON[reason] ?? 'AI 문단을 만들지 못했습니다';
// 메모는 단계마다 한 번 만들어 남긴다(같은 단계에서 다시 열면 같은 메모). 만든 시각(한국 시간), 없으면 null
export const memoMadeLabel = memo => memo?.createdAt ? `${timeText(memo.createdAt).slice(5, 16)}에 만듦` : null;
// 메모 문단 밑 작은 글. 협상 준비가 아직 만드는 중이면 그것부터(선주 새 주장 줄 · 규칙 문단이 아직 없음), 규칙 문단이면 까닭, AI 문단이면 없음
export function decisionMemoCaption(memo, prepPending) {
  if (prepPending) return '선주 회신의 협상 준비를 아직 만드는 중입니다. 끝나면 메모를 다시 만듭니다';
  if (memo?.source !== 'RULE') return null;
  return `${memo.paragraph ? '규칙으로 만든 요약' : '요약 없음'} · ${decisionMemoReasonLabel(memo.reason)}`;
}
// 경과 줄이 길면(협상이 오래 감) 청구 줄 + 마지막 keep줄만 보이고, 가운데는 {skipped: N} 한 줄
export function shortTimeline(lines, keep = 4) {
  const head = lines[0]?.label === '청구' ? [lines[0]] : [];
  const rest = lines.slice(head.length);
  if (rest.length <= keep + 1) return lines;
  return [...head, { skipped: rest.length - keep }, ...rest.slice(-keep)];
}

// 「제시액」 카드는 지금 고른 조합으로 계산한 값이다. 선주에게 보낸 마지막 제시와 다르면 함께 보여 준다.
/** 「제시액」 카드 설명: 보낸 제시(다르면) · 고른 쟁점 수 · 우리 SOF 여부 · 청구서보다 많게 계산돼 뺀 몫(엔진 exposure) */
export function offerSubText(scen, sent) {
  const parts = [`「제시액 정하기」 수용 ${scen?.choices.concede.length ?? 0} · 감액 ${scen?.choices.claim_nego.length ?? 0}`];
  if (sent) parts.unshift(sent);
  const ours = ourSofLabel(scen?.choices.our_sof);
  if (ours) parts.push(ours);
  if (scen?.exposure_cents > 0) parts.push(`청구서보다 많은 ${usdWhole(scen.exposure_cents)} 뺌`);
  return parts.join(' · ');
}
export function sentOfferNote(computedCents, sentCents) {
  if (sentCents == null || sentCents === computedCents) return null;
  return `보낸 제시 ${usd(sentCents)}`;
}

// 처리 기록 표: 최근 keep줄만 먼저(가려지는 줄이 하나뿐이면 다 보임).
export function logRows(rows, open, keep = 8) {
  if (open || rows.length <= keep + 1) return { shown: rows, hidden: 0 };
  return { shown: rows.slice(0, keep), hidden: rows.length - keep };
}

// 협상 준비 제시안은 의견을 보낼 수 있는 단계에서만 고를 수 있다.
export const canPickOption = stage => ACTIONS.offer.from.includes(stage);
