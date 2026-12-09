import test from "node:test";
import assert from "node:assert/strict";
import { loginInputError } from "../../hooks/auth/useLoginForm.js";

// 빈 칸은 서버에 보내지 않고 한국어로 안내한다(서버 칸 이름 loginId가 화면에 나오지 않게).
test('로그인 빈 칸 안내', () => {
  assert.equal(loginInputError('', 'x'), '아이디를 입력해 주세요.');
  assert.equal(loginInputError('  ', ''), '아이디를 입력해 주세요.');
  assert.equal(loginInputError('kim', ''), '비밀번호를 입력해 주세요.');
  assert.equal(loginInputError('kim', 'x'), null);
});
