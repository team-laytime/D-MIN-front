import { BASE, get, patch, post, put, del, listAll, readCookie } from "./client.js";
import { setTimeBase, toIso, toMin } from "../utils/time.js";
import { BIZ, berthCode, berthName, cargoName, isIn, pierName } from "../utils/dataset.js";
import { BASE_PRESET, C_PRESET } from "../utils/presets.js";
const num = x => x == null || x === '' ? null : Number(x);
/** '+09:00' ISO → 'YYYY-MM-DD HH:MM'(KST, 화면 기준 시각 글자) */
export const kstText = iso => Number.isFinite(Date.parse(iso)) ? new Date(Date.parse(iso) + 9 * 3600e3).toISOString().slice(0, 16).replace('T', ' ') : '';
/** 'YYYY-MM-DD HH:MM'(KST) → '+09:00' ISO (서버는 오프셋 없는 시각을 받지 않는다) */
export const kstIso = text => `${text.replace(' ', 'T')}:00+09:00`;
const SIZE_KO = {
  SMALL: '소형',
  LARGE: '대형',
  VERY_LARGE: '초대형'
};

// ── 기준 시각 고르기 ───────────────────────────────────────────────────
/** 화면 데이터 목록(예전 public/data/index.json 모양). id는 서버 데이터 id(문자열) */
export async function loadServerIndex(signal, onDefaultDataset) {
  const {
    items
  } = await get('/datasets', {
    signal
  });
  const initial = items.at(-1);
  if (!signal?.aborted && initial?.defaultStart) {
    onDefaultDataset?.({
      id: String(initial.id),
      label: initial.name,
      days: initial.days ?? 3,
      default_start: kstText(initial.defaultStart)
    });
  }
  return Promise.all(items.map(async d => {
    const s = await get(`/datasets/${d.id}/snapshots`, {
      signal
    });
    return {
      id: String(d.id),
      label: d.name,
      kind: 'year',
      days: s.days ?? d.days ?? 3,
      source: d.sourceType,
      range: s.range,
      default_start: kstText(s.defaultStart ?? d.defaultStart),
      shortcuts: (s.shortcuts ?? []).map(kstText),
      overlaps: (s.overlaps ?? []).map(o => ({
        berth: o.berth,
        start: kstText(o.start),
        end: kstText(o.end)
      }))
    };
  }));
}

/**
 * 화면 시나리오 id('<데이터 id>@<YYYY-MM-DD HH:MM>')의 계획 입력을 연다. 같은 데이터 · 기준 시각 · 기간의 입력이 있으면 가장 최근 것을 다시 쓰고
 * (시연 요청 메일 · 고친 계획 조건 · 계산이 이어짐), 없으면 만든다. 그 입력을 지금 계획에 쓰는 입력으로 바꾼다.
 */
export async function findPlanInput(scenarioId, days, signal) {
  const [datasetId, start] = scenarioId.split('@');
  const at = Date.parse(kstIso(start));
  return (await listAll('/plan-inputs', {
    query: {
      datasetId
    },
    signal
  })).filter(p => Date.parse(p.at) === at && p.days === days).sort((a, b) => b.id - a.id)[0];
}

export async function findOrCreatePlanInput(scenarioId, days, signal) {
  const existing = await findPlanInput(scenarioId, days, signal);
  if (existing) return existing;
  const [datasetId, start] = scenarioId.split('@');
  return post('/plan-inputs/from-snapshot', {
    datasetId: Number(datasetId),
    at: kstIso(start),
    days
  }, {
    idempotencyKey: true,
    signal
  });
}

export const selectPlanInput = (planInputId, signal) => put('/plan-inputs/current', { planInputId }, { signal });

const snapshotPreview = (preview, includeTanks, signal) => get('/plan-inputs/snapshot-preview', {
  query: { ...preview, includeTanks },
  signal
});

export async function loadPreviewScen(scenarioId, days, datasetLabel, signal) {
  const [datasetId, start] = scenarioId.split('@');
  const preview = { datasetId: Number(datasetId), at: kstIso(start), days };
  const [{ payload, conditions }, berthRef] = await Promise.all([
    snapshotPreview(preview, false, signal),
    get('/berths', { signal }).catch(() => ({ items: [] }))
  ]);
  const scen = toServerScen(preview, { scenarioId, datasetLabel, includeTanks: false, signal },
    payload, conditions, berthRef, {}, {});
  return { ...scen, server: null, preview };
}

// ── 계획 조건(scen) ────────────────────────────────────────────────────
const nested = dotted => {
  const out = {};
  for (const [path, value] of Object.entries(dotted ?? {})) {
    const keys = path.split('.');
    let o = out;
    for (const k of keys.slice(0, -1)) o = o[k] ??= {};
    o[keys.at(-1)] = typeof value === 'string' && value !== '' && !Number.isNaN(Number(value)) ? Number(value) : value;
  }
  return out;
};

/** 서버 요청 메일의 바꿀 조건 → 화면 change (lib/incidents.js applyChange · changeText가 읽는 모양) */
function toChange(c) {
  if (!c) return null;
  if (c.type === 'ETA') return {
    type: 'eta',
    vid: c.vesselId,
    from: toMin(c.from),
    to: toMin(c.to)
  };
  if (c.type === 'BLOCK') return {
    type: 'block',
    block: {
      berths: c.berths ?? [],
      start: toMin(c.start),
      end: toMin(c.end),
      kind: c.kind
    }
  };
  if (c.type === 'FIX') return {
    type: 'fix',
    vid: c.vesselId,
    bid: c.berth,
    etb: toMin(c.etb)
  };
  if (c.type === 'PARAM') return {
    type: 'param',
    path: c.path.split('.'),
    to: num(c.value) ?? c.value,
    label: c.label,
    unit: c.unit ?? ''
  };
  return null;
}
export const incidentStatus = {
  NEW: null,
  READ: 'read',
  APPLIED: 'applied',
  DISMISSED: 'dismissed'
};
const toIncident = i => {
  const change = toChange(i.change);
  return {
    id: String(i.id),
    serverId: i.id,
    kind: i.kindLabel ?? i.kind,
    from: i.sender?.name ?? '',
    fromAddr: i.sender?.address ?? '',
    at: toMin(i.receivedAt),
    title: i.subject,
    body: i.body,
    change,
    block: change?.type === 'block' ? change.block : undefined,
    changeText: i.changeText,
    status: incidentStatus[i.status] ?? null,
    decisionId: i.decisionId,
    appliedVersion: i.appliedVersion ?? null
  };
};

