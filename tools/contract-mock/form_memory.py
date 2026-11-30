# 계약 목업에 양식 기억(D-MIN-contract #20)을 붙인다: 계약 레포 추출기(규칙만, LLM · 비전 OCR 없음)를 스크래치 폴더로만 돌려 실제 출력을 얻고,
# 지금 목업(파서 LLM 최종본)의 같은 칸에 그 출력의 양식 기억 칸(method memory + form_memory 검사)과 문서 맨 위 form만 옮긴다.
# 계약 레포의 data/(결과 · 고친 기록 · 양식 기억)는 쓰지 않는다: --out · --work · --forms · --edits를 모두 RUN 폴더로.
#
# 이야기: 목업 밖 eval4 문서에서 다른 담당자가 먼저 검토했다 — C/P 306 · 308에서 허용 정박시간 · 체선료율을 고침(양식 F1, 확인 문서 2건),
#   매매계약서 307에서 체선료율 · 선적항 허용시간을 고침(양식 F2, 확인 문서 1건). 그 뒤 「올리기」로 붙는 문서(C/P 302 · 312, 매매계약서 310 · 312)가
#   그 양식 기억으로 읽혀 F1 칸은 표시만, F2 칸은 확인 필요가 된다. 처음부터 등록된 문서는 양식 기억이 생기기 전에 추출한 것으로 두어 그대로다.
#
#   python3 tools/contract-mock/form_memory.py RUN        (RUN = 스크래치 폴더, 지운 뒤 새로 만든다)
#   계약 레포가 작업 중이면: mkdir M && git -C ../D-MIN-contract archive main src ref | tar -x -C M && CONTRACT_SRC=M/src python3 tools/contract-mock/form_memory.py RUN
#   (2026-11-30 목업은 main 64ed022로 만들었고, 그때 작업 트리로 돌린 결과와 같았다)
import json, os, shutil, subprocess, sys
from pathlib import Path

HOME = Path.home() / 'Desktop'
CONTRACT = HOME / 'D-MIN-contract'
PY = str(CONTRACT / '.venv/bin/python')
MOCK = Path(__file__).resolve().parents[2] / 'src/mock/contract'
RUN = Path(sys.argv[1])
# 파서 코드: 기본은 계약 레포 작업 트리. 그쪽이 작업 중이면 main을 따로 풀어 CONTRACT_SRC로(git -C ../D-MIN-contract archive main src | tar -x -C 폴더 → 폴더/src)
SRC = os.environ.get('CONTRACT_SRC', 'src')
EDITS = {'SYN-CP-306': ['laytime_total_h', 'demurrage_rate_per_day'], 'SYN-CP-308': ['laytime_total_h', 'demurrage_rate_per_day'],
         'SYN-SC-307': ['demurrage_rate_per_day', 'load_port_laytime_h']}
TARGETS = ['SYN-CP-302', 'SYN-CP-312', 'SYN-SC-310', 'SYN-SC-312']
BY = '계약 담당 B'

shutil.rmtree(RUN, ignore_errors=True)
(RUN / 'forms').mkdir(parents=True)
(RUN / 'edits.jsonl').touch()
OUT = RUN / 'out'

def cp(*args):
    # 출력에는 진행 표시만 나온다(값 · 원문은 찍지 않음 — 계약 레포 규칙). 그래도 화면에 옮기지 않고 버린다
    subprocess.run([PY, '-m', *args], cwd=CONTRACT, env={'PYTHONPATH': SRC, 'PATH': '/usr/bin:/bin'}, check=True, capture_output=True)

def run(ids):
    cp('cp_extract.run', *[f'eval4/out/{i}.pdf' for i in ids], '--out', str(OUT), '--work', str(RUN / 'work'),
       '--forms', str(RUN / 'forms/forms.json'), '--edits', str(RUN / 'edits.jsonl'), '--vision', 'none')

body = lambda d: d.get('cp') or d.get('sales')
run([*EDITS, *TARGETS])   # 1) 고친 기록 없이 한 번(고친 기록의 이전 값 · 양식 기억이 다시 읽을 원문 경로)
for doc, fields in EDITS.items():   # 2) 다른 담당자가 값을 확인해 넣은 흉내(값은 추출 그대로)
    for f in fields:
        v = body(json.loads((OUT / f'{doc}.json').read_text()))[f]['value']
        cp('cp_extract.edits', 'set', '--doc', doc, '--field', f, '--value', v if isinstance(v, str) else json.dumps(v), '--by', BY, '--pred', str(OUT), '--edits', str(RUN / 'edits.jsonl'))
run([*EDITS, *TARGETS])   # 3) 양식 기억으로 다시

for doc in TARGETS:
    new = json.loads((OUT / f'{doc}.json').read_text())
    path = MOCK / f'{doc}.json'
    old = json.loads(path.read_text())
    nb, ob = body(new), body(old)
    mem = [k for k, c in nb.items() if isinstance(c, dict) and (c.get('evidence') or {}).get('method') == 'memory']
    assert new['form'] and mem, f'{doc}: no form memory'
    for k in mem:
        assert nb[k]['value'] == ob[k]['value'], f'{doc} {k}: value differs'   # 목업 값(LLM 최종본)과 같은 칸에만 붙인다
        assert '2028' not in json.dumps(nb[k], ensure_ascii=False), f'{doc} {k}: date to shift'   # 날짜 칸이면 목업처럼 옮겨야 한다
        ob[k] = nb[k]
    old['review'] = [r for r in old['review'] if r['field'] not in mem] + [r for r in new['review'] if r['field'] in mem]
    out = {'form': new['form'], **{k: v for k, v in old.items() if k != 'form'}}   # source · work(원문 경로)는 옮기지 않는다
    assert '/Users/' not in json.dumps(out) and 'source' not in out and 'work' not in out
    path.write_text(json.dumps(out, ensure_ascii=False, indent=1) + '\n', encoding='utf-8')
    print(doc, new['form']['id'], new['form']['checked_docs'], len(mem))

# 고를 수 있는 양식 번호: forms.json 각 항목의 id만(라벨 글자 등은 기밀이라 옮기지 않는다)
ids = [{'id': f['id']} for f in json.loads((RUN / 'forms/forms.json').read_text())]
(MOCK / 'forms.json').write_text(json.dumps(ids) + '\n', encoding='utf-8')
print('forms', [f['id'] for f in ids])
