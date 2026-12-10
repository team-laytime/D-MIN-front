import test from "node:test";
import assert from "node:assert/strict";
import { createElement as h } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { useDemoCheckpoint } from "../../hooks/useDemoCheckpoint.js";

// 관리자 화면과 업무 화면(Shell)이 같은 훅을 쓴다. 관리자는 두 항목 모두 본다.
const menuOf = roleId => {
  const Probe = () => h('i', null, JSON.stringify(useDemoCheckpoint(roleId).ck));
  return JSON.parse(renderToStaticMarkup(h(Probe)).replace(/<\/?i>/g, '').replaceAll('&quot;', '"'));
};
test('useDemoCheckpoint: admin은 시연 처음으로와 기준점 저장을 모두 얻는다', () => {
  const ck = menuOf('admin');
  assert.equal(ck.showRestore, true);
  assert.equal(ck.showSave, true);
});
test('useDemoCheckpoint: 다른 역할은 기준점 저장을 얻지 않는다', () => {
  assert.equal(menuOf('scheduler').showSave, false);
});
