import test from 'node:test';
import assert from 'node:assert/strict';
import { riskSummaryEmphasis } from '../../utils/riskSummaryEmphasis.js';

test('선박명과 주요 수치만 강조하고 조사·설명·본문 길이는 그대로 보존한다', () => {
  const text = '220007의 남은 여유는 1.55시간입니다. 풍속 여유는 0.9m/s이며 원유 탱크는 상한 80%까지 1.8%p 여유가 있습니다.';
  const parts = riskSummaryEmphasis(text, { risks: [{ vessel_ids: ['ship'], tank: '원유' }] }, () => '220007');
  assert.equal(parts.map(part => part.text).join(''), text);
  assert.deepEqual(parts.filter(part => part.strong).map(part => part.text),
    ['220007', '1.55시간', '0.9m/s', '원유 탱크', '80%', '1.8%p']);
});

test('특수문자·공백이 있는 선박명은 그대로 처리하고 다른 선박명의 일부를 강조하지 않는다', () => {
  const text = 'A+B (1)의 여유는 2시간입니다. DSNA3과 DSNA30은 별개입니다. <b>표시용 원문</b>';
  const parts = riskSummaryEmphasis(text, { risks: [{ vessel_ids: ['one', 'two'] }] }, id => id === 'one' ? 'A+B (1)' : 'DSNA3');
  assert.equal(parts.map(part => part.text).join(''), text);
  assert.deepEqual(parts.filter(part => part.strong).map(part => part.text), ['A+B (1)', '2시간', 'DSNA3']);
});

test('숫자가 없는 설명은 강조하지 않고 시나리오 배율·시간·비용은 강조한다', () => {
  const plain = '추가 지연이 발생하면 체선이 발생할 수 있습니다.';
  assert.deepEqual(riskSummaryEmphasis(plain, { risks: [] }, () => ''), [{ text: plain, strong: false }]);
  assert.deepEqual(riskSummaryEmphasis('도착 12시간 지연·작업시간 1.3배, 시간당 $1,234.56', { risks: [] }, () => '')
    .filter(part => part.strong).map(part => part.text), ['12시간', '1.3배', '$1,234.56']);
});