/** 서버 배 → 예전 엔진 요청의 배 모양(snake_case). 화면 일부(선박 카드 · 계획 조건 표)가 이 원본을 읽는다 */
const toRawVessel = (v, existing) => {
  const [callSign, entryYear, voyage, staySeq] = v.vesselId.split('-');
  const c = v.contract ?? {};
  return {
    call_sign: callSign,
    entry_year: entryYear,
    voyage,
    stay_seq: staySeq,
    multi_berth: v.multiBerth,
    eta: v.eta,
    berthed: existing?.etb ?? null,
    unberthed: existing?.etu ?? null,
    actual_berth: existing?.berth ?? null,
    biz: v.biz,
    qty: num(v.qtyTons),
    dwt: num(v.dwtTons),
    grt: num(v.grtTons),
    draft: num(v.draftMeters),
    loa: num(v.loaMeters),
    cargo_group: v.cargoGroup,
    product_class: v.productClass,
    vessel_type: v.vesselType,
    ship_class: v.shipClass,
    work_hours: num(v.workHours),
    laytime_h: c.laytimeMinutes != null ? c.laytimeMinutes / 60 : null,
    demurrage_rate: {
      amount: (c.demurrageRateCentsPerDay ?? 0) / 100,
      currency: 'USD'
    },
    laycan_from: c.laycanFrom ?? null,
    laycan_to: c.laycanTo ?? null,
    nor_tender: c.norTenderAt ?? null,
    cfr: c.cfr,
    notice_hours: c.noticeHours ?? null,
    weather_deduct_pct: c.weatherDeductPct ?? null,
    rate_t_per_h: Object.fromEntries(Object.entries(v.ratesTonsPerHour ?? {}).map(([b, r]) => [b, Number(r)]))
  };
};

/**
 * 계획 입력 → 화면 시나리오. 예전 buildScen과 같은 칸 이름이다.
 * server = {planInputId, version, datasetId}: 고치기(PATCH)와 계산(POST /runs)에 쓴다.
 */
export async function loadServerScen(pi, {
  scenarioId,
  datasetLabel,
  includeTanks = true,
  signal
} = {}) {
  const [payload, cond, berthRef, incidents, requirements] = await Promise.all([get(`/plan-inputs/${pi.id}/payload`, {
    signal
  }), get(`/plan-inputs/${pi.id}/operating-conditions`, {
    query: includeTanks ? undefined : { includeTanks: false },
    signal
  }), get('/berths', {
    signal
  }).catch(() => ({
    items: []
  })), get('/incidents', {
    query: {
      planInputId: pi.id
    },
    signal
  }).catch(() => ({
    items: []
  })), get(`/plan-inputs/${pi.id}/requirements`, {
    signal
  }).catch(() => ({
    items: []
  }))]);
  return toServerScen(pi, { scenarioId, datasetLabel, includeTanks, signal }, payload, cond, berthRef, incidents, requirements);
}

