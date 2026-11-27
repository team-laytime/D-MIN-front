# 다시 만들기: python3 tools/demurrage-mock/gen_demurrage.py src/mock/demurrage
# 체선료 청구 검토 목업(SYNTHETIC) v2. 선박 · 선주 · 체선료율 · 허용 시간은 계약 화면 목업(src/mock/contract)의 C/P와 맞춘다.
# 처음부터 있는 청구 5건 + pool(올리면 생기는 청구 SYN-DC-2506, SOF를 받은 뒤의 SYN-DC-2505).
import json, os, sys
from datetime import datetime, timedelta, timezone

OUT = sys.argv[1]
KST = timezone(timedelta(hours=9))
def t(s): return datetime.strptime(s, '%Y-%m-%d %H:%M').replace(tzinfo=KST)
def iso(d): return d.isoformat()
def hrs(a, b): return round((t(b) - t(a)).total_seconds() / 3600, 2)
def cents(h, rate): return round(h / 24 * rate)

def line(no, a, b, desc, ratio=1, rf=1, page=2, review=(), stated=None, source='rule'):
    h = hrs(a, b) if stated is None else stated
    return {'id': f'e{no}', 'line_no': no, 'start': iso(t(a)), 'end': iso(t(b)), 'description': desc, 'counted_ratio': ratio,
            'rate_factor': rf, 'hours': h, 'hours_counted': round(h * ratio, 2), 'quote': f"{t(a):%d %b %Y %H%M} - {t(b):%d %b %Y %H%M}  {desc}  {h:.2f}",
            'page': page, 'arith_mismatch': stated is not None and abs(stated - hrs(a, b)) > 0.01, 'review': list(review), 'source': source}

def totals(lines, start, end, allow, rate, page=3, used=None):
    used = round(sum(l['hours_counted'] for l in lines), 2) if used is None else used
    over = round(max(0, used - allow), 2)
    amt = cents(over, rate)
    return {'laytime_start': iso(t(start)), 'laytime_end': iso(t(end)), 'used_h': used, 'allowance_h': allow, 'over_h': over, 'billed_h': over,
            'rate_per_day_cents': rate, 'amount_cents': amt,
            'amount_quote': {'quote': f'Demurrage {over:.2f} hrs @ USD {rate / 100:,.2f} PDPR = USD {amt / 100:,.2f}', 'page': page}, 'arith_mismatch': False}

def rec(start, basis, end, expiry, used, allow, rate):
    over = round(max(0, used - allow), 2)
    return {'laytime_start': iso(t(start)), 'start_basis': basis, 'laytime_end': iso(t(end)), 'laytime_expiry': iso(t(expiry)),
            'used_h': used, 'over_h': over, 'rate_per_day_cents': rate, 'amount_cents': cents(over, rate)}
NO_REC = {'laytime_start': None, 'start_basis': None, 'laytime_end': None, 'laytime_expiry': None, 'used_h': None, 'over_h': None, 'rate_per_day_cents': None, 'amount_cents': None}

# 받은 서류: kind = invoice | laytime | sof | nor | lop. 처음 청구는 선주 메일 한 통(첨부 여러 개)으로 받았다고 본다.
def docs(meta, kinds, at=None, by='선주 메일'):
    name = {'invoice': 'Demurrage_Invoice.pdf', 'laytime': 'Laytime_Statement.pdf', 'sof': 'SOF.pdf', 'nor': 'NOR.pdf', 'lop': 'LOP.pdf'}
    v = meta['vessel'].split()[-1]
    return [{'kind': k, 'name': f"SYN_{v}_{name[k]}", 'at': at or meta['received'], 'by': by} for k in kinds]

def md(meta, body):
    return f"> SYNTHETIC — 합성 데이터로 만든 시연용 의견서입니다.\n\n# Laytime / Demurrage comments — {meta['id']}\n\n**Vessel** {meta['vessel']} · **Owner** {meta['owner']} · **Port** {meta['port']}\n\n{body}"

