import { Marked } from "marked";
import { RATIOS, RATE_FACTORS, PERCENTS, timeText, reasonText, hoursText, usd } from "../demurrage.js";
const esc = s => s.replace(/&/g, '&amp;').replace(/</g, '&lt;');
const md = new Marked({
  renderer: {
    html: ({
      text
    }) => esc(text),
    link({
      tokens
    }) {
      return this.parser.parseInline(tokens);
    },
    image: ({
      text
    }) => esc(text)
  }
});
const FIELD = {
  start: '시작',
  end: '종료',
  hours: '시간(h)',
  counted_ratio: '산입 비율',
  rate_factor: '요율 적용 비율',
  hours_counted: '산입 시간(h)',
  description: '설명',
  percent: '공제 %',
  kind: '종류',
  laytime_start: '기산 시각',
  laytime_end: '종료 시각',
  used_h: '사용 시간(h)',
  allowance_h: '허용 시간(h)',
  over_h: '체선 시간(h)',
  billed_h: '청구 시간(h)',
  rate_per_day_cents: '체선료율(USD/일)',
  amount_cents: '청구액(USD)'
};
const TYPE = {
  start: 'time',
  end: 'time',
  laytime_start: 'time',
  laytime_end: 'time',
  counted_ratio: 'ratio',
  rate_factor: 'rate',
  percent: 'percent',
  kind: 'kind',
  description: 'text',
  rate_per_day_cents: 'usd',
  amount_cents: 'usd'
};
const OPTIONS = {
  ratio: RATIOS.map(v => [String(v), `${v * 100}%`]),
  rate: RATE_FACTORS.map(v => [String(v), `${v * 100}%`]),
  percent: PERCENTS.map(v => [String(v), `${v}%`]),
  kind: [['deduction', '공제'], ['addition', '가산']]
};
const OP = {
  set_line: '행 수정',
  add_line: '행 추가',
  delete_line: '행 삭제',
  set_total: '합계 수정',
  confirm: '확인',
  set_item: '공제 행 수정',
  add_item: '공제 행 추가',
  delete_item: '공제 행 삭제',
  set_gross: '총 기간 수정'
};
// 청구 내역 행을 누가 읽었나: rule = 규칙으로 문서에서 읽음, llm = AI가 읽음, form = 전에 고친 같은 양식에서 배운 위치
const SOURCE = {
  rule: '청구서',
  llm: '청구서(AI가 읽음)',
  human: '직접 입력',
  merged: '청구서(AI 보조)',
  form: '청구서(전에 본 서식)'
};
const sourceText = s => s ? SOURCE[s] ?? (s.startsWith('human') ? '직접 입력' : s) : '—';
const LINE_EDIT = ['start', 'end', 'hours', 'counted_ratio', 'rate_factor', 'hours_counted', 'description'];
const ITEM_EDIT = ['kind', 'start', 'end', 'hours', 'percent', 'rate_factor', 'description'];
const TOTALS = ['laytime_start', 'laytime_end', 'used_h', 'allowance_h', 'over_h', 'billed_h', 'rate_per_day_cents', 'amount_cents'];
const toForm = (type, v, tz) => v == null ? '' : type === 'time' ? timeText(v, tz) : type === 'usd' ? (v / 100).toFixed(2) : String(v);
function fromForm(type, s) {
  if (type === 'time' || type === 'text' || type === 'kind') return s;
  if (s.trim() === '') return NaN; // 빈 칸은 서버가 bad value로 거절
  return type === 'usd' ? Math.round(Number(s) * 100) : Number(s);
}
function valText(field, v, tz) {
  if (v == null || v === '') return '—';
  if ((field === 'counted_ratio' || field === 'rate_factor') && typeof v === 'number') return `${v * 100}%`;
  if (field.endsWith('_h') && typeof v === 'number') return hoursText(v);
  if (Array.isArray(v)) return v.length ? v.map(reasonText).join(', ') : '—';
  if (typeof v === 'object') return [v.description, v.start && `${timeText(v.start, tz)}~`, v.hours != null && hoursText(v.hours)].filter(Boolean).join(' ');
  // 사람이 넣은 시각은 넣은 글자 그대로(틀린 형식도 브라우저가 멋대로 읽지 않게)
  if (TYPE[field] === 'time') return /\+09:00$/.test(v) ? timeText(v) : `${v} (입력)`;
  if (TYPE[field] === 'usd') return usd(v);
  return String(v);
}

