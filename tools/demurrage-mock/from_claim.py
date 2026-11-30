# 체선료 지불 담당 목업 = D-MIN-claim 실제 출력(합성 devclaim · devclaim8은 규칙만, devclaim10 8705만 LLM 합치기 녹화 재생)을 날짜만 옮겨 가져온다.
# 값 · 칸 이름 · 사유 문자열 · 의견서는 claim 레포 함수가 만든 그대로다. 화면용으로 더하는 칸은 FRONT_ONLY뿐.
#
# 1) claim 레포에서 파이프라인을 돌려 둔다(약 8분, 결과는 레포 밖 RUN 폴더에):
#    cd D-MIN-claim && PYTHONPATH=src .venv/bin/python -m claim.pipeline --key devclaim/SYN-CLAIM-answer-key.json --docs devclaim/docs \
#      --sofs ../D-MIN-contract/devsof/SYN-SOF-answer-key.json ../D-MIN-contract/devsof2/SYN-SOF-answer-key.json --out RUN
#    PYTHONPATH=src .venv/bin/python -m claim.extract devclaim8/tune/docs/SYN-CLAIM-9605.pdf --ports data/devclaim8_tune_ports.json \
#      --no-llm --out RUN/extract8 --work RUN/work
#    PYTHONPATH=src .venv/bin/python -m claim.extract devclaim10/holdout/docs/SYN-CLAIM-8705.pdf --ports data/devclaim10_holdout_ports.json \
#      --llm-cache replay --out RUN/extract10 --work data/work     # 녹화된 LLM 답만 씀(없으면 멈춤) — 근거 없는 모델 값 2줄
#    (1의 추출은 비교용 — 이 파일이 양식 기억 폴더를 RUN/forms에 새로 만들며 같은 문서를 다시 추출하고, 양식 칸 말고는 같은지 확인한다)
# 2) claim 레포의 파이썬으로 이 파일을 돌린다:
#    ../D-MIN-claim/.venv/bin/python tools/demurrage-mock/from_claim.py RUN src/mock/demurrage
#    엔진 방식 B(main d9a2d7a부터): 양식이 맞은 문서에서 LLM을 부르면 질문이 바뀌어 녹화에 없다 → 그 경우만 로컬 Ollama로 새로 받는다(DMIN_LLM_LIVE=1, 답은 RUN/llm_cache에).
#      Ollama는 D-MIN-contract와 같이 쓰므로 먼저 사용자에게 묻는다. 없으면 녹화에 없는 질문에서 멈춘다
#    claim 레포가 main이 아닌 브랜치면 main 코드를 풀어 쓴다(작업 트리는 건드리지 않음):
#    mkdir M && git -C ../D-MIN-claim archive main src ref | tar -x -C M && DMIN_CLAIM_SRC=M/src ../D-MIN-claim/.venv/bin/python tools/demurrage-mock/from_claim.py RUN src/mock/demurrage
import itertools, json, os, re, shutil, subprocess, sys
from datetime import date, timedelta
from pathlib import Path

HOME = Path.home() / 'Desktop'
CLAIM = Path(os.environ.get('DMIN_CLAIM', HOME / 'D-MIN-claim'))
CONTRACT = Path(os.environ.get('DMIN_CONTRACT', HOME / 'D-MIN-contract'))
# 엔진 코드: 기본은 claim 레포 작업 트리. 다른 브랜치에서 작업 중이면 main을 따로 풀어 DMIN_CLAIM_SRC로(git archive main src ref | tar -x -C 폴더)
sys.path.insert(0, os.environ.get('DMIN_CLAIM_SRC', str(CLAIM / 'src')))
from claim.pipeline import after_extract, load_sofs, manifest_from_key  # noqa: E402
from claim import form_memory, review  # noqa: E402
from claim.extract import extract, pages_of  # noqa: E402
from claim.llm_cache import CacheMiss, cached  # noqa: E402
from claim.simulate_forms import edits_from_key  # noqa: E402

RUN, OUT = Path(sys.argv[1]), Path(sys.argv[2])
FRONT_ONLY = ('synthetic', 'vessel', 'owner', 'received_at', 'sof_ref', 'cp_terms', 'documents', 'scenarios', 'seed_edits', 'items_real', 'form_alts')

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

