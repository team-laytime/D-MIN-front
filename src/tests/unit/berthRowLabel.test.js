import test from 'node:test';
import assert from 'node:assert/strict';
import { berthRowLabel } from "../../utils/dataset.js";

test('berthRowLabel: 부두 머리줄 아래에서는 부두 이름을 빼고 「n번 선석」, 부이는 「n번 부이」, 모양이 다르면 그대로', () => {
  assert.equal(berthRowLabel({ code: '3-1', label: '3부두 1번', pier: '3', pierName: '3부두' }), '1번 선석');
  assert.equal(berthRowLabel({ code: 'BUOY9', label: '부이 9번', pier: 'BUOY', pierName: '부이' }), '9번 부이');
  assert.equal(berthRowLabel({ code: '4', label: '4부두', pier: '4', pierName: '4부두' }), '4부두');
  assert.equal(berthRowLabel({ code: 'X-1', label: 'SK 1선석', pier: 'X', pierName: 'X부두' }), 'SK 1선석');
  assert.equal(berthRowLabel({ code: '7-2', pier: '7', pierName: '7부두' }), '7-2');
});