// 청구서 합계 값 → 원문에서 찾을 글자들(앞의 것부터). 엔진이 합계 위치를 아직 주지 않아 글자로 찾는다(「자동으로 찾은 위치」).
// shortcut: 흔한 표기만 본다(2025-03-05 · 05.03.2025 · 05/03/2025 + 0448 · 04:48, 146,902.78, 2d 02h 22m · 50.3667). 엔진이 합계 근거 위치를 주면 그걸 쓴다
function totalSearch(field, v, tz = 'Asia/Seoul') {
  if (v == null || v === '') return [];
  if (TYPE[field] === 'usd') return [...new Set([(v / 100).toLocaleString('en-US', {
    minimumFractionDigits: 2,
    maximumFractionDigits: 2
  }), (v / 100).toFixed(2)])];
  if (TYPE[field] === 'time') {
    if (!/\+09:00$/.test(v)) return [String(v)]; // 사람이 넣은 글자는 그대로
    const p = Object.fromEntries(new Intl.DateTimeFormat('en-CA', {
      timeZone: tz,
      year: 'numeric',
      month: '2-digit',
      day: '2-digit',
      hour: '2-digit',
      minute: '2-digit',
      hourCycle: 'h23'
    }).formatToParts(new Date(v)).map(x => [x.type, x.value]));
    return [`${p.year}-${p.month}-${p.day}`, `${p.day}.${p.month}.${p.year}`, `${p.day}/${p.month}/${p.year}`].flatMap(d => [`${d} ${p.hour}${p.minute}`, `${d} ${p.hour}:${p.minute}`]);
  }
  if (typeof v !== 'number') return [String(v)];
  const m = Math.round(v * 60);
  const two = n => String(n).padStart(2, '0');
  return [...new Set([`${Math.floor(m / 1440)}d ${two(Math.floor(m % 1440 / 60))}h ${two(m % 60)}m`, String(v), v.toFixed(2)])];
}
const reEsc = s => s.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
/** 원문 글에서 finds 가운데 처음 맞는 글자가 든 줄. 다른 숫자에 붙은 것(2024 속 24)은 빼고, 못 찾으면 null */
function lineWith(text, finds) {
  for (const f of finds) {
    const hit = f && new RegExp(`(?<![\\d.,])${reEsc(f)}(?!\\d|[.,]\\d)`).exec(text);
    if (!hit) continue;
    const end = text.indexOf('\n', hit.index);
    return text.slice(text.lastIndexOf('\n', hit.index) + 1, end < 0 ? undefined : end).trim();
  }
  return null;
}

