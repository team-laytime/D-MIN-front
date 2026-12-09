import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { FIELDS, dealRows, formOf, similarityText, detectKind, editKind, findInQuote, findQuoteInText, fmtValue, fromDraft, isOriginalValue, ocrLow, toDraft, weatherDeductPct, contractSourceFields } from "../../utils/contract.js";
const load = name => JSON.parse(readFileSync(new URL(`../../mock/contract/${name}.json`, import.meta.url), 'utf8'));
const deals = load('deals');
const dealOf = id => deals.find(d => d.documents.includes(id));
const row = (rows, key) => rows.find(r => r.key === key);
test('기상 조항: 파서 산입 기준 → 계산 공제 기준', () => {
  assert.equal(weatherDeductPct('FULL'), 0);
  assert.equal(weatherDeductPct('HALF'), 50);
  assert.equal(weatherDeductPct('NONE'), 100);
  assert.equal(weatherDeductPct(null), null);
});
test('규칙 추출만 있는 거래는 검토 필수가 없고, 비어 있는 계산 조건은 양식 기본값', () => {
  const rows = dealRows([load('SYN-CP-301'), load('SYN-SC-301')], dealOf('SYN-CP-301'));
  assert.equal(rows.filter(r => r.status === 'review').length, 0);
  assert.equal(row(rows, 'laytime_total_h').value, 84);
  assert.equal(row(rows, 'laytime_total_h').status, 'rule');
  assert.equal(row(rows, 'nor_notice_h').status, 'default');
  assert.equal(row(rows, 'weather').value, 'HALF');
  // C/P에 없는 매매계약서 칸은 매매계약서에서
  assert.equal(row(rows, 'incoterm').src.doc_id, 'SYN-SC-301');
});
test('검토 필수: OCR · LLM · 문서 간 불일치', () => {
  const ocr = dealRows([load('SYN-CP-304'), load('SYN-SC-302')], dealOf('SYN-CP-304'));
  assert.equal(row(ocr, 'laytime_total_h').reason, 'ocr');
  const llm = dealRows([load('SYN-CP-303'), load('SYN-SC-303')], dealOf('SYN-CP-303'));
  assert.equal(row(llm, 'nor_notice_h').reason, 'llm');
  assert.equal(row(llm, 'nor_notice_h').value, 0); // LLM이 0을 뽑았으면 기본값 6으로 덮지 않는다
  assert.equal(row(llm, 'load_laydays_from').reason, 'diff');
  assert.equal(row(llm, 'load_laydays_from').src.doc_id, 'SYN-CP-303');
  assert.equal(row(llm, 'load_laydays_from').sources.length, 2);
});
test('스캔본: 특약 값은 confidence와 상관없이(evidence.ocr), 양식 기본값도 검토 필수(스캔본 특약 미확인)', () => {
  const rows = dealRows([load('SYN-CP-304'), load('SYN-SC-302')], dealOf('SYN-CP-304'));
  const rider = row(rows, 'berth_shift_counts');
  assert.equal(rider.src.section, 'rider');
  assert.equal(rider.src.ev.ocr, true);
  assert.equal(rider.reason, 'ocr');
  const nor = row(rows, 'nor_notice_h');
  assert.equal(nor.reason, 'scan');
  assert.equal(nor.value, 6);
  assert.equal(nor.sources[0].page, 3); // 확인할 곳(스캔 특약 시작 쪽)을 먼저
  assert.equal(nor.src.clause, 'ASBATANKVOY 2025 Part II 6'); // 출처 칸은 값의 출처(양식 조항)
  assert.deepEqual([nor.srcTag, nor.check.doc_id, nor.check.section], ['양식 기본값', 'SYN-CP-304', 'rider']);
  assert.equal(row(rows, 'weather').reason, 'scan');
  // 글자층 있는 C/P가 같이 있으면 기본값은 그냥 양식 기본값, 값도 글자층 쪽에서
  const both = dealRows([load('SYN-CP-304'), load('SYN-CP-302'), load('SYN-SC-302')], dealOf('SYN-CP-304'));
  assert.equal(row(both, 'nor_notice_h').status, 'default');
  assert.equal(row(both, 'laytime_total_h').src.doc_id, 'SYN-CP-302');
});
test('체선료율: 매매계약서가 CP 요율 준용이면 C/P 값이 기준', () => {
  // 스캔 C/P에서 못 읽음(예시: SYN-CP-304의 체선료율을 비움) → 매매계약서 값을 임시로 쓰고 검토 필수
  const unreadCp = load('SYN-CP-304');
  unreadCp.cp.demurrage_rate_per_day = {
    value: null,
    evidence: null
  };
  const vega = row(dealRows([unreadCp, load('SYN-SC-302')], dealOf('SYN-CP-304')), 'demurrage_rate_per_day');
  assert.equal(vega.reason, 'rate');
  assert.equal(vega.value, 46300);
  assert.deepEqual(vega.sources.map(x => x.doc_id), ['SYN-CP-304', 'SYN-SC-302']);
  assert.deepEqual([vega.src.doc_id, vega.srcTag, vega.check.doc_id, vega.check.scan], ['SYN-SC-302', '임시', 'SYN-CP-304', true]);
  // 두 문서 값이 다르면 문서 간 불일치, 적용값은 C/P
  const sc = load('SYN-SC-302');
  sc.sales.demurrage_rate_per_day.value = 47000;
  const diff = row(dealRows([load('SYN-CP-302'), sc], null), 'demurrage_rate_per_day');
  assert.equal(diff.reason, 'diff');
  assert.equal(diff.value, 46300);
  assert.equal(diff.src.doc_id, 'SYN-CP-302');
  // 별도 요율은 다른 계약이라 쓰지 않는다 → C/P에도 값이 없으니 계산 값 없음
  sc.sales.rate_basis.value = '별도';
  const own = row(dealRows([unreadCp, sc], null), 'demurrage_rate_per_day');
  assert.deepEqual([own.status, own.reason, own.value], ['review', 'missing', null]);
});
test('cp_gaps: C/P가 비어 매매계약서 값을 적용값으로, C/P 쪽 원문은 deals의 cp_text', () => {
  const rows = dealRows([load('SYN-CP-307'), load('SYN-SC-306')], dealOf('SYN-CP-307'));
  const r = row(rows, 'demurrage_rate_per_day');
  assert.equal(r.reason, 'diff');
  assert.equal(r.value, 12800);
  assert.equal(r.src.doc_id, 'SYN-SC-306');
  assert.equal(r.sources[0].quote, 'Demurrage per day: To be advised');
});
test('불일치는 두 문서가 다 등록됐을 때만: recap만 있으면 recap 값을 규칙 추출로', () => {
  const rows = dealRows([load('SYN-RECAP-318')], dealOf('SYN-RECAP-318'));
  const r = row(rows, 'demurrage_rate_per_day');
  assert.equal(r.status, 'rule');
  assert.equal(r.value, 42100);
});
test('원문 강조: 숫자·날짜 표기를 바꿔 찾고, 숫자 일부에는 걸리지 않는다', () => {
  assert.deepEqual(findInQuote('Demurrage per day: USD 64,500 per day pro rata', 64500), ['Demurrage per day: USD ', '64,500', ' per day pro rata']);
  assert.equal(findInQuote('Commencing: 14 February 2028', '2028-02-14T00:00:00')[1], '14 February 2028');
  assert.equal(findInQuote('Total laytime: 184 hours', 84), null);
  assert.equal(findInQuote('MT SYN ALTAIR, and', 'SYN ALTAIR')[1], 'SYN ALTAIR');
  assert.equal(findInQuote('laytime begins on tender of NOR', 0), null);
  assert.equal(findInQuote('Commencing: 12.11.2025', '2025-11-12T00:00:00')[1], '12.11.2025');
  assert.equal(findInQuote('LAYCAN : 13-15 NOV 2025', '2025-11-15T16:00:00')[1], '13-15 NOV 2025');
  assert.equal(findInQuote('LAYCAN : 06-08 NOV 2025', '2025-11-06T00:00:00')[1], '06-08 NOV 2025');
  assert.equal(findInQuote('Laydays: 14 NOV 2025 to 16 NOV 2025', '2025-11-16T16:00:00')[1], '16 NOV');
});
test('값 표시와 종류 판정', () => {
  assert.equal(fmtValue({
    fmt: 'usd'
  }, 64500), 'USD 64,500 /일');
  assert.equal(fmtValue({
    fmt: 'weather'
  }, 'FULL'), '전부 산입 (계산 공제 0%)');
  assert.equal(fmtValue({}, 'SHINC_NONREV'), 'SHINC(일요일 · 공휴일 포함), 비가역');
  assert.equal(fmtValue({}, 'PRO_RATA:75000'), '비례 배분 (만재 75,000 t 기준)');
  assert.equal(fmtValue({}, '2028-02-14T00:00:00'), '2028-02-14 00:00');
  assert.equal(detectKind('Fixture recap - SYN RIGEL'), 'recap');
  assert.equal(detectKind('SYN_VEGA_매매확인서.pdf'), 'sales');
  assert.equal(detectKind('SYN_VEGA_CP.pdf'), 'cp');
  assert.equal(detectKind('Fwd_ 선적 일정 문의.eml'), null);
});
test('원본 본문에서 근거 문장 찾기: 시연용으로 옮긴 날짜도 원본(원래 날짜) 줄에 맞춘다', () => {
  const text = 'FIXTURE RECAP\nLAYCAN : 06-08 NOV 2028\nDEM : USD 42,100 PDPR\n';
  const at = q => {
    const r = findQuoteInText(text, q);
    return r && text.slice(r[0], r[1]);
  };
  assert.equal(at('DEM : USD 42,100 PDPR'), 'DEM : USD 42,100 PDPR');
  assert.equal(at('LAYCAN : 16-18 NOV 2025'), 'LAYCAN : 06-08 NOV 2028');
  assert.equal(at('LAYCAN : 16-18 Dec 2025'), 'LAYCAN : 06-08 NOV 2028');
  assert.equal(at('FREIGHT : WS 95'), null);
});
test('원본 본문에서 근거 문장 찾기: 띄어쓰기만 다르면 숫자가 같은 줄을 먼저(같은 설명 줄이 여럿일 때)', () => {
  const text = '07.03.2025 1000 - 08.03.2025 0100  Discharging  counted 0d 15h 00m\n'
    + '08.03.2025 0100 - 08.03.2025 0430  Stopped - STRONG WIND AND SWELL  counted 0d 03h 30m\n'
    + '08.03.2025 0430 - 08.03.2025 1800  Discharging  counted 0d 13h 30m\n';
  const at = q => {
    const r = findQuoteInText(text, q);
    return r && text.slice(r[0], r[1]);
  };
  assert.equal(at('08.03.2025 0430 - 08.03.2025 1800 Discharging counted 0d 13h 30m'), '08.03.2025 0430 - 08.03.2025 1800  Discharging  counted 0d 13h 30m');
  assert.equal(at('07.03.2025 1000 - 08.03.2025 0100 Discharging counted 0d 15h 00m'), '07.03.2025 1000 - 08.03.2025 0100  Discharging  counted 0d 15h 00m');
});
test('계산에 쓰는 값이 비면 검토 필수(계산 값 없음): C/P 빈칸 표기를 근거로', () => {
  const r = row(dealRows([load('SYN-CP-307')], dealOf('SYN-CP-307')), 'demurrage_rate_per_day');
  assert.deepEqual([r.status, r.reason, r.value], ['review', 'missing', null]);
  assert.equal(r.src.quote, 'Demurrage per day: To be advised');
  // 매매계약서가 있으면 지금처럼 문서 간 불일치(C/P 빈칸을 매매계약서 값으로)
  assert.equal(row(dealRows([load('SYN-CP-307'), load('SYN-SC-306')], dealOf('SYN-CP-307')), 'demurrage_rate_per_day').reason, 'diff');
});
test('파서 layout · unread 출력: 특약 범위 · Box M, OCR 못 읽음', () => {
  const cp = load('SYN-CP-304');
  cp.layout = {
    pages: 5,
    sections: {
      part1: [1, 2],
      box_m: [2, 2],
      rider: [3, 5]
    }
  };
  // 허용 정박시간: 라벨 줄은 찾았는데 값을 못 읽음 → 계산 값이라 값을 넣어 끝낸다
  cp.cp.laytime_total_h = {
    value: null,
    evidence: {
      ...cp.cp.laytime_total_h.evidence,
      unread: true
    }
  };
  // 선적 Laydays 개시일: C/P에서 못 읽고 매매계약서 값으로 채움 → 임시, 확인할 곳은 스캔 C/P
  cp.cp.load_laydays_from = {
    value: null,
    evidence: {
      ...cp.cp.load_laydays_from.evidence,
      unread: true
    }
  };
  const rows = dealRows([cp, load('SYN-SC-302')], dealOf('SYN-CP-304'));
  const nor = row(rows, 'nor_notice_h');
  assert.deepEqual([nor.check.page, nor.check.range, nor.check.boxM], [3, [3, 5], [2, 2]]);
  const lt = row(rows, 'laytime_total_h');
  assert.deepEqual([lt.status, lt.reason, lt.value, lt.src.doc_id], ['review', 'unread', null, 'SYN-CP-304']);
  const ld = row(rows, 'load_laydays_from');
  assert.deepEqual([ld.reason, ld.srcTag, ld.src.doc_id, ld.check.doc_id], ['unread', '임시', 'SYN-SC-302', 'SYN-CP-304']);
  // 글자층 C/P 사본이 같이 있으면 그 값이 기준이라 검토 필수가 아니다
  assert.equal(row(dealRows([cp, load('SYN-CP-302'), load('SYN-SC-302')], dealOf('SYN-CP-304')), 'load_laydays_from').status, 'rule');
});
test('값 고치기: 칸 종류마다 입력 꼴, 입력 → 문서 JSON과 같은 꼴', () => {
  const f = k => FIELDS.find(x => x.key === k);
  assert.deepEqual(['dwt', 'weather', 'berth_shift_counts', 'load_laydays_from', 'half_rate_events', 'imo'].map(k => editKind(f(k))), ['number', 'weather', 'bool', 'datetime', 'list', 'text']);
  assert.equal(toDraft(f('load_laydays_from'), '2025-11-13T00:00:00'), '2025-11-13T00:00');
  assert.equal(fromDraft(f('load_laydays_from'), '2025-11-14T08:30'), '2025-11-14T08:30:00');
  assert.equal(fromDraft(f('load_laydays_from'), '14/11'), undefined);
  assert.equal(fromDraft(f('dwt'), '157900'), 157900);
  assert.equal(fromDraft(f('dwt'), '-1'), undefined);
  assert.equal(fromDraft(f('berth_shift_counts'), 'false'), false);
  assert.equal(toDraft(f('half_rate_events'), ['PORT_CONGESTION', '파업']), '항만 혼잡, 파업');
  assert.deepEqual(fromDraft(f('half_rate_events'), '화재, 파업 ,'), ['화재', '파업']);
  assert.equal(toDraft(f('laytime_terms'), 'SHINC_NONREV'), 'SHINC(일요일 · 공휴일 포함), 비가역');
  assert.equal(fromDraft(f('imo'), ' 1007017 '), '1007017');
  assert.equal(fromDraft(f('imo'), '  '), undefined);
});
test('ocrLow: 0.5 미만만 원본 확인, 못 읽은 칸(null)은 표시 없음', () => {
  assert.equal(ocrLow({
    ocr_conf: 0
  }), true);
  assert.equal(ocrLow({
    ocr_conf: 0.5
  }), false);
  assert.equal(ocrLow({
    ocr_conf: null
  }), false);
  assert.equal(ocrLow(undefined), false);
});
test('양식 기억: method memory 칸은 늘 표시, 확인 문서 2건 전(form_memory ok false)엔 검토 필수, OCR이 먼저', () => {
  // shortcut: 파서 목업 16건에는 아직 양식 기억 칸이 없어(form null) 한 칸만 꾸며서 본다. 파서가 합성 예시를 주면 그 출력으로 바꾼다
  const withMemory = (doc, key, ok, detail) => {
    const d = structuredClone(doc);
    const c = d.cp[key];
    c.evidence = {
      ...c.evidence,
      method: 'memory'
    };
    c.checks = [...(c.checks ?? []), {
      name: 'form_memory',
      ok,
      detail
    }];
    d.form = {
      id: 'F3',
      similarity: 0.93,
      checked_docs: ok ? 2 : 1,
      fields: 1
    };
    return d;
  };
  const sc = load('SYN-SC-301');
  const learning = row(dealRows([withMemory(load('SYN-CP-301'), 'laytime_total_h', false, '양식 기억 값: 같은 양식에서 사람이 확인한 문서 1건(2건 전에는 확인)'), sc], dealOf('SYN-CP-301')), 'laytime_total_h');
  assert.deepEqual([learning.status, learning.reason, learning.memory], ['review', 'memory', true]);
  assert.match(learning.note, /확인한 문서 1건/);
  const trusted = row(dealRows([withMemory(load('SYN-CP-301'), 'laytime_total_h', true, null), sc], dealOf('SYN-CP-301')), 'laytime_total_h');
  assert.deepEqual([trusted.status, trusted.reason, trusted.memory], ['rule', null, true]);
  // 기억으로 채우지 않은 칸은 그대로
  assert.ok(!row(dealRows([load('SYN-CP-301'), sc], dealOf('SYN-CP-301')), 'laytime_total_h').memory);
  assert.equal(formOf(load('SYN-CP-301')), null);
  assert.deepEqual([similarityText(0.93), similarityText(0.72)], ['매우 비슷함', '비슷함']);
});
test('목업 파서 출력에 원문 경로(source · work)가 없다', () => {
  for (const id of ['SYN-CP-301', 'SYN-CP-304', 'SYN-CP-315', 'SYN-SC-301', 'SYN-RECAP-305']) {
    const d = load(id);
    assert.ok(!('source' in d) && !('work' in d), id);
    assert.ok(!JSON.stringify(d).includes('/Users/'), id);
  }
});
test('양식 기억 목업(파서 실제 출력): F1 칸은 표시만, F2 칸(확인 문서 1건)은 검토 필수', () => {
  // tools/contract-mock/form_memory.py: C/P 312(F1, 확인 문서 2건) · 매매계약서 310 · 312(F2, 1건)
  const docs = ['SYN-CP-312', 'SYN-RECAP-318', 'SYN-SC-310'].map(load);
  assert.deepEqual([formOf(docs[0]).id, formOf(docs[0]).checked_docs, formOf(docs[2]).id, formOf(docs[2]).checked_docs], ['F1', 2, 'F2', 1]);
  const rows = dealRows(docs, dealOf('SYN-CP-312'));
  const mem = rows.filter(r => r.memory);
  assert.ok(mem.length > 0);
  for (const r of mem) {
    const fromSc = r.src.kind === 'sales';
    assert.equal(r.reason === 'memory', fromSc, r.key); // F2(매매계약서)는 확인 필요, F1(C/P)은 표시만
  }
  assert.ok(mem.some(r => r.reason === 'memory'));
  const ids = JSON.parse(readFileSync(new URL("../../mock/contract/forms.json", import.meta.url), 'utf8')).map(f => f.id);
  assert.deepEqual(ids, ['F1', 'F2']);
  assert.equal(formOf(load('SYN-CP-301')), null); // 처음부터 등록된 문서는 양식 기억 전 추출
});
test('두 엔진 값 다름: 파서 교차 검사(two_engines ok false)는 검토 필수, 못 읽음(null)은 표시 안 함', () => {
  // SYN-CP-315(파서 최신 출력): 체선료율을 비전 OCR은 21,350(원본과 같음), tesseract는 21,390으로 읽음
  const rows = dealRows([load('SYN-CP-315')], dealOf('SYN-CP-315'));
  const rate = row(rows, 'demurrage_rate_per_day');
  assert.deepEqual([rate.value, rate.status, rate.reason], [21350, 'review', 'engines']);
  assert.match(rate.note, /다른 엔진 tesseract: USD 21,390/);
  // 두 번째 엔진이 값을 못 읽은 칸(ok null)은 OCR 판독 이유 그대로
  assert.equal(row(rows, 'vessel_name').reason, 'ocr');
});