def run(meta, lines, tot, rc, findings=(), nego=(), under=(), unexpl=(), blockers=(), warnings=(), ded=None, review=(), checks=None, edits=None, opinion_md='', documents=()):
    claimed = {k: tot[k] for k in ('laytime_start', 'laytime_end', 'used_h', 'over_h', 'rate_per_day_cents', 'amount_cents')}
    status = meta['status']
    ext = {'claim_lines': lines, 'claim_totals': tot, 'review': list(review),
           'checks': checks or {'lines_ok': True, 'continuity_ok': True, 'required_ok': True, 'totals_ok': True},
           'source': 'SYNTHETIC laytime statement + invoice (tesseract + rules)', 'port': meta['port'], 'port_tz': meta['tz']}
    if ded: ext['deduction_form'] = ded
    r = {'claim_id': meta['id'], 'synthetic': True, 'vessel': meta['vessel'], 'owner': meta['owner'], 'received_at': meta['received'], 'cp_ref': meta['cp'],
         'documents': list(documents),
         'extract': ext,
         'reconcile': {'status': status, 'claimed': claimed, 'recalculated': rc,
                       'total_diff_cents': None if rc['amount_cents'] is None else claimed['amount_cents'] - rc['amount_cents'],
                       'findings': list(findings), 'unexplained': list(unexpl), 'under_claims': list(under), 'nego_points': list(nego)},
         'pipeline': {'blockers': list(blockers), 'warnings': list(warnings), 'extract_review': [x for l in lines for x in l['review']] + list(review), 'source': 'SYNTHETIC mock'},
         'opinion': {'status': status, 'pay_cents': rc['amount_cents']},
         'opinion_md': opinion_md,
         'claim_input': {'invoice': documents and next((d['name'] for d in documents if d['kind'] == 'invoice'), None), 'laytime_statement': next((d['name'] for d in documents if d['kind'] == 'laytime'), None),
                         'sof': next((d['name'] for d in documents if d['kind'] == 'sof'), None), 'cp': meta['cp']}}
    if edits: r['seed_edits'] = edits
    return r

out, pool = [], []

# 1. CLEAN — SYN ALTAIR / SYN-CP-301 (84h, USD 64,500/일, NOR + 6h)
m = {'id': 'SYN-DC-2501', 'vessel': 'SYN ALTAIR', 'owner': 'SYN Northlight VLCC Owning Ltd.', 'cp': 'SYN-CP-301', 'port': 'Ulsan', 'tz': 'Asia/Seoul', 'status': 'CLEAN', 'received': '2025-11-03T10:12:00+09:00'}
R = 6450000
L = [line(1, '2025-10-02 06:00', '2025-10-02 18:00', 'Laytime commenced (NOR + 6 hrs)'),
     line(2, '2025-10-02 18:00', '2025-10-03 02:00', 'Hoses connected, commenced discharging'),
     line(3, '2025-10-03 02:00', '2025-10-04 14:00', 'Discharging'),
     line(4, '2025-10-04 14:00', '2025-10-05 20:00', 'Discharging'),
     line(5, '2025-10-05 20:00', '2025-10-06 08:00', 'Discharging completed, hoses off 0800', page=3)]
T = totals(L, '2025-10-02 06:00', '2025-10-06 08:00', 84, R)
out.append(run(m, L, T, rec('2025-10-02 06:00', 'NOR + 6h', '2025-10-06 08:00', '2025-10-05 18:00', 98, 84, R), documents=docs(m, ['invoice', 'laytime', 'sof', 'nor']),
               opinion_md=md(m, "## Summary\n\nWe have checked the laytime statement against the SOF and the charter party. **No discrepancies found.**\n\n- Laytime used: 98.00 hrs, allowance 84.00 hrs\n- Time on demurrage: 14.00 hrs\n- Amount agreed: **USD 37,625.00**\n\nPayment will be arranged in the next payment run.")))

