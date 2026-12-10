import { fmt, fmtDur, money, toMin } from "./time.js";
export const SEV = {
  HIGH: {
    tone: 'high',
    text: '높음'
  },
  MEDIUM: {
    tone: 'mid',
    text: '중간'
  },
  LOW: {
    tone: 'low',
    text: '낮음'
  }
};
export const KIND = {
  WORK_GAP: '연속 접안',
  WEATHER: '기상',
  TANK: '탱크 재고',
  LAYTIME: '체선 임박',
  RATE_BASIS: '하역 속도 근거',
  BERTH_FIT: '부두 한도',
  DELAY: '지연 시 조건 위반'
};
/**
 * 리스크 모델의 평가 범위 안내 중 보일 것. 팀 합의로 하역 속도 근거(RATE_BASIS) 리스크는 보지 않으므로(서버 ADR 0046)
 * 늘 붙는 「rates가 없어 RATE_BASIS를 보지 않았습니다」는 뺀다. 서버도 내보낼 때 빼며, 이것은 예전 응답 · 로컬 검수 경로 대비다.
 */
export const shownRiskNotes = notes => (notes ?? []).filter(note => !String(note).includes('RATE_BASIS를 보지 않았습니다'));
/** 확정 전에 확인할 리스크 심각도. 낮음은 목록에만 둔다 */
export const CHECK_SEV = ['HIGH', 'MEDIUM'];
const t = iso => fmt(toMin(iso));
const perHour = r => r.cost_per_hour ? ` · 시간당 ${money(Math.round(r.cost_per_hour.amount * 100))}` : '';
// 12-10 엔진 지연 리스크의 가정(late_h: 도착 지연 시간, slow: 하역 시간 배수)을 문장으로. 「12h 늦으면」이 「12시까지 못 오면」으로 읽혀서
const delayIf = e => `도착이 ${e.late_h}시간 늦${e.slow && e.slow !== 1 ? `고 하역이 ${e.slow}배 오래 걸리` : ''}면`;
/** 지연 리스크 상세 칸의 계산 가정. 엔진 원문(title)은 선박 ID가 그대로라 보여 주지 않는다 */
export const delayAssumption = e => `계산 가정: 도착 예정(ETA) ${e.late_h}시간 지연${e.slow && e.slow !== 1 ? `, 하역 시간 ${e.slow}배` : ''}`;

/** 리스크 한 줄. name(vid) → 선박명.
 *  12-08 엔진이 같은 구간 · 같은 내용으로 걸린 배들을 한 건으로 묶어 준다(evidence.vessels = 배마다 {vessel_id, berth}). 그때는 배 목록을 적는다 */
export function riskLabel(r, name) {
  const e = r.evidence ?? {};
  const [a, b] = (r.vessel_ids ?? []).map(name);
  const ships = e.vessels ? e.vessels.map(v => `${v.berth} ${name(v.vessel_id)}`).join(', ') : `${r.berth} ${a}`;
  const names = e.vessels ? e.vessels.map(v => name(v.vessel_id)).join(', ') : a;
  const delay = {
    TANK: () => `${r.tank} 재고가 ${e.side === 'SHORT' ? '하한 아래로 내려감' : '상한 위로 올라감'} (${t(r.start)}~)`,
    REQUIREMENT: () => `${e.requirement} ${e.amount?.toLocaleString()}t 부족`,
    FIX: () => `고정 선박 ${e.fixed_vessel_id ? name(e.fixed_vessel_id) : b ?? ''} 접안이 ${fmtDur(Math.round(e.amount * 60))} 밀림`
  };
  switch (r.kind) {
    case 'WORK_GAP':
      return `${r.berth} ${e.ships}척 연속 접안 (${a} → … → ${name(r.vessel_ids.at(-1))})${perHour(r)}`;
    case 'WEATHER':
      if (e.margin_ms == null) return `${r.berth} ${a} 접안 중 ${(e.causes ?? []).join(', ')} ${Number(e.max_wind_ms).toFixed(1)}m/s (${t(r.start)}~)`; // 12-03 전 것은 원인 목록
      // 배 접안 중 최대 풍속의 하역 중단 풍속까지 여유(σ, 서버 ADR 0042). 묶인 건은 바람 · 시각 먼저, 배 목록 뒤
      return e.vessels ? `${t(r.start)}~ 최대 ${e.max_wind_ms}m/s, 하역 중단 ${e.stop_ms}m/s까지 여유 ${e.margin_ms}m/s: ${ships}` : `${ships} 접안 중 최대 ${e.max_wind_ms}m/s, 하역 중단 ${e.stop_ms}m/s까지 여유 ${e.margin_ms}m/s (${t(r.start)}~)`;
    case 'TANK':
      return e.gap_pct != null ? `${r.tank} ${e.side === 'SHORT' ? '최저' : '최고'} ${e.worst_pct}%, ${e.gap_pct < 0 ? `마지노선 ${e.limit_pct}% 벗어남` : `마지노선 ${e.limit_pct}%까지 ${e.gap_pct}%p`} (${t(r.start)}~)` : `${r.tank} ${e.side === 'SHORT' ? '하한' : '상한'} ${r.severity === 'HIGH' ? '벗어남' : '근접'} (${t(r.start)}~)`;
    case 'LAYTIME':
      return `체선 임박 · ${names} 정박시간 여유 ${e.slack_h}h${perHour(r)}`;
    case 'DELAY':
      return `${names}${e.vessels ? ' 중 한 척이라도' : ''} ${delayIf(e)} ${delay[e.condition]?.() ?? '조건 위반'}`;
    case 'RATE_BASIS':
      return `${ships} 하역 속도 다른 배 평균 (${e.samples}건)`;
    default:
      return (r.vessel_ids ?? []).reduce((s, id) => s.replaceAll(id, name(id)), r.title);
  }
}

