# 스캔 C/P 목업(SYN-CP-304 · 315)을 파서 최신 출력(D-MIN-contract data/out/front/llm, 비전 OCR + tesseract 교차 검사)으로 바꾼다.
# 날짜만 시연 기준 시각(2025-11-09)에 맞춰 옮긴다: 문서마다 Laydays 시작이 TARGET이 되게 같은 날 수만큼(값 · 근거 문장 모두).
# 계약 레포는 읽기만 한다. 문서 맨 위 source · work(원문 경로)는 옮기지 않는다.
#   python3 tools/contract-mock/refresh_scans.py
import json, re
from datetime import date, timedelta
from pathlib import Path

SRC = Path.home() / 'Desktop/D-MIN-contract/data/out/front/llm'
MOCK = Path(__file__).resolve().parents[2] / 'src/mock/contract'
TARGET = {'SYN-CP-304': date(2025, 11, 13), 'SYN-CP-315': date(2025, 11, 17)}   # 304는 전과 같은 날, 315는 새로 검토 화면에 나와 비는 날로

def shift(s, d):
    def iso(m):
        return (date(int(m[1]), int(m[2]), int(m[3])) + d).isoformat()
    def dmy(m):
        x = date(int(m[3]), int(m[2]), int(m[1])) + d
        return f'{x.day:02d}.{x.month:02d}.{x.year}'
    return re.sub(r'\b(\d{2})\.(\d{2})\.(\d{4})\b', dmy, re.sub(r'\b(\d{4})-(\d{2})-(\d{2})', iso, s))

def walk(x, d):
    if isinstance(x, dict): return {k: walk(v, d) for k, v in x.items()}
    if isinstance(x, list): return [walk(v, d) for v in x]
    return shift(x, d) if isinstance(x, str) else x

for doc, target in TARGET.items():
    new = json.loads((SRC / f'{doc}.json').read_text())
    start = date.fromisoformat(new['cp']['load_laydays_from']['value'][:10])
    out = walk({k: v for k, v in new.items() if k not in ('source', 'work')}, target - start)
    text = json.dumps(out, ensure_ascii=False, indent=1)
    assert '2028' not in text and '/Users/' not in text, f'{doc}: date or local path left'
    (MOCK / f'{doc}.json').write_text(text + '\n', encoding='utf-8')
    print(doc, 'shift', (target - start).days, 'days')
