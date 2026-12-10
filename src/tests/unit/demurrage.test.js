import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync, readdirSync } from "node:fs";
import { applyEdits, byPriority, lastLive, dashboardOf, detectDoc, isFormMemory, itemsOf, monthlyOf, periodOf, shiftPeriod, workflowOf, eventAmountText, lineId, parseTime, pipelineOf, reasonText, scenarioKey, timeText, usd, hoursText, negoPlain } from "../../utils/demurrage.js";
const dir = new URL("../../mock/demurrage/", import.meta.url);
const load = id => JSON.parse(readFileSync(new URL(`${id}.json`, dir), 'utf8'));
const ALL = [...readdirSync(dir).filter(f => f.startsWith('SYN-') && f.endsWith('.json')), ...readdirSync(new URL('pool/', dir)).map(f => `pool/${f}`)].map(f => f.replace('.json', ''));
test('금액 · 시각 표시', () => {
  assert.equal(usd(1234567), 'USD 12,345.67');
  assert.equal(usd(-5), '-USD 0.05');
  assert.equal(usd(null), '—');
  assert.equal(timeText('2025-10-11T06:00:00+09:00', 'Asia/Singapore'), '2025-10-11 05:00');
  assert.equal(parseTime('2025-10-11 05:00', 'Asia/Singapore'), '2025-10-11T06:00:00+09:00');
  assert.equal(parseTime('2025-11-03 06:00', 'America/Chicago'), '2025-11-03T21:00:00+09:00');
  assert.equal(parseTime('2025-13-01 00:00', 'Asia/Seoul'), null);
});
test('목업 = D-MIN-claim 실제 출력: 상태별 사례 · 합성 표시 · 로컬 경로 없음', () => {
  assert.deepEqual(['SYN-CLAIM-603', 'SYN-CLAIM-610', 'SYN-CLAIM-614', 'SYN-CLAIM-802', 'SYN-CLAIM-9605'].map(id => load(id).reconcile.status), ['CLEAN', 'DISPUTED', 'NEEDS_REVIEW', 'ERROR', 'ERROR']);
  assert.ok(load('SYN-CLAIM-9605').extract.deduction_form);
  for (const id of ALL) {
    const r = load(id);
    assert.ok(r.synthetic && r.vessel.startsWith('SYN '), id);
    assert.ok(!JSON.stringify(r).includes('/Users/'), id);
    // 대조 불가 결과에는 금액 칸이 없다(실제 꼴)
    if (r.reconcile.status === 'ERROR') assert.equal(r.reconcile.claimed, undefined);
  }
});