function toServerScen(pi, { scenarioId, datasetLabel, includeTanks, signal }, payload, cond, berthRef, incidents, requirements) {
  // 12-05 응답이 온 뒤 취소됐으면(그 사이 다른 기준 시각을 엶) 화면 기준 시간을 바꾸지 않는다
  if (signal?.aborted) throw new DOMException('취소됨', 'AbortError');
  setTimeBase(pi.at);
  const t0 = toMin(pi.at);
  const end = toMin(payload.windowEnd);
  const refBerth = Object.fromEntries((berthRef.items ?? []).map(b => [b.code, b]));
  const berths = payload.berths.map(b => {
    const ref = refBerth[b.code] ?? {};
    const pos = b.position ?? ref.position,
      moor = b.moor ?? ref.moor;
    return {
      id: b.code,
      name: berthName(b.code),
      code: berthCode(b.code),
      label: b.label ?? ref.label ?? berthName(b.code),
      pier: b.pier,
      pierName: b.pierName ?? pierName(b.pier),
      maxDwt: b.maxDwtTons,
      maxDraft: num(b.maxDraftMeters),
      maxLoa: num(b.maxLoaMeters),
      minLoa: num(b.minLoaMeters),
      size: SIZE_KO[b.sizeClass] ?? b.sizeClass,
      products: (b.productGroups ?? []).map(p => p.name ?? cargoName(p.code)),
      pos: pos ? [num(pos.lat), num(pos.lon)] : null,
      moor: moor ? [num(moor.lat), num(moor.lon)] : null,
      approxPos: Boolean(b.approxPosition ?? ref.approxPosition)
    };
  });
  const existingBy = Object.fromEntries((payload.existingPlan ?? []).map(p => [p.vesselId, p]));
  const vessels = payload.vessels.map(v => {
    const rates = Object.fromEntries(Object.entries(v.ratesTonsPerHour ?? {}).map(([b, r]) => [b, Number(r)]));
    const c = v.contract ?? {};
    const ex = existingBy[v.vesselId];
    const seq = Number(v.staySeq ?? v.vesselId.split('-').at(-1));
    const name = v.name ?? v.callSign;
    return {
      id: v.vesselId,
      name,
      shipName: v.name ?? null,
      nameEn: v.nameEn ?? null,
      flag: v.flag ?? null,
      web: v.web ?? null,
      usualBerths: v.usualBerths?.length ? v.usualBerths.join(', ') : null,
      callSign: v.callSign,
      voyage: v.voyage,
      cls: v.shipClass,
      vtype: v.vesselType,
      cargo: v.cargoGroup,
      product: v.productName ?? cargoName(v.cargoGroup),
      material: v.materialCode ?? null,
      biz: v.biz,
      dir: BIZ[v.biz] ?? v.biz,
      in: isIn(v.biz),
      dwt: num(v.dwtTons),
      grt: num(v.grtTons),
      draft: num(v.draftMeters),
      loa: num(v.loaMeters),
      ton: num(v.qtyTons),
      workHours: num(v.workHours),
      tank: v.tankGroup,
      eta: toMin(v.eta),
      etaChanged: Boolean(v.etaChanged),
      nor: toMin(c.norTenderAt),
      laycan: c.laycanFrom ? {
        from: toMin(c.laycanFrom),
        to: toMin(c.laycanTo),
        case: c.laycanCase ?? null
      } : null,
      contract: {
        laytimeH: c.laytimeMinutes != null ? c.laytimeMinutes / 60 : null,
        rateUsd: (c.demurrageRateCentsPerDay ?? 0) / 100,
        noticeH: c.noticeHours ?? 6,
        weatherPct: c.weatherDeductPct ?? 50,
        cfr: c.cfr,
        source: c.source ?? null
      },
      rates,
      compat: Object.keys(rates),
      actual: ex ? {
        bid: ex.berth,
        etb: toMin(ex.etb),
        etu: toMin(ex.etu)
      } : null,
      fullName: `${name} ${Number(v.voyage)}항차${seq > 1 ? ` (${seq}번째 접안)` : ''}`
    };
  }).sort((a, b) => a.eta - b.eta);
  const tanks = (cond.tanks ?? []).map(t => ({
    name: t.tank,
    count: t.tanks ?? null,
    cap: t.capacityTons ?? null,
    start: t.currentTons ?? null,
    weeks: (t.weeks ?? []).map(w => ({
      from: toMin(`${w.from}T00:00:00+09:00`),
      rate: num(w.rateTonsPerHour)
    })),
    base: t.baseline ? {
      start: toMin(t.baseline.startAt),
      step: t.baseline.stepMinutes,
      lv: t.baseline.levelsTons
    } : null
  }));
  const np = cond.nightPilot ?? {};
  const label = `${kstText(pi.at)} 현재, ${pi.days * 24}시간 계획`;
  return {
    id: scenarioId,
    name: label,
    summary: datasetLabel ?? '',
    bundle: datasetLabel ?? '',
    start: kstText(pi.at),
    days: pi.days,
    builtAt: kstText(pi.updatedAt ?? pi.createdAt),
    nameByCall: Object.fromEntries(payload.vessels.filter(v => v.name).map(v => [v.callSign, v.name])),
    meta: {},
    berths,
    vessels,
    wind: (cond.wind ?? []).map(w => ({
      t: toMin(w.time),
      ms: num(w.windMs),
      thunder: w.thunder,
      typhoon: w.typhoon
    })),
    occupied: (cond.occupied ?? []).map(o => ({
      bid: o.berth,
      name: o.name,
      product: o.productName,
      dir: o.bizName,
      etb: toMin(o.etb),
      etu: toMin(o.etu)
    })).sort((a, b) => a.etu - b.etu),
    existing: {
      id: 'existing',
      label: '기존 계획',
      preset: null,
      tanks: [],
      placements: (payload.existingPlan ?? []).map(p => ({
        vid: p.vesselId,
        bid: p.berth,
        eta: vessels.find(v => v.id === p.vesselId)?.eta ?? null,
        etb: toMin(p.etb),
        etu: toMin(p.etu),
        dem: {
          cents: 0
        }
      })).sort((a, b) => a.etb - b.etb)
    },
    window: {
      start: t0,
      end
    },
    tanks,
    tanksBasis: cond.tanksBasis ?? null,
    tanksReady: includeTanks || cond.tanksBasis != null,
    nightPilot: {
      grt_always: np.grtAlways,
      grt_min: np.grtMin,
      draft_min: num(np.draftMin),
      grt_pob_2h: np.grtPob2h,
      pob_before_sunset_small_h: num(np.pobBeforeSunsetSmallH),
      pob_before_sunset_large_h: num(np.pobBeforeSunsetLargeH),
      night_start: np.nightStart,
      release: np.release
    },
    windDefault: null,
    shiftDefault: null,
    presets: [BASE_PRESET, BASE_PRESET, C_PRESET],
    engineReady: false,
    // 하역 속도(갈 수 있는 부두)는 서버가 이 입력의 첫 실행 RATES 단계에서 받는다. 실행 전에는 비어 있다(INPUT-06)
    ratesReady: vessels.some(v => v.compat.length > 0),
    blocks: (payload.blocks ?? []).map(b => ({
      id: `srv-block-${b.id}`,
      serverId: b.id,
      berths: b.berths?.length ? b.berths : null,
      kind: b.kind,
      start: toMin(b.start),
      end: toMin(b.end),
      incId: b.incidentId != null ? String(b.incidentId) : undefined,
      source: b.incidentId != null ? '조건 변경 요청' : '계획 입력'
    })),
    fixes: (payload.fixes ?? []).map(f => ({
      vid: f.vesselId,
      bid: f.berth,
      etb: toMin(f.etb),
      incId: f.incidentId != null ? String(f.incidentId) : undefined,
      source: '계획 입력'
    })),
    params: nested(payload.params),
    incidents: (incidents.items ?? []).map(toIncident).sort((a, b) => a.at - b.at),
    // 예전 엔진 요청 모양(일부 화면 · 유사 사례 규칙이 기준 시각 · 기간 · 긴급 조건 · 배 원본을 읽는다)
    request: {
      start: pi.at,
      params: {
        horizon: {
          days: pi.days
        }
      },
      requirements: (requirements.items ?? payload.requirements ?? []).map(r => ({
        kind: r.kind,
        at: r.at,
        material_codes: r.materialCodes,
        cargo_groups: r.cargoGroups,
        min_qty: num(r.minQty),
        bbl_per_ton: num(r.bblPerTon),
        label: r.label
      })),
      vessels: payload.vessels.map(v => toRawVessel(v, existingBy[v.vesselId])),
      production_plan: [],
      tank_settings: []
    },
    server: {
      planInputId: pi.id,
      version: payload.version ?? pi.version,
      datasetId: pi.datasetId
    }
  };
}

/** 준비된 하역 속도만 받는다. 이전 서버는 입력 원본에만 하역 속도가 있다. */
export async function loadRates(planInputId, signal) {
  const numericRates = rates => Object.fromEntries(Object.entries(rates).map(([berth, rate]) => [berth, Number(rate)]));
  try {
    const { ready, rates } = await get(`/plan-inputs/${planInputId}/handling-rates`, { signal });
    return { ready, rates: Object.fromEntries(Object.entries(rates).map(([vessel, byBerth]) => [vessel, numericRates(byBerth)])) };
  } catch (error) {
    if (error.status !== 404) throw error;
    const payload = await get(`/plan-inputs/${planInputId}/payload`, { signal });
    const rates = Object.fromEntries(payload.vessels.map(v => [v.vesselId, numericRates(v.ratesTonsPerHour ?? {})]));
    return { ready: Object.values(rates).some(byBerth => Object.keys(byBerth).length > 0), rates, legacy: true };
  }
}