# 2. DISPUTED — SYN DENEB / SYN-CP-303 (60h, USD 24,100/일, NOR + 0h), 선적항 Sikka(인도, +05:30)
m = {'id': 'SYN-DC-2502', 'vessel': 'SYN DENEB', 'owner': 'SYN Keppelview Product Tankers Pte. Ltd.', 'cp': 'SYN-CP-303', 'port': 'Sikka', 'tz': 'Asia/Kolkata', 'status': 'DISPUTED', 'received': '2025-11-05T15:40:00+09:00'}
R = 2410000
L = [line(1, '2025-10-11 02:00', '2025-10-11 08:00', 'Laytime commenced'),
     line(2, '2025-10-11 08:00', '2025-10-11 11:00', 'Shifting from anchorage to berth'),
     line(3, '2025-10-11 11:00', '2025-10-12 23:00', 'Loading'),
     line(4, '2025-10-12 23:00', '2025-10-13 05:00', 'Rain stoppage (half time)', ratio=0.5, page=3),
     line(5, '2025-10-13 05:00', '2025-10-14 11:00', 'Loading completed, hoses off 1100', page=3)]
T = totals(L, '2025-10-11 02:00', '2025-10-14 11:00', 60, R)
F = [{'type': 'START_BEFORE_NOR', 'line_nos': [1], 'hours_diff': 4, 'amount_impact_cents': cents(4, R), 'depends_on': None, 'alternatives': [],
      'note': 'NOR 2025-10-11 06:00 제출, C/P상 NOR 즉시 기산. 청구는 02:00부터 셈'},
     {'type': 'SHIFT_COUNTED', 'line_nos': [2], 'hours_diff': 3, 'amount_impact_cents': cents(3, R), 'depends_on': None, 'alternatives': [],
      'note': '정박지 → 선석 이동 시간은 C/P상 산입하지 않음'}]
N = [{'doc_id': 'SYN-SOF-2502', 'seq': 1, 'kind': 'PUMP_SLOW', 'start': iso(t('2025-10-12 03:00')), 'end': iso(t('2025-10-12 09:00')), 'hours': 6, 'hours_in_laytime': 0,
      'reason': '선적 펌프 압력이 보증값(100 psi)보다 낮았던 구간', 'basis': 'C/P 펌프 보증 조항(SYNTHETIC Cl. 18)', 'in_default': False, 'strength': '약', 'reduce_cents': cents(6, R),
      'quote': '0300-0900 Shore reports manifold pressure 72 psi'},
     {'doc_id': 'SYN-SOF-2502', 'seq': 2, 'kind': 'OWNER_DELAY', 'start': iso(t('2025-10-13 20:00')), 'end': iso(t('2025-10-13 22:00')), 'hours': 2, 'hours_in_laytime': 0,
      'reason': '선박 서류 미비로 작업 대기', 'basis': 'C/P 선주 사유 대기 조항(SYNTHETIC Cl. 7)', 'in_default': False, 'strength': '강', 'reduce_cents': cents(2, R),
      'quote': '2000-2200 Awaiting vessel cargo documents'}]
U = [{'kind': 'WEATHER_FULL', 'line_nos': [4], 'hours': 3, 'amount_cents': cents(3, R), 'reason': '비 정지 6시간을 절반만 셈 — 계약상 전부 셀 수도 있음'}]
out.append(run(m, L, T, rec('2025-10-11 06:00', 'NOR + 0h', '2025-10-14 11:00', '2025-10-14 00:00', 71, 60, R), findings=F, nego=N, under=U, documents=docs(m, ['invoice', 'laytime', 'sof', 'nor']),
               opinion_md=md(m, f"## Summary\n\nClaimed **USD {T['amount_cents'] / 100:,.2f}**. Our calculation **USD {cents(11, R) / 100:,.2f}**.\n\n## Points\n\n1. **Laytime commencement** — NOR tendered 11 Oct 0600 hrs; laytime counts from NOR, not from 0200 hrs. (4.00 hrs)\n2. **Shifting** — shifting from anchorage to berth is not to count as laytime. (3.00 hrs)\n\nWe propose to settle the undisputed amount now and discuss the remaining items.")))

# 3. NEEDS_REVIEW — SYN VEGA / SYN-CP-304 스캔 (72h, USD 46,300/일)
m = {'id': 'SYN-DC-2503', 'vessel': 'SYN VEGA', 'owner': 'SYN Ionian Crude Carriers S.A.', 'cp': 'SYN-CP-304', 'port': 'Ulsan', 'tz': 'Asia/Seoul', 'status': 'NEEDS_REVIEW', 'received': '2025-11-07T09:05:00+09:00'}
R = 4630000
L = [line(1, '2025-10-20 10:00', '2025-10-21 04:00', 'Laytime commenced'),
     line(2, '2025-10-21 04:00', '2025-10-21 10:00', 'Awaiting shore tank', review=['ocr_low']),
     line(3, '2025-10-21 10:00', '2025-10-22 22:00', 'Discharging', stated=34, review=['arith']),
     line(4, '2025-10-22 23:00', '2025-10-23 02:00', "Ship's pump breakdown", page=3, review=['gap', 'llm'], source='llm'),
     line(5, '2025-10-23 02:00', '2025-10-23 20:00', 'Discharging completed, hoses off', page=3, review=['ocr_low'])]
