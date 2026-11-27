# 체선료 지불 담당 목업 = D-MIN-claim 실제 출력(합성 devclaim · devclaim8, 규칙만, LLM 없음)을 날짜만 옮겨 가져온다.
# 값 · 칸 이름 · 사유 문자열 · 의견서는 claim 레포 함수가 만든 그대로다. 화면용으로 더하는 칸은 FRONT_ONLY뿐.
#
# 1) claim 레포에서 파이프라인을 돌려 둔다(약 8분, 결과는 레포 밖 RUN 폴더에):
#    cd D-MIN-claim && PYTHONPATH=src .venv/bin/python -m claim.pipeline --key devclaim/SYN-CLAIM-answer-key.json --docs devclaim/docs \
#      --sofs ../D-MIN-contract/devsof/SYN-SOF-answer-key.json ../D-MIN-contract/devsof2/SYN-SOF-answer-key.json --out RUN
#    PYTHONPATH=src .venv/bin/python -m claim.extract devclaim8/tune/docs/SYN-CLAIM-9605.pdf --ports data/devclaim8_tune_ports.json \
#      --no-llm --out RUN/extract8 --work RUN/work
# 2) claim 레포의 파이썬으로 이 파일을 돌린다:
#    ../D-MIN-claim/.venv/bin/python tools/demurrage-mock/from_claim.py RUN src/mock/demurrage
import itertools, json, os, re, subprocess, sys
from datetime import date, timedelta
from pathlib import Path

HOME = Path.home() / 'Desktop'
CLAIM = Path(os.environ.get('DMIN_CLAIM', HOME / 'D-MIN-claim'))
CONTRACT = Path(os.environ.get('DMIN_CONTRACT', HOME / 'D-MIN-contract'))
sys.path.insert(0, str(CLAIM / 'src'))
from claim.pipeline import after_extract, load_sofs, manifest_from_key  # noqa: E402
from claim import review  # noqa: E402

RUN, OUT = Path(sys.argv[1]), Path(sys.argv[2])
FRONT_ONLY = ('synthetic', 'vessel', 'owner', 'received_at', 'sof_ref', 'cp_terms', 'documents', 'scenarios', 'seed_edits', 'items_real')

items = {i['claim_id']: i for i in manifest_from_key(CLAIM / 'devclaim/SYN-CLAIM-answer-key.json', CLAIM / 'devclaim/docs')}
sofs = {s['sof_id']: s for s in load_sofs([CONTRACT / 'devsof/SYN-SOF-answer-key.json', CONTRACT / 'devsof2/SYN-SOF-answer-key.json'])}

# 날짜 옮기기: 요일이 계산(SHINC 등)에 닿으므로 7일 단위. 문서에 나오는 꼴: YYYY-MM-DD, DD.MM.YYYY, DD.MM.YY, DD-Mon-YYYY
MON = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec']
def shift_text(s, d):
    def safe(f):
        def g(m):
            try: return f(m)
            except ValueError: return m[0]
        return g
    s = re.sub(r'\b(\d{4})-(\d{2})-(\d{2})', safe(lambda m: (date(int(m[1]), int(m[2]), int(m[3])) + d).isoformat()), s)
    def dmy(m):
        two = len(m[3]) == 2
        x = date(2000 + int(m[3]) if two else int(m[3]), int(m[2]), int(m[1])) + d
        return f'{x.day:02d}.{x.month:02d}.' + (f'{x.year % 100:02d}' if two else str(x.year))
    s = re.sub(r'\b(\d{2})\.(\d{2})\.(\d{4}|\d{2})\b', safe(dmy), s)
    def dmony(m):
        x = date(int(m[3]), MON.index(m[2]) + 1, int(m[1])) + d
        return f'{x.day:0{len(m[1])}d}-{MON[x.month - 1]}-{x.year}'
    return re.sub(r'\b(\d{1,2})-(' + '|'.join(MON) + r')-(\d{4})\b', safe(dmony), s)