/** 시나리오에 하역 속도를 넣는다(배 rates · compat, 엔진 요청 모양 rate_t_per_h). 다른 칸은 그대로 */
export function withRates(scen, ratesBy) {
  if (!scen) return scen;
  const vessels = scen.vessels.map(v => ratesBy[v.id] ? {
    ...v,
    rates: ratesBy[v.id],
    compat: Object.keys(ratesBy[v.id])
  } : v);
  const raw = scen.request.vessels.map(r => {
    const id = [r.call_sign, r.entry_year, r.voyage, r.stay_seq].join('-');
    return ratesBy[id] ? {
      ...r,
      rate_t_per_h: ratesBy[id]
    } : r;
  });
  return {
    ...scen,
    vessels,
    ratesReady: true,
    request: {
      ...scen.request,
      vessels: raw
    }
  };
}

/** 탱크 재고 흐름만 다시 받는다(확정 · 취소 뒤 서버가 기준을 확정 계획으로 바꿈). 화면 버전은 그대로 */
export async function loadTanks(planInputId, signal) {
  const cond = await get(`/plan-inputs/${planInputId}/operating-conditions`, {
    signal
  });
  return toTankState(cond);
}

function toTankState(cond) {
  return {
    tanksBasis: cond.tanksBasis ?? null,
    tanks: (cond.tanks ?? []).map(t => ({
      name: t.tank,
      count: t.tanks ?? null,
      cap: t.capacityTons ?? null,
      start: t.currentTons ?? null,
      weeks: (t.weeks ?? []).map(w => ({
        from: toMin(`${w.from}T00:00:00+09:00`),
        rate: num(w.rateTonsPerHour)
      })),
      base: t.baseline ? {
        start: toMin(t.baseline.startAt),
        step: t.baseline.stepMinutes,
        lv: t.baseline.levelsTons
      } : null
    }))
  };
}

// ── 계획 조건 고치기 ───────────────────────────────────────────────────
const flat = (o, pre = '', out = {}) => {
  for (const [k, v] of Object.entries(o ?? {})) {
    const p = pre ? `${pre}.${k}` : k;
    if (v && typeof v === 'object' && !Array.isArray(v)) flat(v, p, out);else out[p] = v;
  }
  return out;
};
const sameBlock = (a, b) => a.kind === b.kind && a.start === b.start && a.end === b.end && JSON.stringify(a.berths ?? null) === JSON.stringify(b.berths ?? null);
const newBlock = b => ({
  kind: b.kind,
  berths: b.berths ?? [],
  start: toIso(b.start),
  end: toIso(b.end)
});

/** 고치기 전 · 뒤 화면 시나리오 → 서버 변경 목록(PATCH changes[]). 요청 메일로 들어온 구간 · 고정은 여기서 바꾸지 않는다(결정 · 되돌리기로만) */
export function editChanges(prev, next) {
  const out = [];
  const before = Object.fromEntries(prev.vessels.map(v => [v.id, v]));
  for (const v of next.vessels) if (before[v.id] && before[v.id].eta !== v.eta) out.push({
    op: 'SET_ETA',
    vesselId: v.id,
    eta: toIso(v.eta)
  });
  const pb = new Map(prev.blocks.filter(b => !b.incId).map(b => [b.id, b]));
  const nb = new Map(next.blocks.filter(b => !b.incId).map(b => [b.id, b]));
  for (const [id, b] of nb) {
    const a = pb.get(id);
    if (!a || a.serverId == null) out.push({
      op: 'ADD_BLOCK',
      block: newBlock(b)
    });else if (!sameBlock(a, b)) out.push({
      op: 'UPDATE_BLOCK',
      blockId: a.serverId,
      block: newBlock(b)
    });
  }
  for (const [id, a] of pb) if (!nb.has(id) && a.serverId != null) out.push({
    op: 'REMOVE_BLOCK',
    blockId: a.serverId
  });
  const pf = Object.fromEntries(prev.fixes.filter(f => !f.incId).map(f => [f.vid, f]));
  const nf = Object.fromEntries(next.fixes.filter(f => !f.incId).map(f => [f.vid, f]));
  for (const vid of new Set([...Object.keys(pf), ...Object.keys(nf)])) {
    const a = pf[vid],
      b = nf[vid];
    if (b && (!a || a.bid !== b.bid || a.etb !== b.etb)) out.push({
      op: 'SET_FIX',
      vesselId: vid,
      berth: b.bid,
      etb: toIso(b.etb)
    });else if (!b && a) out.push({
      op: 'REMOVE_FIX',
      vesselId: vid
    });
  }
  const pp = flat(prev.params),
    np = flat(next.params);
  for (const path of new Set([...Object.keys(pp), ...Object.keys(np)])) {
    if (JSON.stringify(pp[path]) === JSON.stringify(np[path])) continue;
    // 표 칸(shifting.hours.<그룹> · weather.thresholds_ms.<그룹>)은 그 칸만 보낸다
    const value = np[path];
    if (value === undefined) out.push({
      op: 'RESET_PARAM',
      path
    });else if (path.startsWith('shifting.hours.')) out.push({
      op: 'SET_PARAM',
      path,
      hours: value
    });else if (Array.isArray(value)) out.push({
      op: 'SET_PARAM',
      path,
      value: value[0]
    });else out.push({
      op: 'SET_PARAM',
      path,
      value
    });
  }
  return out;
}

/** 서버에 고치기를 보낸다. 새 버전 번호를 돌려준다(바뀐 것이 없으면 그대로) */
export async function saveEdits(server, changes) {
  if (!changes.length) return server.version;
  const res = await patch(`/plan-inputs/${server.planInputId}`, {
    baseVersion: server.version,
    changes
  });
  return res?.version ?? server.version + 1;
}

// ── 후보 계산 ─────────────────────────────────────────────────────────
/** 계획 입력 버전의 최근 MAIN 실행(서버 GET /runs/latest). 없으면 null */
export async function latestRun(server, signal) {
  try {
    return await get('/runs/latest', {
      query: {
        planInputId: server.planInputId,
        planInputVersion: server.version
      },
      signal
    });
  } catch (e) {
    if (e.status === 404) return null;
    throw e;
  }
}