T = totals(L, '2025-10-20 10:00', '2025-10-23 20:00', 72, R)
F = [{'type': 'SHIP_STOP_COUNTED', 'line_nos': [4], 'hours_diff': 3, 'amount_impact_cents': cents(3, R), 'depends_on': '4번 줄 설명(AI 판독) 확인',
      'alternatives': [{'if': '선박 사유가 아니면', 'hours_diff': 0, 'amount_impact_cents': 0}], 'note': '선박 펌프 고장 시간은 산입하지 않음'}]
U = [{'kind': 'ARITH', 'line_nos': [3], 'hours': 2, 'amount_cents': cents(2, R), 'reason': '3번 줄 시각 차는 36시간인데 34시간으로 적음'}]
X = [{'kind': 'gap', 'line_nos': [3, 4], 'hours': 1}]
seed = [{'op': 'confirm', 'id': 'e1', 'by': '지불 담당 E', 'at': '2025-11-07T11:20:00+09:00'},
        {'op': 'set_line', 'id': 'e2', 'field': 'end', 'from': '2025-10-21T09:00:00+09:00', 'to': '2025-10-21 05:00', 'reason': 'SOF 대조', 'by': '지불 담당 E', 'at': '2025-11-07T11:24:00+09:00'},
        {'op': 'set_line', 'id': 'e5', 'field': 'counted_ratio', 'to': 0.7, 'by': '지불 담당 E', 'at': '2025-11-07T11:26:00+09:00'}]
out.append(run(m, L, T, rec('2025-10-20 10:00', 'NOR + 6h', '2025-10-23 20:00', '2025-10-23 14:00', 78, 72, R), findings=F, under=U, unexpl=X,
               review=['invoice_total_ocr'], checks={'lines_ok': False, 'continuity_ok': False, 'required_ok': True, 'totals_ok': True}, edits=seed,
               warnings=['line_llm'], documents=docs(m, ['invoice', 'laytime', 'sof', 'nor']),
               opinion_md=md(m, f"## Draft — review pending\n\nSome lines of the laytime statement could not be read reliably. Figures below may change after review.\n\n- Claimed: **USD {T['amount_cents'] / 100:,.2f}**\n- Our calculation: **USD {cents(6, R) / 100:,.2f}**\n\n1. **Ship's pump breakdown** (line 4) — time lost due to ship's equipment does not count. (3.00 hrs)")))

# 4. 공제형 — SYN ARCTURUS / SYN-CP-307 (48h, USD 12,800/일 — 계약 화면에서 C/P · 매매 확인서 요율이 달라 검토 남음)
m = {'id': 'SYN-DC-2504', 'vessel': 'SYN ARCTURUS', 'owner': 'SYN Valletta Chemical Shipping Ltd.', 'cp': 'SYN-CP-307', 'port': 'Ulsan', 'tz': 'Asia/Seoul', 'status': 'DISPUTED', 'received': '2025-11-08T08:30:00+09:00'}
R = 1280000
gross = {'start': iso(t('2025-11-01 08:00')), 'end': iso(t('2025-11-04 02:00')), 'hours': hrs('2025-11-01 08:00', '2025-11-04 02:00'),
         'quote': 'Time used: 01 Nov 0800 to 04 Nov 0200 = 66.00 hrs', 'page': 2}