test('contractSourceFields: 계약에서 덮은 칸을 화면 이름으로 적는다', () => {
  assert.equal(contractSourceFields({ dealId: 1, label: 'SYN BOREAS 2026-03', fields: ['demurrageRate', 'weatherDeduct', 'noticeHours'] }), '일 체선료 · 기상 공제 · NOR 뒤 개시');
});

test('형식 검사 실패: 파서 칸 검사(ok false)는 검토 필수, 걸린 검사는 메모에', () => {
  const cp = load('SYN-CP-301');
  cp.cp.imo.checks = [...(cp.cp.imo.checks ?? []), { name: 'imo_check_digit', ok: false, detail: 'IMO 끝자리(검사 숫자)가 맞지 않음' }];
  const rows = dealRows([cp, load('SYN-SC-301')], dealOf('SYN-CP-301'));
  const imo = row(rows, 'imo');
  assert.deepEqual([imo.status, imo.reason], ['review', 'check']);
  assert.match(imo.note, /IMO 끝자리/);
  assert.equal(rows.filter(r => r.status === 'review').length, 1);
});

// 원문 값으로 되돌린 저장은 「직접 수정」이 아니라 「원문과 일치」로 남긴다(같은지는 입력 칸 글자로 견줌).
test('고친 값이 원문과 같은지', () => {
  const rate = { key: 'demurrage_rate_per_day', fmt: 'usd', value: 70000 };
  assert.equal(isOriginalValue(rate, 70000), true);
  assert.equal(isOriginalValue(rate, 72000), false);
  const until = { key: 'laydays_to', fmt: null, value: '2025-10-09T00:00:00' };
  assert.equal(isOriginalValue(until, '2025-10-09 00:00'), true);
  assert.equal(isOriginalValue({ key: 'charterer', fmt: null, value: null }, 'ACME'), false);
});