/**
 * 실행 접수(POST /runs). 같은 조건의 결과는 서버가 다시 쓴다(ADR 0010).
 * fresh면 예전 결과를 쓰지 않고 새로 계산하게 한다(스케줄러가 직접 누른 계산만).
 */
export async function submitRun(server, signal, {
  fresh = false
} = {}) {
  return post('/runs', {
    planInputId: server.planInputId,
    planInputVersion: server.version,
    ...(fresh ? {
      fresh: true
    } : {})
  }, {
    idempotencyKey: true,
    signal
  });
}
/**
 * 계산 대기열(GET /runs/queue): 계산 중과 대기 중인 실행 목록.
 * 대기열을 모르는 예전 서버(404)는 null을 돌려준다(화면은 버튼을 숨긴다).
 */
export async function loadRunQueue(signal) {
  try {
    const res = await get('/runs/queue', {
      signal
    });
    return res?.items ?? [];
  } catch (e) {
    if (e.status === 404) return null;
    throw e;
  }
}
/**
 * 12-07 시연 초기화(POST /demo/reset): 같은 데이터셋과 같은 기준 시각의 계획 입력, 계산, 확정, 메일, 조건 변경, 그 시각의 선례를 서버가 지운다.
 * 돌려줌: {at, planInputIds, deleted: {표: 건수}}. 서버 초기화가 꺼졌거나 예전 서버(404)면 null. 그 밖의 오류(400, 403, 409)는 던진다
 */
export async function resetDemoData(planInputId) {
  try {
    return await post('/demo/reset', {
      planInputId,
      confirm: 'RESET'
    });
  } catch (e) {
    if (e.status === 404) return null;
    throw e;
  }
}
/** 초기화 응답의 지운 건수 합 */
export const resetDeletedCount = res => Object.values(res?.deleted ?? {}).reduce((n, x) => n + (Number(x) || 0), 0);
export const getRun = (runId, signal) => get(`/runs/${runId}`, {
  signal
});
export const cancelRun = runId => post(`/runs/${runId}/cancel`).catch(() => null);
/** 화면을 닫을 때 실행 취소. 페이지가 사라져도 요청이 끝까지 가게 keepalive로 보낸다(응답은 보지 않는다). */
export function cancelRunOnLeave(runId) {
  const token = readCookie('XSRF-TOKEN');
  fetch(`${BASE}/runs/${runId}/cancel`, {
    method: 'POST',
    keepalive: true,
    credentials: 'same-origin',
    headers: token ? {
      'X-XSRF-TOKEN': token
    } : {}
  }).catch(() => null);
}
export const DONE = ['SUCCEEDED', 'PARTIAL', 'FAILED', 'CANCELLED'];

/**
 * 실행 진행을 SSE로 받는다(이름 붙은 이벤트 'run'). 끝난 상태(실행과 보고서)를 받으면 닫고 마지막 실행을 돌려준다.
 * onRun(run)은 바뀔 때마다 부른다. SSE가 끊기면 1초 뒤 GET으로 다시 본다.
 */
export function watchRun(runId, onRun, signal) {
  return new Promise((resolve, reject) => {
    let es;
    const finish = run => {
      es?.close();
      resolve(run);
    };
    const onAbort = () => {
      es?.close();
      reject(new DOMException('aborted', 'AbortError'));
    };
    if (signal?.aborted) return onAbort();
    signal?.addEventListener('abort', onAbort, {
      once: true
    });
    const open = () => {
      es = new EventSource(`/api/runs/${runId}/events`);
      es.addEventListener('run', e => {
        const run = JSON.parse(e.data);
        onRun?.(run);
        if (DONE.includes(run.status) && (run.agentReport?.finished ?? true)) finish(run);
      });
      es.onerror = () => {
        es.close();
        if (signal?.aborted) return;
        setTimeout(() => getRun(runId, signal).then(run => {
          onRun?.(run);
          if (DONE.includes(run.status) && (run.agentReport?.finished ?? true)) finish(run);else open();
        }).catch(reject), 1000);
      };
    };
    open();
  });
}
const presetOf = (p, key) => ({
  id: String(p?.variant ?? key).toLowerCase(),
  variant: p?.variant ?? null,
  label: p?.label ?? `후보 ${key}`,
  desc: p?.description ?? '',
  why: p?.why ?? undefined,
  grades: p?.grades ?? undefined,
  params: p?.params ?? {}
});
const placement = v => {
  const eta = toMin(v.eta),
    etb = toMin(v.etb);
  return {
    vid: v.vesselId,
    bid: v.berth,
    fixed: v.fixed,
    eta,
    etb,
    etu: toMin(v.etu),
    ws: toMin(v.workStartAt),
    wf: toMin(v.workEndAt),
    ls: toMin(v.laytimeStartAt),
    le: toMin(v.laytimeExpiresAt),
    hose: toMin(v.hoseOffAt),
    night: v.nightBerthing,
    waitMin: v.waitMinutes ?? Math.max(0, etb - eta),
    dem: {
      cents: v.demurrageCents,
      excessMin: v.demurrageMinutes,
      weatherMin: v.weatherDemurrageMinutes
    }
  };
};
/** 서버 탱크(CAND-02) → 예전 엔진 탱크 모양(levels_t · capacity_t · step_min …) */
const toEngineTank = (t, counts) => ({
  tank: t.tank,
  tanks: counts[t.tank] ?? null,
  capacity_t: t.capacityTons,
  initial_t: t.initialTons,
  safe_min_t: t.safeMinTons,
  safe_max_t: t.safeMaxTons,
  start: t.start,
  step_min: t.stepMinutes,
  levels_t: t.levelsTons,
  short_t: t.shortTons,
  over_t: t.overTons
});
/** 서버 리스크 → 예전 리스크 모델 모양(snake_case). 화면 문구(label)는 서버 것을 같이 둔다 */
const toRisk = r => ({
  id: r.id,
  kind: r.kind,
  severity: r.severity,
  title: r.title,
  label: r.label,
  vessel_ids: r.vesselIds ?? [],
  focus_vessel_id: r.focusVesselId,
  berth: r.berth,
  tank: r.tank,
  start: r.start,
  end: r.end,
  evidence: r.evidence,
  cost_per_hour: r.costPerHourCents != null ? {
    amount: r.costPerHourCents / 100,
    currency: 'USD'
  } : null,
  // 리스크 모델 모양({amount}) 그대로: 화면이 .amount로 읽는다
  checkable: r.checkable,
  checked: r.checked
});