items = [{'id': 'd1', 'kind': 'deduction', 'start': iso(t('2025-11-01 20:00')), 'end': iso(t('2025-11-02 00:00')), 'hours': 4, 'percent': 100, 'rate_factor': 1,
          'description': 'Shifting to berth', 'quote': 'Less: shifting 2000-2400 4.00 hrs', 'page': 2, 'review': []},
         {'id': 'd2', 'kind': 'deduction', 'start': iso(t('2025-11-03 06:00')), 'end': iso(t('2025-11-03 12:00')), 'hours': 6, 'percent': 50, 'rate_factor': 1,
          'description': 'Rain, half time', 'quote': 'Less: rain 0600-1200 6.00 hrs @ 50%', 'page': 2, 'review': ['ocr_low']},
         {'id': 'a1', 'kind': 'addition', 'start': iso(t('2025-11-04 02:00')), 'end': iso(t('2025-11-04 03:00')), 'hours': 1, 'percent': 100, 'rate_factor': 1,
          'description': 'Hose disconnection', 'quote': 'Add: hose disconnection 0200-0300 1.00 hrs', 'page': 2, 'review': []}]
net = round(gross['hours'] - 4 - 3 + 1, 2)
ded = {'gross': gross, 'items': items, 'net_hours': net, 'net_quote': f'Net time used {net:.2f} hrs', 'net_page': 2}
L = [{'id': 'g1', 'line_no': 1, 'start': gross['start'], 'end': gross['end'], 'description': 'Total time (gross)', 'counted_ratio': 1, 'rate_factor': 1,
      'hours': gross['hours'], 'hours_counted': gross['hours'], 'quote': gross['quote'], 'page': 2, 'arith_mismatch': False, 'review': [], 'derived': True, 'source_id': 'gross'}]
for i, it in enumerate(items):
    sign = -1 if it['kind'] == 'deduction' else 1
    L.append({'id': f'g{i + 2}', 'line_no': i + 2, 'start': it['start'], 'end': it['end'], 'description': it['description'], 'counted_ratio': it['percent'] / 100,
              'rate_factor': it['rate_factor'], 'hours': it['hours'], 'hours_counted': round(sign * it['hours'] * it['percent'] / 100, 2), 'quote': it['quote'], 'page': it['page'],
              'arith_mismatch': False, 'review': [], 'derived': True, 'source_id': it['id']})
T = totals(L, '2025-11-01 08:00', '2025-11-04 03:00', 48, R, page=2, used=net)
F = [{'type': 'AFTER_HOSE_OFF', 'line_nos': [1], 'hours_diff': 4, 'amount_impact_cents': cents(4, R), 'depends_on': None, 'alternatives': [],
      'note': 'SOF상 호스 분리 11-03 22:00. 그 뒤 4시간을 셈'}]
out.append(run(m, L, T, rec('2025-11-01 08:00', 'NOR + 6h', '2025-11-03 22:00', '2025-11-03 15:00', round(net - 4, 2), 48, R), findings=F, ded=ded, documents=docs(m, ['invoice', 'laytime', 'sof', 'nor']),
               opinion_md=md(m, f"## Summary\n\nClaimed **USD {T['amount_cents'] / 100:,.2f}**. Our calculation **USD {cents(net - 4 - 48, R) / 100:,.2f}**.\n\n1. **Time after hoses off** — hoses were disconnected at 2200 hrs on 3 Nov per the SOF; time thereafter does not count. (4.00 hrs)")))

# 5. ERROR(SOF 없음) — SYN RIGEL / SYN-CP-305 (72h, USD 36,800/일). SOF를 받으면 pool의 「SOF 받은 뒤」로 바뀐다.
m = {'id': 'SYN-DC-2505', 'vessel': 'SYN RIGEL', 'owner': 'SYN Windward Energy Tankers Inc.', 'cp': 'SYN-CP-305', 'port': 'Ulsan', 'tz': 'Asia/Seoul', 'status': 'ERROR', 'received': '2025-11-08T16:50:00+09:00'}
R = 3680000
L = [line(1, '2025-10-26 07:00', '2025-10-27 07:00', 'Laytime commenced'),
     line(2, '2025-10-27 07:00', '2025-10-29 19:00', 'Discharging', page=2),
     line(3, '2025-10-29 19:00', '2025-10-30 03:00', 'Hoses off, documents', page=3)]