# 양식 기억: 회사에서 이미 검토를 끝낸 문서(목업 목록 밖)를 먼저 기록해 둔 폴더. 기록 = 추출 + 정답지대로 고친 고치기(엔진 simulate_forms와 같은 흉내)
FORMS = RUN / 'forms'
shutil.rmtree(FORMS, ignore_errors=True)
KEYS = {}
for k in ('devclaim/SYN-CLAIM-answer-key.json', 'devclaim8/tune/SYN-CLAIM-answer-key.json', 'devclaim10/holdout/SYN-CLAIM-answer-key.json'):
    if (CLAIM / k).exists():
        KEYS.update({c['claim_id']: c for c in json.loads((CLAIM / k).read_text())['claims']})
_REC = cached('replay', cache_dir=CLAIM / 'data/llm_cache')   # 녹화된 LLM 답(claim 레포, 읽기만)
_LIVE = cached('use', cache_dir=RUN / 'llm_cache') if os.environ.get('DMIN_LLM_LIVE') == '1' else cached('replay', cache_dir=RUN / 'llm_cache')
def ASK(system, user, schema):
    """녹화에 있으면 그 답, 없으면 RUN/llm_cache(앞서 받은 답) → DMIN_LLM_LIVE=1일 때만 로컬 Ollama에 묻는다."""
    try:
        return _REC(system, user, schema)
    except CacheMiss:
        return _LIVE(system, user, schema)

def read(path, port, llm, form_id='auto', store=FORMS):
    """엔진 extract 그대로. llm이면 녹화 재생, 아니면 규칙만(devclaim 목업은 규칙만으로 만들었다)."""
    kw = {} if form_id == 'auto' else {'form_id': form_id}
    if llm:
        return extract(path, use_llm=True, ask=ASK, known_port=port, work_dir=str(CLAIM / 'data/work'), form_store=str(store), **kw)
    return extract(path, use_llm=False, known_port=port, work_dir=str(RUN / 'work'), form_store=str(store), **kw)

def doc_path(cid, sub='devclaim/docs'):
    return next((CLAIM / sub).glob(f'{cid}.*'))

def finish(cid, at, sub='devclaim/docs', llm=False):
    """검토를 끝낸 문서 하나를 양식 기억에 기록(record_review). 반환은 숫자 · form_id만."""
    path, key = doc_path(cid, sub), KEYS[cid]
    r = read(path, key['port'], llm)
    return form_memory.record_review(str(FORMS), {'claim_id': cid, 'form_id': r['form']['id'], 'finished_at': at, 'pages': pages_of(path, work_dir=str(CLAIM / 'data/work' if llm else RUN / 'work'))[0],
                                                  'extract': r, 'edits': edits_from_key(r, key), 'fingerprint': r['form']['fingerprint']})

def public_form(f):
    return {k: v for k, v in f.items() if k != 'fingerprint'}   # 지문은 서버 안에서만(record_review에 넘김) — 화면 목업에 넣지 않는다