/**
 * 끝난 실행 → 화면 후보 A · B · C(예전 rankSims 모양) · 리스크(예전 fetchRisks 모양) · 서버 확인 표시.
 * 계획이 없는 자리는 availability로 알린다(화면은 A · B · C가 모두 있어야 비교한다). run은 이미 받은 실행 응답(없으면 필요할 때만 읽는다).
 */
export async function loadRunResult(runId, scen, signal, run) {
  const [cands, riskRes] = await Promise.all([get(`/runs/${runId}/candidates`, {
    signal
  }), get(`/runs/${runId}/risks`, {
    signal
  }).catch(() => ({
    candidates: []
  }))]);
  // 후보별 탱크 조회는 서로 독립적이다. A → B → C 직렬 대기 대신 함께 받아 순서는 그대로 유지한다.
  const tanksByKey = Object.fromEntries(await Promise.all(cands.candidates.filter(c => (c.vessels ?? []).length > 0 || c.totalDemurrageCents != null).map(async c => [c.key, await get(`/runs/${runId}/candidates/${c.key}/tanks`, {
    signal
  }).then(r => r.items ?? []).catch(() => [])])));
  const counts = Object.fromEntries(scen.tanks.map(t => [t.name, t.count]));
  const sims = [];
  const availability = [];
  for (const c of cands.candidates) {
    const hasPlan = (c.vessels ?? []).length > 0 || c.totalDemurrageCents != null;
    availability.push({
      slot: c.key,
      available: hasPlan,
      status: c.searchStatus ?? null,
      timeLimit: null,
      reason: c.reason ?? null
    });
    if (!hasPlan) continue;
    const tanks = tanksByKey[c.key];
    const preset = presetOf(c.preset, c.key);
    const params = merge(preset.params ?? {}, scen.params ?? {});
    const placements = (c.vessels ?? []).map(placement).sort((a, b) => a.etb - b.etb);
    const req = {
      start: scen.request.start,
      request_id: preset.id,
      params: merge(params, {
        horizon: {
          days: scen.days
        }
      }),
      requirements: scen.request.requirements
    };
    sims.push({
      id: c.key,
      label: `후보 ${c.key}`,
      preset,
      status: c.searchStatus,
      proven: c.proven,
      total: c.totalDemurrageCents,
      bound: null,
      solveSec: num(c.solveSeconds),
      moves: null,
      notes: c.notes ?? [],
      dropped: cands.dropped ?? [],
      tankViolation: c.tankViolations ?? [],
      tanks: tanks.map(t => toEngineTank(t, counts)),
      requirements: c.requirements ?? [],
      placements,
      baseline: null,
      sameAsA: c.sameAsA,
      lowest: c.lowest,
      vsLowest: c.vsLowest,
      // 유사 사례 · 확정 기록 규칙이 읽는 엔진 원본 자리(서버는 원본을 스케줄러에게 주지 않아 필요한 칸만 채운다)
      req,
      resp: {
        status: c.searchStatus,
        request_id: preset.id,
        params,
        plan: {
          vessels: c.vessels,
          waits: placements.reduce((s, p) => s + (p.waitMin > 0 ? 1 : 0), 0)
        }
      },
      server: {
        runId,
        key: c.key
      }
    });
  }
  // 12-10 계산 도중 오류(DB 연결 끊김 등)로 끝난 자리는 후보 행이 없어 위 목록에 빠진다. 실행의 자리 상태(FAILED)와 그 단계 사유로 「계산 오류」를 알린다
  const missing = ['A', 'B', 'C'].filter(key => !cands.candidates.some(c => c.key === key));
  if (missing.length) {
    const r = run?.candidates ? run : await getRun(runId, signal).catch(() => null);
    for (const key of missing) {
      if (r?.candidates?.find(x => x.key === key)?.status !== 'FAILED' && !DONE.includes(r?.status)) continue; // 아직 계산 중 · 대기
      availability.push({
        slot: key,
        available: false,
        status: 'ERROR',
        timeLimit: null,
        reason: 'error',
        error: r.steps?.findLast(s => s.name === `SOLVE_${key}` && s.status === 'FAILED')?.detail ?? null
      });
    }
    availability.sort((x, y) => x.slot.localeCompare(y.slot));
  }
  const risks = {};
  for (const r of riskRes.candidates ?? []) {
    const sim = sims.find(s => s.id === r.key);
    if (!sim) continue;
    if (r.status === 'DONE') risks[r.key] = {
      state: 'done',
      data: {
        counts: r.counts,
        risks: (r.risks ?? []).map(toRisk),
        notes: r.notes ?? []
      },
      error: null,
      subject: sim
    };else if (r.status === 'FAILED') risks[r.key] = {
      state: 'error',
      data: null,
      error: r.error ?? '리스크를 계산하지 못했습니다',
      subject: sim
    };else risks[r.key] = {
      state: 'running',
      data: null,
      error: null,
      subject: sim
    };
  }
  const checks = {};
  for (const r of riskRes.candidates ?? []) for (const x of r.risks ?? []) if (x.checked) checks[`${r.key}:${x.id}`] = true;
  return {
    sims,
    risks,
    checks,
    availability,
    stale: cands.stale,
    runId
  };
}
const merge = (a, b) => {
  const o = {
    ...a
  };
  for (const [k, v] of Object.entries(b ?? {})) o[k] = v && typeof v === 'object' && !Array.isArray(v) ? merge(o[k] ?? {}, v) : v;
  return o;
};

/** 리스크 확인 표시(RISK-02). HIGH · MEDIUM만 */
export const setRiskCheck = (runId, key, riskId, on) => on ? put(`/runs/${runId}/candidates/${key}/risks/${encodeURIComponent(riskId)}/check`) : del(`/runs/${runId}/candidates/${key}/risks/${encodeURIComponent(riskId)}/check`);

/** 단독 반영 미리 계산(CAND-04) → 화면 whatIf 칸 {state, totals: {A: cents}} */
export async function loadWhatIfs(runId, signal) {
  const res = await get(`/runs/${runId}/what-ifs`, {
    signal
  });
  return (res.items ?? []).map(w => ({
    incId: String(w.incidentId),
    state: {
      DONE: 'done',
      FAILED: 'error',
      RUNNING: 'running',
      QUEUED: 'running',
      WAITING: 'queued'
    }[w.state] ?? 'running',
    runId: w.runId,
    error: w.error ?? null,
    totals: Object.fromEntries((w.candidates ?? []).map(c => [c.key, c.totalDemurrageCents]))
  }));
}