T = totals(L, '2025-10-26 07:00', '2025-10-30 03:00', 72, R)
D5 = docs(m, ['invoice', 'laytime', 'nor'])
out.append(run(m, L, T, NO_REC, blockers=['sof_missing'], documents=D5,
               opinion_md=md(m, "## Not reconciled\n\nThe statement of facts for this call has not been received, so the claim cannot be checked yet.")))
m2 = {**m, 'status': 'DISPUTED'}
F = [{'type': 'AFTER_HOSE_OFF', 'line_nos': [3], 'hours_diff': 4, 'amount_impact_cents': cents(4, R), 'depends_on': None, 'alternatives': [],
      'note': 'SOF상 호스 분리 10-29 23:00. 그 뒤 4시간(서류 작업)을 셈'}]
r5 = run(m2, L, T, rec('2025-10-26 07:00', 'NOR + 6h', '2025-10-29 23:00', '2025-10-29 07:00', 88, 72, R), findings=F, documents=D5,
         opinion_md=md(m2, f"## Summary\n\nClaimed **USD {T['amount_cents'] / 100:,.2f}**. Our calculation **USD {cents(16, R) / 100:,.2f}** (checked against the SOF received later).\n\n1. **Time after hoses off** — hoses were disconnected at 2300 hrs on 29 Oct per the SOF; documentation time thereafter does not count. (4.00 hrs)"))
r5['reconcile']['findings'][0]['amount_impact_cents'] = r5['reconcile']['total_diff_cents']  # 반올림 차이 없이 차이 = 쟁점 합
r5['claim_id'] = 'SYN-DC-2505'
pool.append(('SYN-DC-2505-sof', r5))

# pool: 새로 받는 청구 — SYN BELLATRIX / SYN-CP-312 (계약 화면에서는 올려야 등록되는 C/P)
m = {'id': 'SYN-DC-2506', 'vessel': 'SYN BELLATRIX', 'owner': 'SYN Lonestar Aframax Ltd.', 'cp': 'SYN-CP-312', 'port': 'Ulsan', 'tz': 'Asia/Seoul', 'status': 'DISPUTED', 'received': None}
R = 4070000
L = [line(1, '2025-11-02 04:00', '2025-11-03 10:00', 'Laytime commenced (NOR + 6 hrs)'),
     line(2, '2025-11-03 10:00', '2025-11-03 16:00', 'Rain stoppage'),
     line(3, '2025-11-03 16:00', '2025-11-05 16:00', 'Discharging completed, hoses off 1600', page=3)]
T = totals(L, '2025-11-02 04:00', '2025-11-05 16:00', 72, R)
F = [{'type': 'WEATHER_HALF_NOT_APPLIED', 'line_nos': [2], 'hours_diff': 3, 'amount_impact_cents': cents(3, R), 'depends_on': None, 'alternatives': [],
      'note': 'C/P상 악천후 시간은 절반만 산입'}]
pool.append(('SYN-DC-2506', run(m, L, T, rec('2025-11-02 04:00', 'NOR + 6h', '2025-11-05 16:00', '2025-11-05 07:00', 81, 72, R), findings=F,
               documents=docs(m, ['invoice', 'laytime', 'sof', 'nor'], at=None, by=None),
               opinion_md=md(m, f"## Summary\n\nClaimed **USD {T['amount_cents'] / 100:,.2f}**. Our calculation **USD {cents(9, R) / 100:,.2f}**.\n\n1. **Weather** — rain stoppage counts as half time per the charter party. (3.00 hrs)"))))

os.makedirs(os.path.join(OUT, 'pool'), exist_ok=True)
for r in out: json.dump(r, open(os.path.join(OUT, f"{r['claim_id']}.json"), 'w'), ensure_ascii=False, indent=1)
for name, r in pool: json.dump(r, open(os.path.join(OUT, 'pool', f"{name}.json"), 'w'), ensure_ascii=False, indent=1)
for r in out + [p[1] for p in pool]:
    c = r['reconcile']
    f = sum(x['amount_impact_cents'] for x in c['findings']) - sum(u['amount_cents'] for u in c['under_claims'] if u['kind'] == 'ARITH')
    print(r['claim_id'], r['vessel'], c['status'], c['claimed']['amount_cents'], c['recalculated']['amount_cents'], c['total_diff_cents'], 'ok' if c['total_diff_cents'] in (None, f) else f'MISMATCH {f}')