// 서버 items()는 줄 사유를 ','로 잘라 'ratio from llm, no evidence'를 'ratio from llm' · ' no evidence' 둘로 낸다(엔진 버그, 약속은 한 사유).
// 화면은 약속대로 한 사유로 두므로, 비교할 때만 서버 출력의 쪼개진 둘을 다시 붙인다. shortcut: 엔진이 고쳐지면 이 함수를 지우고 목업을 다시 만든다
const joinSplit = items => items.flatMap((x, i, all) => {
  if (x.reason?.startsWith(' ')) return [];
  const tail = all.find((y, j) => j > i && y.id === x.id && y.kind === x.kind && y.reason === ' no evidence');
  return [tail && x.reason.endsWith(' from llm') ? {
    ...x,
    reason: `${x.reason}, no evidence`
  } : x];
});
test('볼 것: 화면이 다시 만든 목록이 서버 review.items() 실제 출력과 같다', () => {
  for (const id of ALL) {
    const r = load(id);
    const ex = applyEdits(r.extract, []).extract;
    assert.deepEqual(itemsOf({
      ...r,
      extract: ex
    }), joinSplit(r.items_real), id);
  }
  // 엔진 버그가 아직 있는지(고쳐지면 이 줄이 실패 → 위 joinSplit을 지운다)
  assert.ok(load('SYN-CLAIM-8705').items_real.some(x => x.reason === ' no evidence'));
});
test('근거 없는 모델 값: 그 줄 확인(id) · 비율 · 산입 시간 넣기로만 막기가 풀린다', () => {
  const r = load('SYN-CLAIM-8705');
  assert.equal(r.reconcile.status, 'ERROR');
  assert.deepEqual(r.pipeline.blockers, ['not confirmed: line 5: ratio from llm, no evidence', 'not confirmed: line 7: ratio from llm, no evidence']);
  const it = itemsOf(r);
  assert.deepEqual(it.slice(0, 2).map(x => x.kind), ['blocker', 'blocker']);
  assert.ok(it.some(x => x.kind === 'extract' && x.id === 'e5' && x.reason === 'ratio from llm, no evidence' && x.page));
  const blockersAfter = edits => pipelineOf(r.pipeline, applyEdits(r.extract, edits).extract).blockers;
  // 안 풀리는 것: 문서 단위 확인('line N:'을 붙여도) · 설명만 고치기 · 다른 줄 고치기
  assert.equal(blockersAfter([{
    op: 'confirm',
    reason: 'line 5: ratio from llm, no evidence'
  }]).length, 2);
  assert.equal(blockersAfter([{
    op: 'set_line',
    id: 'e5',
    field: 'description',
    to: 'x'
  }]).length, 2);
  assert.equal(blockersAfter([{
    op: 'confirm',
    id: 'e1'
  }]).length, 2);
  // 풀리는 것: 줄 확인 · 같은 값으로 비율 넣기 · 산입 시간 넣기
  assert.deepEqual(blockersAfter([{
    op: 'confirm',
    id: 'e5'
  }]), ['not confirmed: line 7: ratio from llm, no evidence']);
  assert.deepEqual(blockersAfter([{
    op: 'confirm',
    id: 'e5'
  }, {
    op: 'set_line',
    id: 'e7',
    field: 'counted_ratio',
    from: 0,
    to: 0
  }]), []);
  assert.deepEqual(blockersAfter([{
    op: 'set_line',
    id: 'e5',
    field: 'hours_counted',
    to: 1.6
  }, {
    op: 'set_line',
    id: 'e7',
    field: 'counted_ratio',
    to: 1
  }]), []);
  // 확인한 뒤 고치면 확인은 고치기 전 값이므로 다시 막힌다
  assert.equal(blockersAfter([{
    op: 'confirm',
    id: 'e5'
  }, {
    op: 'set_line',
    id: 'e5',
    field: 'description',
    to: 'x'
  }]).length, 2);
  // 줄을 넣어도 id는 그대로, 줄 번호는 다시 매겨 막는 이유가 새 번호를 가리킨다
  const first = r.extract.claim_lines[0];
  const ex = applyEdits(r.extract, [{
    op: 'add_line',
    to: {
      id: 'h1',
      start: '2025-01-01 00:00',
      end: '2025-01-01 01:00'
    }
  }]).extract;
  assert.deepEqual([ex.claim_lines[0].id, ex.claim_lines[1].id], ['h1', lineId(first)]);
  assert.deepEqual(pipelineOf(r.pipeline, ex).blockers, ['not confirmed: line 6: ratio from llm, no evidence', 'not confirmed: line 8: ratio from llm, no evidence']);
  assert.equal(reasonText('not confirmed: line 5: ratio from llm, no evidence'), '확인 전에는 대조하지 않음 — 5행: 산입 비율 — 모델 추정(근거 없음), 확인 필요');
  assert.equal(reasonText('totals from llm: used_h'), 'AI가 채운 합계 칸: 사용 시간');
});
test('고치기: 원래 추출은 그대로, 적용 · 거절은 기록, 확인하면 볼 것에서 빠진다', () => {
  const r = load('SYN-CLAIM-614');
  const orig = structuredClone(r.extract);
  const {
    extract,
    log
  } = applyEdits(r.extract, r.seed_edits);
  assert.deepEqual(r.extract, orig);
  assert.deepEqual(log.map(l => l.error), [null, 'stale', 'bad ratio']);
  const run = {
    ...r,
    extract,
    pipeline: pipelineOf(r.pipeline, extract)
  };
  assert.ok(!itemsOf(run).some(i => i.kind === 'extract'));
  // 줄 이름은 서버와 같게 e<줄 번호>
  assert.equal(lineId(r.extract.claim_lines[0]), `e${r.extract.claim_lines[0].line_no}`);
  const bad = applyEdits(r.extract, [{
    op: 'set_item',
    id: 'd1',
    field: 'hours',
    to: 1
  }, {
    op: 'nope'
  }, {
    op: 'set_line',
    id: 'x',
    field: 'hours',
    to: 1
  }, {
    op: 'add_line',
    to: {
      id: 'e1',
      start: '2025-10-20 00:00',
      end: '2025-10-20 01:00'
    }
  }]).log;
  assert.deepEqual(bad.map(l => l.error), ['not a deduction form', 'unknown op', 'unknown id', 'duplicate id']);
});
test('공제형: 기간 줄은 거절, 공제 줄을 고치면 순시간이 바뀐다', () => {
  const r = load('SYN-CLAIM-9605');
  const d = r.extract.deduction_form;
  const it = d.items.find(x => x.percent === 100);
  const {
    extract,
    log
  } = applyEdits(r.extract, [{
    op: 'set_line',
    id: 'e1',
    field: 'hours',
    to: 1
  }, {
    op: 'set_item',
    id: it.id,
    field: 'percent',
    from: 100,
    to: 50
  }, {
    op: 'set_item',
    id: it.id,
    field: 'percent',
    to: 30
  }]);
  assert.deepEqual(log.map(l => l.error), ['derived lines — edit deductions', null, 'bad percent']);
  assert.equal(extract.deduction_form.net_hours, Math.round((d.net_hours + it.hours / 2) * 100) / 100);
  // 공제 줄을 고쳐 다시 만든 기간 줄이 서버가 만든 기간 줄과 같은 규칙인지: 설명만 고치면 조각 · 비율 · 산입 시간이 그대로
  const same = applyEdits(r.extract, [{
    op: 'set_item',
    id: it.id,
    field: 'description',
    to: it.description
  }]).extract;
  const pick = ls => ls.map(l => [l.source_id, l.start, l.end, l.hours, l.counted_ratio, l.hours_counted]);
  assert.deepEqual(pick(same.claim_lines), pick(r.extract.claim_lines));
  assert.equal(same.deduction_form.net_hours, d.net_hours);
});
test('시나리오: 모든 조합을 실제 scenario()로 미리 계산해 두었다', () => {
  for (const id of ['SYN-CLAIM-610', 'SYN-CLAIM-614', 'pool/SYN-CLAIM-820']) {
    const r = load(id);
    const base = r.scenarios[scenarioKey({
      concede: [],
      claim_nego: []
    })];
    assert.equal(base.amount_cents, r.reconcile.recalculated.amount_cents, id);
    assert.equal(Object.keys(r.scenarios).length, 2 ** base.per_item.length, id);
    for (const s of Object.values(r.scenarios)) assert.ok(s.amount_cents <= s.claimed_cents, id);
  }
  assert.equal(load('SYN-CLAIM-802').scenarios['|'].amount_cents, null);
  assert.equal(scenarioKey({
    concede: ['B', 'A'],
    claim_nego: ['#6', '#0']
  }), 'A,B|#0,#6');
});
test('받은 서류 · 사유 문구', () => {
  assert.deepEqual(['SYN-SOF-802.pdf', 'SYN_HERON_NOR.pdf', 'Fwd_ laytime statement.eml', 'Demurrage claim - SYN TRITON', 'north sea.pdf'].map(detectDoc), ['sof', 'nor', 'invoice', 'invoice', null]);
  const before = load('SYN-CLAIM-802');
  assert.deepEqual(before.pipeline.blockers, ['SOF not found']);
  assert.ok(!before.documents.some(d => d.kind === 'sof'));
  const after = load('pool/SYN-CLAIM-802-sof');
  assert.equal(after.claim_id, before.claim_id);
  assert.equal(after.pipeline.blockers.length, 0);
  assert.equal(reasonText('SOF not found'), 'SOF가 없어 대조할 수 없음');
  assert.equal(reasonText('missing amount_cents'), '항목 없음: amount_cents');
  assert.equal(reasonText('처음 보는 사유'), '처음 보는 사유');
});
test('양식 기억: 맞춘 양식 · 기억에서 나온 값 표시 · 지문은 목업에 없음', () => {
  const r = load('SYN-CLAIM-8708');
  assert.equal(r.extract.form.id, 'F0005');
  assert.ok(r.extract.form.memory_used.length > 0);
  assert.ok(r.pipeline.extract_review.some(isFormMemory));
  assert.equal(reasonText('from form memory: used_h'), '양식 기억으로 채운 합계 칸: 사용 시간');
  assert.equal(reasonText('from form memory: skip_section'), '양식 기억으로 한 구역을 청구 내역이 아닌 것으로 건너뜀');
  // 다른 양식 · 새 양식으로 다시 추출한 실제 결과: 기억을 안 쓰므로 표시가 없고, 고른 양식은 점수 없이
  // 엔진 꼴: 고르면 score null, 후보는 그대로, 새 양식은 form_id 'new' → id null
  for (const [k, a] of Object.entries(r.form_alts)) {
    assert.equal(a.extract.form.id, k === 'new' ? null : k);
    assert.equal(a.extract.form.score, null);
    assert.deepEqual(a.extract.form.candidates, r.extract.form.candidates);
    assert.ok(!a.pipeline.extract_review.some(isFormMemory), k);
  }
  assert.equal(load('SYN-CLAIM-8705').extract.form.id, null); // 처음 보는 양식
  // 지문 · 쪽 글자는 서버 안에서만(record_review) — 화면 목업에 없어야 한다
  for (const id of ALL) {
    const t = JSON.stringify(load(id));
    assert.ok(!t.includes('fingerprint') && !t.includes('"issuer"'), id);
  }
  const stats = JSON.parse(readFileSync(new URL('forms/stats.json', dir), 'utf8'));
  for (const [fid, v] of Object.entries(stats)) {
    assert.match(fid, /^F\d{4}$/);
    for (const x of Object.values(v)) assert.equal(typeof x, 'number'); // 밖으로는 숫자 · form_id만
  }
});
test('처리 상태: 기록 순서대로, 순서가 맞지 않는 기록은 건너뜀, 보류 뒤 다시 진행은 앞 단계로', () => {
  const ev = (action, amount_cents, at = '2025-11-01T10:00:00+09:00') => ({
    action,
    amount_cents,
    at,
    by: 'D'
  });
  assert.equal(workflowOf([]).stage, 'received');
  assert.equal(workflowOf([ev('agree', 1)]).stage, 'received'); // 접수에서 바로 합의는 안 됨
  const w = workflowOf([ev('start'), ev('offer', 100), ev('counter', 300), ev('hold'), ev('resume'), ev('agree', 200, '2025-11-05T10:00:00+09:00')]);
  assert.deepEqual([w.stage, w.offer_cents, w.counter_cents, w.agreed_cents, w.agreed_at.slice(0, 10)], ['agreed', 100, 300, 200, '2025-11-05']);
  assert.equal(workflowOf([ev('start'), ev('hold')]).stage, 'on_hold');
  assert.equal(workflowOf([ev('start'), ev('hold'), ev('resume')]).stage, 'reviewing');
});
test('체선료 현황: 기간 · 기준일(청구 = 접수일, 합의 = 합의일, 지급 = 지급일)', () => {
  assert.deepEqual(periodOf('month', '2025-11-09'), {
    from: '2025-11-01',
    to: '2025-12-01',
    label: '2025년 11월'
  });
  assert.deepEqual(periodOf('quarter', '2025-11-09'), {
    from: '2025-10-01',
    to: '2026-01-01',
    label: '2025년 4분기'
  });
  assert.deepEqual(periodOf('year', '2025-11-09'), {
    from: '2025-01-01',
    to: '2026-01-01',
    label: '2025년'
  });
  assert.equal(shiftPeriod('month', periodOf('month', '2025-01-15'), -1).label, '2024년 12월');
  assert.equal(shiftPeriod('quarter', periodOf('quarter', '2025-11-09'), 1).label, '2026년 1분기');
  const rows = [{
    claim_id: 'a',
    owner: 'O1',
    received_at: '2025-09-20T10:00:00+09:00',
    claimed_cents: 1000,
    issues: ['X'],
    stage: 'paid',
    agreed_cents: 800,
    agreed_at: '2025-10-05T10:00:00+09:00',
    paid_cents: 800,
    paid_at: '2025-10-15T10:00:00+09:00'
  }, {
    claim_id: 'b',
    owner: 'O1',
    received_at: '2025-10-02T10:00:00+09:00',
    claimed_cents: 500,
    issues: ['X', 'Y'],
    stage: 'negotiating',
    agreed_cents: null,
    agreed_at: null,
    paid_cents: null,
    paid_at: null
  }];
  const d = dashboardOf(rows, periodOf('month', '2025-10-01'));
  assert.deepEqual([d.received.count, d.received.claimed_cents, d.agreed.saved_cents, d.paid.paid_cents, d.open.count, d.avg_days], [1, 500, 200, 800, 1, 25]);
  assert.deepEqual(d.by_issue.map(g => [g.key, g.count]), [['X', 1], ['Y', 1]]);
  // 협상 성과(10월 합의 a): 청구 1000 · 재계산 700 · 합의 800 → 찾은 차액 300 중 줄인 200, 양보 100
  rows[0].recalculated_cents = 700;
  const n = dashboardOf(rows, periodOf('month', '2025-10-01')).nego;
  assert.deepEqual([n.found_cents, n.kept_cents, n.conceded_cents, n.rows[0].saved_cents], [300, 200, 100, 200]);
  assert.deepEqual(monthlyOf(rows, '2025-10-01', 2).map(m => [m.label, m.received.claimed_cents]), [['2025년 9월', 1000], ['2025년 10월', 500]]);
  // 목업 지난 청구: 실제 대조 금액 · 합성 기록, 합의액은 재계산액 이상 청구액 이하
  const hist = JSON.parse(readFileSync(new URL('history.json', dir), 'utf8'));
  for (const h of hist) {
    assert.ok(h.synthetic && h.claimed_cents >= 0, h.claim_id);
    if (h.agreed_cents != null) assert.ok(h.agreed_cents <= h.claimed_cents && (h.agreed_cents >= h.recalculated_cents || h.claimed_cents <= h.recalculated_cents), h.claim_id);
  }
});
test('목록 순서: 진행 중 → 보류 → 완료, 같은 묶음은 최신 접수 순', () => {
  const r = (id, stage, at) => ({
    claim_id: id,
    stage,
    received_at: at
  });
  const xs = [r('p1', 'paid', '2025-10-01'), r('h1', 'on_hold', '2025-09-01'), r('n1', 'negotiating', '2025-08-01'), r('a1', 'agreed', '2025-10-05'), r('p2', 'paid', '2025-10-20'), r('new', 'received', null)];
  assert.deepEqual([...xs].sort(byPriority).map(x => x.claim_id), ['new', 'a1', 'n1', 'h1', 'p2', 'p1']);
});
test('처리 기록 정정: 마지막 기록을 취소 줄로(지우지 않음) → 단계 · 금액이 그 앞으로', () => {
  const ev = [{
    action: 'start'
  }, {
    action: 'offer',
    amount_cents: 100
  }, {
    action: 'agree',
    amount_cents: 999,
    at: 'x'
  }];
  assert.equal(lastLive(ev), 2);
  const fixed = [...ev, {
    action: 'void',
    ref: 2
  }];
  const w = workflowOf(fixed);
  assert.deepEqual([w.stage, w.agreed_cents], ['negotiating', null]);
  assert.equal(lastLive(fixed), 1); // 다음 취소 대상은 그 앞 기록
  assert.deepEqual(workflowOf([...fixed, {
    action: 'agree',
    amount_cents: 200
  }]).agreed_cents, 200);
  assert.equal(lastLive([]), -1);
});