def walk(x, d):
    if isinstance(x, dict): return {k: walk(v, d) for k, v in x.items()}
    if isinstance(x, list): return [walk(v, d) for v in x]
    return shift_text(x, d) if isinstance(x, str) else x

def delta(end_iso, target):
    days = (date.fromisoformat(target) - date.fromisoformat(end_iso[:10])).days
    return timedelta(days=round(days / 7) * 7)

def doc_text(path):
    p = Path(path)
    return p.read_text(encoding='utf-8', errors='ignore') if p.suffix == '.txt' else subprocess.run(['pdftotext', str(p), '-'], capture_output=True, text=True).stdout

def owner_of(path):
    m = re.search(r'SYN [A-Z][a-z]+(?: [A-Z][a-z]+)* (?:Shipping|Tankers|Maritime|Navigation|Carriers|Shipholding|Marine)(?: (?:Ltd|Inc|S\.A|Co)\.?)?', doc_text(path))
    return m[0] if m else None

def scenarios(it, sof, run):
    """쟁점 · 감액 후보 켜고 끄는 모든 조합의 실제 scenario() 값. 열쇠 = '양보한 쟁점,…|주장한 감액 후보,…'(정렬)."""
    base = review.scenario(it, sof, run, {})
    if base['amount_cents'] is None:
        return {'|': base}
    keys = [p['key'] for p in base['per_item']]
    finds, negos = [k for k in keys if '#' not in k], [k for k in keys if '#' in k]
    assert len(finds) + len(negos) <= 7, 'too many combos'
    out = {}
    for fc in itertools.product([0, 1], repeat=len(finds)):
        for nc in itertools.product([0, 1], repeat=len(negos)):
            concede = sorted(k for k, on in zip(finds, fc) if on)
            claim = sorted(k for k, on in zip(negos, nc) if on)
            out[f"{','.join(concede)}|{','.join(claim)}"] = review.scenario(it, sof, run, {'concede': concede, 'claim_nego': claim})
    return out

def build(cid, target, received_days, *, extract_path=None, with_sof=True, seed=None, new=False, cp_terms_override=None):
    it = items.get(cid) or {'claim_id': cid, 'file': None, 'sof_id': None, 'cp_terms': cp_terms_override}
    sof = sofs.get(it.get('sof_id')) if with_sof else None
    ex = json.loads((extract_path or RUN / 'extract' / f'{cid}.json').read_text())
    run = after_extract(it, sof, ex, str(RUN / 'work'), blocked=[] if with_sof and sof else ['SOF not found'])
    real_items = review.items(run)
    sc = scenarios(it, sof, run)
    d = delta(ex['claim_totals']['laytime_end'], target)
    doc = Path(it['file'] or ex['file'])
    doc = doc if doc.is_absolute() else CLAIM / doc
    received = date.fromisoformat(target) + timedelta(days=received_days)
    run = {k: v for k, v in run.items()}
    run['extract'] = {k: v for k, v in run['extract'].items() if k != 'file'}   # 이 컴퓨터의 경로는 빼기
    owner = owner_of(doc)
    vessel = (sofs.get(it.get('sof_id')) or {}).get('vessel_name') or (re.search(r'SYN [A-Z]{3,}', doc_text(doc)) or [None])[0]
    sof_doc = sofs.get(it.get('sof_id'))
    documents = [{'kind': 'invoice', 'name': doc.name, 'at': None if new else f'{received}T10:12:00+09:00', 'by': '선주 메일'}]
    if with_sof and sof_doc:
        documents.append({'kind': 'sof', 'name': Path(sof_doc['file']).name, 'at': None if new else f'{received}T10:12:00+09:00', 'by': '항만 대리점'})
    front = {'synthetic': True, 'vessel': vessel, 'owner': owner, 'received_at': None if new else f'{received}T10:12:00+09:00',
             'sof_ref': it.get('sof_id'), 'cp_terms': it.get('cp_terms'), 'documents': documents,
             'scenarios': sc, 'items_real': real_items}
    if seed: front['seed_edits'] = seed
    shifted = walk({**run, **{k: v for k, v in front.items() if k not in ('received_at', 'documents', 'seed_edits')}}, d)
    return {**shifted, 'received_at': front['received_at'], 'documents': front['documents'], **({'seed_edits': seed} if seed else {})}