// ── 확정 일정 (5단계) ────────────────────────────────────────────────
const IN_BIZ = new Set(['수입', '국내 입고']);
/**
 * 서버 확정 일정(SCHEDULE-01) → 화면 확정 기록(workspace planSnapshot 모양). 이용자 · 새로고침 뒤 스케줄러가 같은 확정을 본다.
 * 화면 시각은 지금 기준 시각부터의 분이므로, 계획 입력을 열지 않는 역할은 먼저 기준 시각을 맞추고 부른다(stores/timeBase.js).
 * 이용자 응답에는 금액 · 판단 근거 · 작업 시각이 빠져 있다(서버가 가림).
 */
/** 확정 일정의 기준 시각: 스케줄러가 그 확정을 계산한 시각(planAt). 예전 서버면 가장 이른 ETB. 확정이 없으면 null */
export const scheduleBase = sc => !sc?.confirmed ? null : sc.planAt ?? (sc.vessels?.length ? sc.vessels.reduce((m, v) => Date.parse(v.etb) < Date.parse(m) ? v.etb : m, sc.vessels[0].etb) : null);
export function toServerPlan(sc) {
  if (!sc?.confirmed) return null;
  const placements = (sc.vessels ?? []).map(v => {
    const eta = toMin(v.eta),
      etb = toMin(v.etb);
    return {
      vid: v.vesselId,
      name: v.name ?? v.callSign ?? v.vesselId,
      callSign: v.callSign ?? null,
      product: v.productName ?? '-',
      cargo: null,
      dir: v.bizName ?? '-',
      in: IN_BIZ.has(v.bizName),
      ton: num(v.qtyTons),
      dwt: null,
      grt: null,
      draft: null,
      biz: null,
      tank: v.tankGroup ?? null,
      eta,
      bid: v.berth,
      berth: v.berthLabel ?? v.berth,
      berthCode: berthCode(v.berth),
      pier: v.pier ?? null,
      pierName: v.pierName ?? null,
      etb,
      etu: toMin(v.etu),
      night: Boolean(v.nightBerthing),
      fixed: Boolean(v.fixed),
      dem: v.demurrageCents ?? 0,
      demMin: v.demurrageMinutes ?? null,
      ws: toMin(v.workStartAt),
      wf: toMin(v.workEndAt),
      ls: toMin(v.laytimeStartAt),
      le: toMin(v.laytimeExpiresAt),
      hose: toMin(v.hoseOffAt),
      waitMin: eta != null ? Math.max(0, etb - eta) : 0
    };
  }).sort((a, b) => a.etb - b.etb);
  return {
    no: sc.planNo,
    candId: sc.candidateKey,
    label: `후보 ${sc.candidateKey}`,
    total: sc.totalDemurrageCents ?? null,
    reason: sc.reason ?? '',
    appliedChanges: [],
    skippedChanges: [],
    checkedRisks: [],
    uncheckedRisks: [],
    preset: sc.presetLabel ? {
      id: null,
      label: sc.presetLabel,
      desc: ''
    } : null,
    baselineTotal: null,
    moves: null,
    status: null,
    proven: false,
    solveSec: null,
    scenName: null,
    bundle: null,
    at: kstText(sc.decidedAt),
    who: sc.decidedBy?.name ?? '-',
    version: null,
    cancelled: false,
    tanks: [],
    production: [],
    blocks: [],
    nightPilot: null,
    placements,
    serverDecisionId: sc.decisionId,
    piers: sc.piers ?? [],
    myPierCodes: sc.myPierCodes ?? []
  };
}
export const loadConfirmedSchedule = signal => get('/schedule/confirmed', {
  signal
});

// ── 변경 이력 · 메모 · 받은메일함 · 통보 메일 (5단계) ───────────────────────────
const fullText = iso => Number.isFinite(Date.parse(iso)) ? new Date(Date.parse(iso) + 9 * 3600e3).toISOString().slice(0, 19).replace('T', ' ') : '';

/** 서버 변경 이력(INPUT-08) → 화면 변경 이력(recordChange 모양 + key). key는 배 id 또는 'env' */
export async function loadHistory(planInputId, signal) {
  const items = await listAll(`/plan-inputs/${planInputId}/history`, {
    signal,
    max: 500
  });
  return items.slice().reverse().map(h => ({
    key: h.target === 'ENV' || h.target === 'REQUIREMENTS' ? 'env' : h.target,
    id: `srv-${h.id}`,
    ts: Date.parse(h.at),
    at: fullText(h.at),
    who: h.actor?.name ?? '자동 수집',
    field: h.field ?? h.target,
    label: h.label ?? h.field ?? '',
    from: h.from ?? '',
    to: h.to ?? '',
    cause: h.cause
  }));
}

/** 서버 메모(NOTE-01) → 화면 메모 {id, ts, at, who, text} */
const toNote = n => ({
  id: n.id,
  ts: Date.parse(n.createdAt),
  at: fullText(n.createdAt),
  who: n.author?.name ?? '-',
  text: n.text,
  visibility: n.visibility
});
const notesPath = (planInputId, vid) => `/plan-inputs/${planInputId}/vessels/${encodeURIComponent(vid)}/notes`;
export async function loadNotes(planInputId, vid, signal) {
  const res = await get(notesPath(planInputId, vid), {
    signal
  });
  return (res.items ?? []).map(toNote).sort((a, b) => a.ts - b.ts);
}
/** 메모 쓰기. @표시(하역팀 …)는 태그로 남긴다. 모두에게 보인다(ALL) */
export async function addServerNote(planInputId, vid, text) {
  const tags = [...new Set([...text.matchAll(/@(\S+)/g)].map(m => m[1]))].slice(0, 20);
  const res = await post(notesPath(planInputId, vid), {
    text,
    visibility: 'ALL',
    mentions: [],
    tags
  });
  return (res.items ?? []).map(toNote).sort((a, b) => a.ts - b.ts);
}
export const removeServerNote = (planInputId, vid, noteId) => del(`${notesPath(planInputId, vid)}/${noteId}`);

