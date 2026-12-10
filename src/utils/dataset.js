// 선석 · 부두 · 화물 이름과 분류 도우미.
export function pierOf(id) {
  if (id.startsWith('BUOY')) return 'BUOY';
  if (id.startsWith('GAS')) return 'GAS';
  return id.split('-')[0];
}
export const pierName = p => p === 'BUOY' ? '부이' : p === 'GAS' ? '가스부두' : `${p}부두`;
export function berthName(id) {
  if (id.startsWith('BUOY')) return `${id.slice(4)}번 부이`;
  if (id.startsWith('GAS')) return `가스부두 ${id.slice(3)}`;
  return id.includes('-') ? `${pierOf(id)}부두 ${id}` : `${id}부두`;
}
export const berthCode = id => id.startsWith('BUOY') ? `B${id.slice(4)}` : id.startsWith('GAS') ? `G${id.slice(3)}` : id;
// 11-25 화면에 보이는 선석 이름(풀어 쓴 것): 2-1 → SK2부두 1번, 3 → SK3부두, BUOY2 → 부이 2번, GAS1 → 가스부두 1번
export const berthLabel = id => {
  if (id.startsWith('BUOY')) return `부이 ${id.slice(4)}번`;
  if (id.startsWith('GAS')) return `가스부두 ${id.slice(3)}번`;
  const [pier, n] = id.split('-');
  return n ? `${pier}부두 ${Number(n)}번` : `${pier}부두`;
};

// 부두 머리줄 아래 선석 줄: 「3부두 1번」 → 「1번 선석」(부이는 「9번 부이」). 이름이 부두 이름으로 시작하지 않으면 그대로
export const berthRowLabel = b => {
  const full = b.label ?? b.code;
  const rest = b.pierName && full.startsWith(`${b.pierName} `) ? full.slice(b.pierName.length + 1) : '';
  return /^\d+번$/.test(rest) ? `${rest} ${b.pier === 'BUOY' ? '부이' : '선석'}` : full;
};

// ── 화물·방향 ─────────────────────────────────────────────────────────
export const CARGO = {
  FO: '연료유',
  DSL: '경유',
  'R-G': '휘발유',
  SULF: '유황',
  YUBASE: '윤활기유',
  JET: '항공유',
  MDO: '선박용 경유',
  AROMA: '방향족',
  KERO: '등유',
  ASPH: '아스팔트',
  SLO: '슬롭유',
  CRUDE: '원유',
  PROPYLENE: '프로필렌',
  TOL: '톨루엔',
  NAPH: '나프타',
  PX: '파라자일렌',
  SRFO: '저유황 연료유',
  BENZENE: '벤젠',
  XYL: '자일렌',
  SM: '스티렌',
  ETHYLENE: '에틸렌',
  '1.3 BD': '부타디엔',
  'BT-MIX': 'BT 혼합',
  BBR: 'BBR',
  'O-1': 'O-1',
  'C-HX': '사이클로헥산'
};
export const cargoName = g => CARGO[g] ?? g;
// biz: IM 수입 · EX 수출 · DI 국내 입고 · DO 국내 출고. 탱크 기준으로는 IM·DI가 들어오고(양하) EX·DO가 나간다(선적).
export const BIZ = {
  IM: '수입',
  EX: '수출',
  DI: '국내 입고',
  DO: '국내 출고'
};
export const isIn = biz => biz === 'IM' || biz === 'DI';

export const vesselIdOf = v => `${v.call_sign}-${v.entry_year}-${v.voyage}-${v.stay_seq}`;

// 탱크 1개 용량(톤): 60만 배럴 ÷ 7.33 배럴/톤 (엔진 params.tank 기본값). 확정 전 메일 예시(mailSample.js)가 쓴다
export const TANK_TON = Math.round(600000 / 7.33);