/** 누르면 간트에서 짚을 배: 연속 접안은 처음 밀리는 둘째 배 */
export const riskShip = r => (r.kind === 'WORK_GAP' ? r.vessel_ids?.[1] : r.vessel_ids?.[0]) ?? null;

/** 화면 순서: 심각도 → 지연 시 조건 위반 먼저 → 응답 순서(시작 시각) */
const RANK = {
  HIGH: 0,
  MEDIUM: 1,
  LOW: 2
};
export const sortRisks = list => [...list].sort((x, y) => RANK[x.severity] - RANK[y.severity] || (x.kind === 'DELAY' ? 0 : 1) - (y.kind === 'DELAY' ? 0 : 1));
export const checkRisks = data => sortRisks((data?.risks ?? []).filter(r => CHECK_SEV.includes(r.severity)));

// 12-04 엔진은 탱크 안전 범위를 먼저 지키려 하고, 지킬 방법이 없을 때만 넘는 양을 가장 적게 하는 안을 낸다(소프트 모드).
//   그래서 계획 재고가 안전 범위를 벗어난 후보는 「지킬 방법이 없어 최소한으로 넘긴 안」이다. 벗어난 탱크 이름을 준다.
export const TANK_SOFT_NOTE = '안전 범위를 지킬 방법이 없어 최소한으로 넘기는 안';
//   12-07 서버 모드는 엔진이 배치로 줄이려 한 부족 · 초과량(short_t · over_t)으로 고른다. 계획 기간 끝처럼 배치로 손쓸 수 없는 구간은
//   곡선이 범위를 벗어나도 0이라, 곡선만 보면 모든 후보에 붙던 것. 그 값이 없는 예전 결과(시연 엔진 결과)만 곡선으로 본다.
const isCurveOutside = t => t.levels_t?.some(lv => t.safe_min_t != null && lv < t.safe_min_t - 1 || t.safe_max_t != null && lv > t.safe_max_t + 1);
export function tanksOverSafe(sim) {
  return (sim?.tanks ?? []).filter(t => t.short_t != null || t.over_t != null ? t.short_t > 0 || t.over_t > 0 : isCurveOutside(t)).map(t => t.tank);
}
const hasEngineAmounts = t => t.short_t != null || t.over_t != null;
const tonText = n => `${Math.round(n).toLocaleString('ko-KR')}t`;
/** 후보 비교 칩: 안전 재고 부족(하한 아래) · 초과(상한 위)로 나눠 탱크마다 「원유 22,020t 부족」 꼴. 엔진 값이 없으면 곡선으로 방향만 */
export function tankSoftSides(sim) {
  const short = [], over = [];
  for (const t of sim?.tanks ?? []) {
    if (hasEngineAmounts(t)) {
      if (t.short_t > 0) short.push(`${t.tank} ${tonText(t.short_t)} 부족`);
      if (t.over_t > 0) over.push(`${t.tank} ${tonText(t.over_t)} 초과`);
    } else {
      if (t.safe_min_t != null && t.levels_t?.some(lv => lv < t.safe_min_t - 1)) short.push(`${t.tank} 하한 아래`);
      if (t.safe_max_t != null && t.levels_t?.some(lv => lv > t.safe_max_t + 1)) over.push(`${t.tank} 상한 위`);
    }
  }
  return { short, over };
}