def build(cid, target, received_days, *, doc=None, port=None, llm=False, with_sof=True, seed=None, new=False, cp_terms_override=None, blocked=None, compare=None, alts=False):
    it = items.get(cid) or {'claim_id': cid, 'file': None, 'sof_id': None, 'cp_terms': cp_terms_override}
    sof = sofs.get(it.get('sof_id')) if with_sof else None
    path = Path(it['file']) if it.get('file') else doc
    ex = read(path, port or (sof or {}).get('port') or KEYS[cid]['port'], llm)
    strip = lambda e: {k: v for k, v in e.items() if k not in ('file', 'form')}
    # 양식 기억을 쓰지 않았으면 기억 폴더 없이 읽은 것과 같아야 한다(엔진 설계: 기억이 없으면 칸까지 같다)
    if not ex['form']['memory_used']:
        empty = RUN / 'forms-empty'; shutil.rmtree(empty, ignore_errors=True); empty.mkdir()
        assert strip(ex) == strip(read(path, ex['port'], llm, store=empty)), f'{cid}: form store changed extract'
    # 전에 만든 추출(1)과 다르면 엔진이 바뀐 것 — 칸 이름만 알린다(값은 찍지 않음)
    old = compare if compare is not None else RUN / 'extract' / f'{cid}.json'
    if old.exists() and strip(ex) != strip(json.loads(old.read_text())):
        o = json.loads(old.read_text())
        print(cid, 'engine drift in:', sorted(k for k in set(strip(ex)) | set(strip(o)) if ex.get(k) != o.get(k)))
    pre = blocked if blocked is not None else [] if with_sof and sof else ['SOF not found']
    def run_of(e):
        r = after_extract(it, sof, e, str(RUN / 'work'), blocked=pre)
        r['extract'] = {**{k: v for k, v in r['extract'].items() if k != 'file'}, 'form': public_form(e['form'])}   # 이 컴퓨터의 경로 · 지문은 빼기
        return r
    run = run_of(ex)
    real_items = review.items(run)
    sc = scenarios(it, sof, run)
    # 사람이 양식을 바꾸면 다시 추출: 후보마다 · 새 양식(엔진 form_id="new" = 맞추지 않고 기억 없이). 추출이 같으면(양식 칸 말고) 넣지 않는다 — 화면이 양식 칸만 바꾼다
    form_alts = {}
    if alts:
        for key, e in [(c, read(path, ex['port'], llm, form_id=c)) for c, _ in ex['form']['candidates'] if c != ex['form']['id']] + [('new', read(path, ex['port'], llm, form_id='new'))]:
            assert e['form']['score'] is None and e['form']['candidates'] == ex['form']['candidates'], f'{cid} {key}: engine form shape'   # 고르면 score null, 후보 그대로(엔진 약속)
            if {k: v for k, v in e.items() if k != 'form'} != {k: v for k, v in ex.items() if k != 'form'}:
                r = run_of(e)
                form_alts[key] = {'extract': r['extract'], 'pipeline': r['pipeline'], 'reconcile': r['reconcile'], 'opinion_md': r['opinion_md'], 'claim_input': r['claim_input'], 'scenarios': scenarios(it, sof, r)}
    d = delta(ex['claim_totals']['laytime_end'], target)
    doc = path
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
             'scenarios': sc, 'items_real': real_items, **({'form_alts': form_alts} if form_alts else {})}
    if seed: front['seed_edits'] = seed
    shifted = walk({**run, **{k: v for k, v in front.items() if k not in ('received_at', 'documents', 'seed_edits')}}, d)
    return {**shifted, 'received_at': front['received_at'], 'documents': front['documents'], **({'seed_edits': seed} if seed else {})}

# 시연 사례(상태별 하나씩). 목표 날짜 = 옮긴 뒤 선주 청구 Laytime 끝, 받은 날 = 그 며칠 뒤(기준 시각 2025-11-09 전)
OUT.mkdir(parents=True, exist_ok=True); (OUT / 'pool').mkdir(exist_ok=True)
seed614 = [  # NEEDS_REVIEW 건에 다른 담당자가 남긴 기록: 확인함 1 · 그사이 바뀐 칸(stale) 1 · 틀린 비율 1
    {'op': 'confirm', 'reason': 'ocr', 'by': '지불 담당 E', 'at': '2025-10-28T11:20:00+09:00'},   # 문서 단위 사유는 id 없이 reason
    {'op': 'set_line', 'id': 'e2', 'field': 'description', 'from': 'At anchorage', 'to': 'At anchorage - awaiting berth (checked)', 'reason': 'SOF 대조', 'by': '지불 담당 E', 'at': '2025-10-28T11:24:00+09:00'},
    {'op': 'set_line', 'id': 'e3', 'field': 'counted_ratio', 'to': 0.7, 'by': '지불 담당 E', 'at': '2025-10-28T11:26:00+09:00'},
]
# 목록 밖에서 이미 끝낸 검토(양식마다 1~3건, 끝낸 차례 = 시각 순). 603 ← 608 · 613, 610 ← 605 · 615 · 620, 614 ← 604, 802 ← 602 · 607, 820 ← 815
for n, cid in enumerate(['SYN-CLAIM-608', 'SYN-CLAIM-613', 'SYN-CLAIM-605', 'SYN-CLAIM-615', 'SYN-CLAIM-620', 'SYN-CLAIM-604', 'SYN-CLAIM-602', 'SYN-CLAIM-607', 'SYN-CLAIM-815']):
    finish(cid, f'2025-09-{n + 1:02d}T17:00:00+09:00')