/** 시각 칸: KST, 항구가 다른 시간대면 아래에 현지 시각 */
const NEW = 'new';
const PAST_ACTION = {
  receive: '접수',
  hold: '보류',
  agree: '합의',
  pay: '지급 완료'
};
const CP = [['cp_form', 'C/P 양식'], ['laytime_terms', '정박시간 조건'], ['laytime_load_h', '선적 허용시간', 'h'], ['laytime_discharge_h', '양하 허용시간', 'h'], ['demurrage_rate_per_day', '체선료율', 'rate'], ['nor_notice_h', 'NOR 통지 후 기산', 'h'], ['bad_weather_half', '악천후 절반 산입', 'bool'], ['anchorage_to_berth_counts', '정박지 → 선석 이동 산입', 'bool'], ['berth_shift_counts', '선석 이동(Shifting) 산입', 'bool'], ['laytime_end_rule', '정박시간 종료']];
// 계약 값이 바뀐 칸을 보일 때만 쓰는 나머지 칸 이름(위 CP는 계약 조건 표에 늘 보이는 칸)
const CP_MORE = [['laytime_total_h', '합산 허용시간(가역)', 'h'], ['laytime_basis_note', '허용시간 근거'], ['weather_rule', '기상 조항'], ['bad_weather_counted', '기상 대기 산입 비율', 'pct'], ['bad_weather_at_berth', '접안 중 기상 중단에도 적용', 'bool'], ['half_rate_events', '반액 적용 사건'], ['currency', '통화'], ['laycan_from', 'Laycan 시작', 'time'], ['laycan_to', 'Laycan 끝', 'time'], ['load_laydays_from', '선적 정박 기산', 'time'], ['discharge_laydays_from', '양하 정박 기산', 'time']];
const cpField = key => [...CP, ...CP_MORE].find(([k]) => k === key) ?? [key, key];
const CP_CODE = {
  HOSES_OFF: '호스 분리 시',
  SHINC: 'SHINC(일요일 · 공휴일 포함)',
  SHEX: 'SHEX(일요일 · 공휴일 제외)',
  SHINC_NONREV: 'SHINC, 비가역(선적 · 양하 따로)',
  SHEX_NONREV: 'SHEX, 비가역(선적 · 양하 따로)',
  HALF: '악천후 절반 산입',
  FULL: '악천후 전부 산입',
  NONE: '악천후 산입 안 함'
};
const cpText = (v, f) => v == null ? '—' : f === 'h' ? `${v} h` : f === 'bool' ? v ? '예' : '아니오' : f === 'rate' ? `${usd(Math.round(v * 100))} /일` : f === 'pct' ? `${Math.round(v * 100)}%` : f === 'time' ? timeText(v).slice(0, 10) : Array.isArray(v) ? v.join(', ') || '—' : CP_CODE[v] ?? String(v);
const withReason = (e, reason) => reason ? {
  ...e,
  reason
} : e;
const sets = (op, id) => (changed, reason) => changed.map(c => withReason({
  op,
  ...(id ? {
    id
  } : {}),
  field: c.field,
  from: c.from,
  to: c.to
}, reason));
const adds = (op, id) => (changed, reason) => [withReason({
  op,
  to: {
    id,
    ...Object.fromEntries(changed.map(c => [c.field, c.to]))
  }
}, reason)];
const nextId = (rows, p) => `${p}${Math.max(0, ...rows.filter(r => r.id.startsWith(p)).map(r => Number(r.id.slice(p.length)) || 0)) + 1}`;
// 청구 ↔ SOF · 계약 연결(서버 CLAIM-19): 상태 · 근거 문구와 바꾸기 요청
const PAIR_STATUS = {
  MATCHED: ['자동 연결', 'ok'],
  MANUAL: ['직접 연결', 'live'],
  UNMATCHED: ['연결 안 됨', 'warn']
};
const PAIR_REASON = {
  'one contract deal of the vessel within laycan ±7 days': '같은 배의 계약 중 기산 시각이 laycan ±7일 안인 것이 하나',
  'cp terms adopted after contract review': '계약 검토가 끝나 그 조건을 씀',
  'cp terms changed after contract review': '계약 담당이 계약 값을 고쳐 다시 계산함',
  'cp terms refreshed': '지금 계약 값으로 다시 계산함'
};
const pairReasonText = basis => (basis?.reasons ?? []).map(r => PAIR_REASON[r] ?? r).join(' · ');
/** 고른 SOF · 계약 거래 → PUT 본문. 지금 연결과 같으면 그 칸은 null(서버가 그대로 둠), 둘 다 같으면 null */
const pairingRequest = (current, pick) => {
  const sof = pick.sof != null && pick.sof !== current?.sofDocumentId ? pick.sof : null;
  const deal = pick.deal != null && pick.deal !== current?.contractDealId ? pick.deal : null;
  return sof == null && deal == null ? null : {
    sofDocumentId: sof,
    contractDealId: deal
  };
};
// 연결 창 「추천 근거」: 후보마다 [이름, 맞음(true · false · 모르면 null), 짧은 설명]. 앞의 둘(기간 · 체선료율)만 청구서와 맞춰 보는 칸이다
const dayOf = iso => iso ? timeText(iso).slice(0, 10) : '—';
const dealChecks = (c, inv) => [['기간', inv?.laytimeStart ? Boolean(c.startInLaycan) : null, `청구 기산 ${inv?.laytimeStart ? timeText(inv.laytimeStart) : '모름'} · laycan ${dayOf(c.laycanFrom)} ~ ${dayOf(c.laycanTo)}(±7일)`], ['체선료율', c.rateCents != null && inv?.rateCents != null ? c.rateCents === inv.rateCents : null, `청구서 ${usd(inv?.rateCents)} /일 · 계약 ${usd(c.rateCents)} /일`], ['계약 검토', c.termsState === 'ok' ? true : c.termsState ? false : null, c.termsState === 'ok' ? '계약 담당 검토 끝남' : c.termsState === 'review' ? `계약 담당이 아직 ${c.reviewLeft}개 항목 검토 중` : '계약 조건 값이 아직 없음'], ['양식 · 선주', null, `${c.cpForm ?? '양식 모름'} · ${c.owner ?? '선주 모름'}`]];
/** 맞춰 본 칸이 하나도 어긋나지 않고 맞는 칸이 가장 많은 후보 하나(같은 점수가 둘 이상이면 고르지 않음) */
const bestDeal = (cands, inv) => {
  const scored = cands.map(c => {
    const ch = dealChecks(c, inv);
    return {
      c,
      bad: ch.slice(0, 2).some(([, ok]) => ok === false),
      good: ch.slice(0, 2).filter(([, ok]) => ok).length + (ch[2][1] ? 0.5 : 0)
    };
  }).filter(o => !o.bad && o.good >= 1);
  const top = Math.max(...scored.map(o => o.good));
  const best = scored.filter(o => o.good === top);
  return best.length === 1 ? best[0].c.dealId : null;
};
const dealLine = (checks, best) => {
  const [period, rate, review] = checks;
  const same = [period, rate].filter(([, ok]) => ok).map(([n]) => n);
  const diff = [period, rate].filter(([, ok]) => ok === false).map(([n]) => n === '기간' ? '기간 밖' : `${n} 다름`);
  const parts = [...(same.length ? [`${same.join(' · ')}이 청구서와 맞음`] : []), ...diff, ...(review[1] === false ? [review[2]] : [])];
  return `${best ? '추천 — ' : ''}${parts.join(', ') || '청구서와 맞춰 볼 값이 없음'}`;
};
// SOF는 아직 내용(시각)을 청구서와 맞춰 보지 않는다: 받은 시각 · 지금 계산에 쓰는지만 보이고, 가장 최근에 받은 것을 추천한다
const sofChecks = (s, cur) => [['받은 시각', null, s.receivedAt ? timeText(s.receivedAt) : '모름'], ['쓰임', null, cur?.sofDocumentId === s.documentId ? '지금 청구 계산에 쓰는 SOF' : '앞서 받은 SOF(지금 계산에는 안 씀)']];
const bestSof = cands => cands.length ? [...cands].sort((a, b) => String(b.receivedAt ?? '').localeCompare(String(a.receivedAt ?? '')) || b.documentId - a.documentId)[0].documentId : null;
const sofLine = (cands, best) => cands.length < 2 ? '이 청구의 SOF는 이것 하나' : best ? '추천 — 가장 최근에 받은 SOF' : '앞서 받은 SOF';
export { PAIR_STATUS };
export { dealChecks, bestDeal, dealLine, sofChecks, bestSof, sofLine };
export { pairReasonText };
export { pairingRequest };
export { esc };
export { md };
export { FIELD };
export { TYPE };
export { OPTIONS };
export { OP };
export { SOURCE };
export { sourceText };
export { LINE_EDIT };
export { ITEM_EDIT };
export { TOTALS };
export { toForm };
export { fromForm };
export { valText };
export { totalSearch };
export { lineWith };
export { NEW };
export { PAST_ACTION };
export { CP };
export { CP_CODE };
export { cpText };
export { cpField };
export { withReason };
export { sets };
export { adds };
export { nextId };