/** 서버 받은메일함(ALERT-01) → 화면 메일(inbox.js 모양). 확정 메일의 첨부는 확정 기록(ws.plans)으로 다시 그리므로 종류 · 확정 번호를 잇는다 */
const CHANNEL = {
  INCIDENT: 'incident',
  ETA: 'eta',
  WEATHER: 'weather',
  PLAN: 'plan',
  MENTION: 'plan',
  CONTRACT: 'contract',
  CLAIM: 'claim'
};
const TONE = {
  BAD: 'bad',
  WARN: 'warn',
  INFO: 'info',
  UNKNOWN: 'unknown'
};
const ATTACH = {
  SCHEDULE_XLSX: 'xlsx',
  REPORT_PDF: 'report'
};
export async function loadAlerts(signal) {
  const items = await listAll('/alerts', {
    signal,
    max: 300
  });
  return items.map(a => ({
    id: `srv:${a.id}`,
    serverId: a.id,
    channel: CHANNEL[a.channel] ?? 'plan',
    tone: TONE[a.tone] ?? 'info',
    title: a.subject,
    detail: a.detail ?? '',
    at: kstText(a.createdAt),
    by: a.sender?.name ?? 'D-MIN',
    from: a.sender?.name ?? 'D-MIN',
    fromAddr: a.sender?.address ?? 'noreply@d-min.example.com',
    body: a.body ?? a.detail ?? a.subject,
    attachments: (a.attachments ?? []).map(x => ({
      name: x.name,
      kind: ATTACH[x.kind] ?? x.kind,
      url: x.url
    })),
    decisionId: a.link?.type === 'PLAN' ? a.link.id : null,
    incidentId: a.incident?.id ?? null,
    serverStatus: a.status,
    // 선주 청구 메일(OWNER_MAIL)은 메일에서 청구로 접수, CLAIM 링크(지불 담당 「계약 값이 바뀜」)는 그 청구 검토로, 나머지는 채널별 화면으로
    action: a.link?.type === 'OWNER_MAIL' ? {
      tab: 'claims',
      ownerMailId: a.link.id
    } : a.link?.type === 'CLAIM' ? {
      tab: 'claim',
      claimId: a.link.claimNo
    } : a.link?.type === 'CONTRACT_DEAL' ? {
      tab: 'terms',
      dealId: a.link.id
    } : a.channel === 'CONTRACT' ? {
      tab: 'terms'
    } : {
      tab: a.channel === 'PLAN' ? 'ops' : a.channel === 'INCIDENT' ? 'compare' : 'input'
    }
  }));
}
export const setAlertRead = serverId => put(`/alerts/${serverId}/status`, {
  status: 'READ'
});

/** 확정의 받는 곳(MAIL-03) → 화면 받는 곳(mailGroups.GROUPS 모양). 생산계획팀은 확정안에 그 탱크 묶음 배가 있을 때만(서버 ADR 0013) */
export async function loadMailGroups(decisionId, signal) {
  const res = await get('/mail-groups', {
    query: {
      decisionId
    },
    signal
  });
  return (res.items ?? []).map(g => ({
    id: g.id,
    dept: g.dept,
    pier: g.pierCode ?? null,
    tank: g.tankGroup ?? undefined,
    side: g.tankGroup ?? undefined,
    name: g.name,
    to: (g.to ?? []).join(', '),
    tpl: String(g.template ?? g.dept).toLowerCase(),
    attach: (g.attachments ?? []).map(k => ATTACH[k] ?? k),
    lastSent: g.lastSent ?? null
  }));
}
/** 통보 메일 미리보기(MAIL-01): 화면이 고친 제목 · 본문(태그 포함)을 서버가 확정 값으로 채운다. 그림 · 표 자리는 [[간트:P5]] 표시 그대로 */
export async function previewMail(decisionId, groupId, subject, body, signal) {
  const res = await post('/mails/preview', {
    decisionId,
    groupId,
    subject,
    body
  }, {
    signal
  });
  return {
    subject: res.subject,
    body: res.body,
    attachments: (res.attachments ?? []).map(x => ({
      kind: ATTACH[x.kind] ?? x.kind,
      name: x.name
    }))
  };
}

/** 화면이 보낸 메일 한 통을 서버에도 기록한다(MAIL-04). 통보 메일은 적용 중인 확정에 묶고, 받는 곳 부두를 맡은 이용자의 받은메일함에 들어간다 */
//   draftSubject · draftBody(태그가 든 템플릿)가 있으면 그것을 보내 서버가 확정 값으로 채운다(미리보기와 같은 결과).
export const recordMail = ({
  kind,
  decisionId,
  groupId,
  subject,
  body,
  draftSubject,
  draftBody
}, requestKey) => post('/mails', {
  kind: kind === 'notice' ? 'NOTICE' : 'MANUAL',
  decisionId: kind === 'notice' ? decisionId : null,
  items: [{
    groupId,
    subject: (draftSubject ?? subject).slice(0, 200),
    body: (draftBody ?? body).slice(0, 5000)
  }]
}, {
  idempotencyKey: requestKey
});

/** RUN-06 실시간 진행(서버 GET /runs/{id}/live) → 화면 후보 모양(배치 그림 · 총 체선료). 잠정이라 확정 · 리스크에 쓰지 않는다 */
export function liveSim(snap, scen) {
  if (!snap?.vessels?.length || !scen) return null;
  const etaOf = Object.fromEntries(scen.vessels.map(v => [v.id, v.eta]));
  const placements = snap.vessels.map(r => {
    const etb = toMin(r.etb),
      eta = etaOf[r.vesselId] ?? etb;
    return {
      vid: r.vesselId,
      bid: r.berth,
      eta,
      etb,
      etu: toMin(r.etu),
      waitMin: Math.max(0, etb - eta),
      dem: {
        cents: r.demurrageCents,
        excessMin: 0
      }
    };
  }).sort((a, b) => a.etb - b.etb);
  return {
    id: 'LIVE',
    label: '계산 중',
    placements,
    total: snap.totalDemurrageCents,
    seq: snap.seq,
    elapsed: snap.elapsedSeconds,
    tanks: [],
    notes: [],
    dropped: []
  };
}
/** RUN-06: 이 실행에서 지금 계산 중인 후보의 잠정 배정안. 엔진의 지금 계산이 이 실행 것이 아니면 null(204) */
export const loadLive = (runId, signal) => get(`/runs/${runId}/live`, {
  signal
});