D10 = 'devclaim10/holdout/docs'
cases = {
    'SYN-CLAIM-603': build('SYN-CLAIM-603', '2025-10-03', 9),             # CLEAN
    'SYN-CLAIM-610': build('SYN-CLAIM-610', '2025-10-11', 8),             # DISPUTED: 쟁점 2 + 감액 후보
    'SYN-CLAIM-614': build('SYN-CLAIM-614', '2025-10-20', 6, seed=seed614),  # NEEDS_REVIEW(스캔 OCR)
    'SYN-CLAIM-802': build('SYN-CLAIM-802', '2025-10-26', 5, with_sof=False),  # ERROR: SOF 없음 → pool의 802-sof로 풀림
    'SYN-CLAIM-9605': build('SYN-CLAIM-9605', '2025-11-01', 6, doc=doc_path('SYN-CLAIM-9605', 'devclaim8/tune/docs'), port=json.loads((CLAIM / 'data/devclaim8_tune_ports.json').read_text())['SYN-CLAIM-9605'],
                            compare=RUN / 'extract8' / 'SYN-CLAIM-9605.json', with_sof=False),  # 공제형(SOF 없는 추출 연습 묶음), 새 양식
    # 근거 없는 모델 값(비율 2줄) → 'not confirmed' 막기. SOF 짝 없는 평가 묶음이라 SOF 막기를 빼고(blocked=[]) 추출 뒤 단계만 실제로 돌린다 —
    # 막기가 있으면 SOF 짝 확인 앞에서 멈추므로 결과는 SOF가 있어도 같다
    'SYN-CLAIM-8705': build('SYN-CLAIM-8705', '2025-11-03', 4, doc=doc_path('SYN-CLAIM-8705', D10), llm=True, compare=RUN / 'extract10' / 'SYN-CLAIM-8705.json', with_sof=False, blocked=[]),
}
# 8705를 받은 뒤 다른 담당자가 같은 양식의 8706 · 8707 검토를 끝냄 → 8708은 그 양식으로 맞고 양식 기억(합계 라벨)을 쓴다
for n, cid in enumerate(['SYN-CLAIM-8706', 'SYN-CLAIM-8707']):
    finish(cid, f'2025-11-0{6 + n}T16:00:00+09:00', D10, llm=True)
cases['SYN-CLAIM-8708'] = build('SYN-CLAIM-8708', '2025-11-04', 4, doc=doc_path('SYN-CLAIM-8708', D10), llm=True, with_sof=False, blocked=[], alts=True)
assert cases['SYN-CLAIM-8708']['extract']['form']['memory_used'], '8708: form memory not used'
# 양식별 숫자(form_stats — 수 · form_id만). 화면은 「지난 문서 N건」에 쓴다
pool = {
    'SYN-CLAIM-802-sof': build('SYN-CLAIM-802', '2025-10-26', 5),        # SOF를 받은 뒤
    'SYN-CLAIM-820': build('SYN-CLAIM-820', '2025-10-30', 0, new=True),   # 올리면 생기는 새 청구
}
pool['SYN-CLAIM-802-sof']['received_at'] = cases['SYN-CLAIM-802']['received_at']
# 옛 목업은 새 결과가 다 만들어진 뒤에 지운다(중간에 멈춰도 그대로 남게)
for old in list(OUT.glob('*.json')) + list((OUT / 'pool').glob('*.json')): old.unlink()
(OUT / 'forms').mkdir(exist_ok=True)
(OUT / 'forms' / 'stats.json').write_text(json.dumps(form_memory.form_stats(str(FORMS)), indent=1) + '\n', encoding='utf-8')
for k, v in cases.items(): (OUT / f'{k}.json').write_text(json.dumps(v, ensure_ascii=False, indent=1) + '\n', encoding='utf-8')
for k, v in pool.items(): (OUT / 'pool' / f'{k}.json').write_text(json.dumps(v, ensure_ascii=False, indent=1) + '\n', encoding='utf-8')

# 점검: 옮기지 못한 해(2025 말고) · 이 컴퓨터 경로가 남았는지
for p in list(OUT.glob('*.json')) + list((OUT / 'pool').glob('*.json')):
    t = p.read_text(encoding='utf-8')
    left = sorted(set(re.findall(r'\b(20(?:2[6-9]|3\d))-\d{2}-\d{2}|\d{2}\.\d{2}\.(20(?:2[6-9]|3\d))\b', t)))
    assert '/Users/' not in t, f'{p.name}: local path'
    r = json.loads(t)
    print(p.name, r['reconcile']['status'], r['vessel'], r['owner'], len(r['scenarios']), 'scenarios', 'left years:', left)
