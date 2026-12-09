import test from "node:test";
import assert from "node:assert/strict";
import { formNo, fmtValue, lockLeftText } from "../../utils/contract.js";
import { droppedNote, NEGO } from "../../utils/demurrage.js";
import { keepWatching } from "../../api/serverClaim.js";

// 양식 번호 F0001은 화면에 「1」로(원래 번호는 title로)
test('form number drops the F and leading zeros', () => {
  assert.equal(formNo('F0001'), '1');
  assert.equal(formNo('F0012'), '12');
  assert.equal(formNo('X9'), 'X9');
  assert.equal(formNo(null), null);
});

// 정박시간 조건 코드는 뜻을 붙여 보인다
test('laytime terms code shows its meaning', () => {
  assert.equal(fmtValue({}, 'SHINC_NONREV'), 'SHINC(일요일 · 공휴일 포함), 비가역');
  assert.equal(fmtValue({}, 'SHEX_NONREV'), 'SHEX(일요일 · 공휴일 제외), 비가역');
});

// 계산 값이 잠겼는데 검토 필수가 남으면, 남은 것이 계산 칸인지 아닌지 적는다
test('lock note says whether the rows left are calculation rows', () => {
  const rows = [{ key: 'a' }, { key: 'b' }];
  assert.equal(lockLeftText([], () => false), null);
  assert.equal(lockLeftText(rows, () => false), '남은 검토 필수 2건은 계산에 쓰지 않는 칸입니다');
  assert.equal(lockLeftText(rows, r => r.key === 'a'), '잠긴 계산 값 가운데 검토 필수 1건이 남았습니다. 고치려면 「다시 열기」');
});

// 메일 초안에서 숫자 검사로 뺀 AI 문단 수를 알린다(서버 notes의 AGENT_DROPPED)
test('dropped paragraph note counts AGENT_DROPPED notes', () => {
  assert.equal(droppedNote(null), null);
  assert.equal(droppedNote(['AGENT_DROPPED:p1:NUMBER']), 'AI가 쓴 문단 1개는 숫자나 인용이 맞지 않아 넣지 않았습니다');
  assert.equal(droppedNote(['AGENT_DROPPED:p1:NUMBER', 'X', 'AGENT_DROPPED:reply:QUOTE', 'AGENT_DROPPED:p2:UNSUPPORTED']), 'AI가 쓴 문단 2개는 숫자나 인용이 맞지 않아 넣지 않았습니다 · 1개 문단에서는 근거 없는 원인 문장을 뺐습니다');
  assert.equal(droppedNote(['AGENT_DROPPED:p2:UNSUPPORTED']), 'AI가 쓴 1개 문단에서 근거 없는 원인 문장을 뺐습니다');
  assert.equal(droppedNote(['AGENT_DROPPED:p9:UNKNOWN_ID', 'AGENT_DROPPED:p1:DUPLICATE']), null);
  assert.equal(droppedNote(['X']), null);
});

// 접수 뒤 목록 다시 읽기: 판독 · 다시 추출 중이거나, 청구액이 아직 빈 청구가 있으면(최대 2분) 이어 간다
test('list watch continues until claim amounts are filled, at most two minutes', () => {
  const done = [{ status: 'done' }];
  assert.equal(keepWatching([{ status: 'extracting' }], [], 0), true);
  assert.equal(keepWatching(done, [{ processing: 'EXTRACTING' }], 0), true);
  assert.equal(keepWatching(done, [{ processing: null, claimedCents: null }], 30_000), true);
  assert.equal(keepWatching(done, [{ processing: null, claimedCents: null }], 120_001), false);
  assert.equal(keepWatching(done, [{ processing: null, claimedCents: 100 }], 0), false);
});

// 협상 구간이 되는 정지는 모두 이름으로(엔진 의견서 KIND_NAME과 같은 이름)
test('every stop kind in a negotiation point has a plain name', () => {
  assert.equal(NEGO.STOP_WEATHER, '기상 정지');
  assert.equal(NEGO.STOP_SHORE, '육상 설비 정지');
  assert.equal(NEGO.STOP_MEASURE, '검량 · 검사 정지');
});