# 시연 사례(상태별 하나씩). 목표 날짜 = 옮긴 뒤 선주 청구 Laytime 끝, 받은 날 = 그 며칠 뒤(기준 시각 2025-11-09 전)
OUT.mkdir(parents=True, exist_ok=True); (OUT / 'pool').mkdir(exist_ok=True)
for old in list(OUT.glob('*.json')) + list((OUT / 'pool').glob('*.json')): old.unlink()
seed614 = [  # NEEDS_REVIEW 건에 다른 담당자가 남긴 기록: 확인함 1 · 그사이 바뀐 칸(stale) 1 · 틀린 비율 1
    {'op': 'confirm', 'id': 'ocr', 'by': '지불 담당 E', 'at': '2025-10-28T11:20:00+09:00'},
    {'op': 'set_line', 'id': 'e2', 'field': 'description', 'from': 'At anchorage', 'to': 'At anchorage - awaiting berth (checked)', 'reason': 'SOF 대조', 'by': '지불 담당 E', 'at': '2025-10-28T11:24:00+09:00'},
    {'op': 'set_line', 'id': 'e3', 'field': 'counted_ratio', 'to': 0.7, 'by': '지불 담당 E', 'at': '2025-10-28T11:26:00+09:00'},
]
cases = {
    'SYN-CLAIM-603': build('SYN-CLAIM-603', '2025-10-03', 9),             # CLEAN
    'SYN-CLAIM-610': build('SYN-CLAIM-610', '2025-10-11', 8),             # DISPUTED: 쟁점 2 + 감액 후보
    'SYN-CLAIM-614': build('SYN-CLAIM-614', '2025-10-20', 6, seed=seed614),  # NEEDS_REVIEW(스캔 OCR)
    'SYN-CLAIM-802': build('SYN-CLAIM-802', '2025-10-26', 5, with_sof=False),  # ERROR: SOF 없음 → pool의 802-sof로 풀림
    'SYN-CLAIM-9605': build('SYN-CLAIM-9605', '2025-11-01', 6, extract_path=RUN / 'extract8' / 'SYN-CLAIM-9605.json', with_sof=False),  # 공제형(SOF 없는 추출 연습 묶음)
}
pool = {
    'SYN-CLAIM-802-sof': build('SYN-CLAIM-802', '2025-10-26', 5),        # SOF를 받은 뒤
    'SYN-CLAIM-820': build('SYN-CLAIM-820', '2025-10-30', 0, new=True),   # 올리면 생기는 새 청구
}
pool['SYN-CLAIM-802-sof']['received_at'] = cases['SYN-CLAIM-802']['received_at']
for k, v in cases.items(): (OUT / f'{k}.json').write_text(json.dumps(v, ensure_ascii=False, indent=1) + '\n', encoding='utf-8')
for k, v in pool.items(): (OUT / 'pool' / f'{k}.json').write_text(json.dumps(v, ensure_ascii=False, indent=1) + '\n', encoding='utf-8')

# 점검: 옮기지 못한 해(2025 말고) · 이 컴퓨터 경로가 남았는지
for p in list(OUT.glob('*.json')) + list((OUT / 'pool').glob('*.json')):
    t = p.read_text(encoding='utf-8')
    left = sorted(set(re.findall(r'\b(20(?:2[6-9]|3\d))-\d{2}-\d{2}|\d{2}\.\d{2}\.(20(?:2[6-9]|3\d))\b', t)))
    assert '/Users/' not in t, f'{p.name}: local path'
    r = json.loads(t)
    print(p.name, r['reconcile']['status'], r['vessel'], r['owner'], len(r['scenarios']), 'scenarios', 'left years:', left)
