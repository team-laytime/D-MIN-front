# 체선료 현황(대시보드)용 지난 청구 기록. 청구액 · 재계산액 · 쟁점 · 선박 · 선주 · 항구는 D-MIN-claim 실제 대조 결과(devclaim 50건 중 목업에 쓴 5건 뺀 45건),
# 접수일 · 합의 · 지급 기록은 업무 기록이라 엔진 출력이 없어 아래 규칙으로 만든 합성 값이다(synthetic). 랜덤 없이 차례(i)로 정한다.
#   python3 tools/demurrage-mock/history.py RUN src/mock/demurrage/history.json     (RUN = from_claim.py 1)의 claim 파이프라인 결과 폴더)
import json, re, subprocess, sys
from datetime import date, timedelta
from pathlib import Path

HOME = Path.home() / 'Desktop'
CLAIM, CONTRACT = HOME / 'D-MIN-claim', HOME / 'D-MIN-contract'
RUN, OUT = Path(sys.argv[1]), Path(sys.argv[2])
USED = {'SYN-CLAIM-603', 'SYN-CLAIM-610', 'SYN-CLAIM-614', 'SYN-CLAIM-802', 'SYN-CLAIM-820'}   # 목업 청구(현재 진행 중으로 따로 있음)
T0 = date(2025, 11, 9)   # 시연 기준일(화면 상단 기준 시각)

key = {c['claim_id']: c for c in json.loads((CLAIM / 'devclaim/SYN-CLAIM-answer-key.json').read_text())['claims']}
sof_vessel = {sid: d['expected']['vessel_name']['value'] for k in ('devsof', 'devsof2') for sid, d in json.loads((CONTRACT / k / 'SYN-SOF-answer-key.json').read_text())['documents'].items()}

def owner_of(cid):
    doc = next((CLAIM / 'devclaim/docs').glob(f'{cid}.*'))
    text = doc.read_text(errors='ignore') if doc.suffix == '.txt' else subprocess.run(['pdftotext', str(doc), '-'], capture_output=True, text=True).stdout
    m = re.search(r'SYN [A-Z][a-z]+(?: [A-Z][a-z]+)* (?:Shipping|Tankers|Maritime|Navigation|Carriers|Shipholding|Marine)(?: (?:Ltd|Inc|S\.A|Co)\.?)?', text)
    return m[0] if m else None

rows = []
ids = sorted(p.stem for p in (RUN / 'reconcile').glob('SYN-CLAIM-*.json') if p.stem not in USED)
for i, cid in enumerate(ids):
    r = json.loads((RUN / 'reconcile' / f'{cid}.json').read_text())
    claimed, recalc = r['claimed']['amount_cents'], r['recalculated']['amount_cents']
    received = date(2025, 6, 2) + timedelta(days=3 * i)                  # 6월 초 ~ 10월 중순
    agreed_on = received + timedelta(days=18 + (7 * i) % 40)              # 접수 뒤 18~57일
    paid_on = agreed_on + timedelta(days=10 + (i % 3) * 5)                # 합의 뒤 10~20일
    share = (0, 0.25, 0.5)[i % 3]                                         # 다툰 몫 중 선주에게 양보한 비율
    agreed = claimed if r['status'] == 'CLEAN' or claimed <= recalc else recalc + round((claimed - recalc) * share)
    stage = 'paid' if paid_on <= T0 else 'agreed' if agreed_on <= T0 else 'negotiating' if received + timedelta(days=7) <= T0 else 'reviewing'
    iso = lambda d: f'{d.isoformat()}T10:00:00+09:00'
    hold = stage == 'negotiating' and not any(x['stage'] == 'on_hold' for x in rows)   # 보류 예시 한 건: 처음 나오는 협상 중 건
    if hold:
        stage = 'on_hold'
    rows.append({'claim_id': cid, 'synthetic': True, 'status': r['status'], 'hold_note': '선주에게 SOF 원본 보완 요청 — 회신 대기' if hold else None, 'hold_at': iso(received + timedelta(days=12)) if hold else None, 'vessel': sof_vessel.get(key[cid]['sof_id']), 'owner': owner_of(cid), 'port': key[cid]['port'],
                 'received_at': iso(received), 'claimed_cents': claimed, 'recalculated_cents': recalc, 'issues': [f['type'] for f in r['findings']],
                 'stage': stage, 'agreed_cents': agreed if stage in ('agreed', 'paid') else None, 'agreed_at': iso(agreed_on) if stage in ('agreed', 'paid') else None,
                 'paid_cents': agreed if stage == 'paid' else None, 'paid_at': iso(paid_on) if stage == 'paid' else None})
OUT.write_text(json.dumps(rows, ensure_ascii=False, indent=1) + '\n', encoding='utf-8')
print(len(rows), 'rows;', {s: sum(x['stage'] == s for x in rows) for s in ('reviewing', 'negotiating', 'on_hold', 'agreed', 'paid')}, 'no owner:', sum(not x['owner'] for x in rows))