test('시간 · 감액 근거 쉬운 말', () => {
  assert.equal(hoursText(86.3667), '86시간 22분');
  assert.equal(hoursText(24), '24시간');
  assert.equal(hoursText(0.83), '50분');
  assert.equal(hoursText(0), '0분');
  assert.equal(hoursText(null), '—');
  assert.match(negoPlain('6조 NOR 뒤 선석 지연(기상, CP 반만 산입 중) — 2025판'), /^기상 때문에/);
  assert.match(negoPlain('6조 NOR 뒤 선석 지연 — 2025판에는'), /^정박지에서 기다린/);
  assert.match(negoPlain('6조 NOR 뒤 선석 지연 — 2025판에는 — 부두가 비어 있었음 2.0시간'), /^선주 SOF는 선석 대기라고/);
  assert.match(negoPlain('7조 정박지→선석 이동 후보(선석 사이 정박지 경유)'), /^선석 사이 정박지/);
  assert.match(negoPlain('7조 정박지→선석 이동 — 체선료 중이라 셈'), /^정박지에서 선석으로/);
  assert.equal(negoPlain('알 수 없는 근거'), null);
});

test('counter without amount shows 금액 없음', () => {
  assert.equal(eventAmountText({ action: 'counter', amount_cents: null }), '금액 없음');
  assert.equal(eventAmountText({ action: 'counter' }), '금액 없음');
  assert.equal(eventAmountText({ action: 'counter', amount_cents: 300 }), usd(300));
  assert.equal(eventAmountText({ action: 'start', amount_cents: null }), '—');
  // 금액 없는 회신은 마지막 역제안액을 지우지 않는다
  const at = '2025-11-01T10:00:00+09:00';
  const w = workflowOf([{ action: 'start', at }, { action: 'offer', amount_cents: 100, at }, { action: 'counter', amount_cents: 300, at }, { action: 'counter', amount_cents: null, at }]);
  assert.equal(w.counter_cents, 300);
});
