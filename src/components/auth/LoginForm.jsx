import LoginMain from "./primitives/LoginMain.jsx";
import styled from "@emotion/styled";
import { Button, Callout, FormGroup, InputGroup } from '@blueprintjs/core';
function LoginForm({
  id,
  setId,
  pw,
  setPw,
  err,
  pwEl,
  submit,
  teamsReady,
  onSignup
}) {
  return <LoginMain className={'login-card login-main panel'} onSubmit={submit} aria-labelledby="login-title">
    <CommonPanelHead className={'panel-head'}><CommonPanelTitle className={'panel-title'} id="login-title">로그인</CommonPanelTitle></CommonPanelHead>
    <CommonPanelBody className={'panel-body pad'}>
      <FormGroup label="아이디" labelFor="login-id">
        <InputGroup id="login-id" value={id} autoFocus placeholder="사번 또는 아이디" onChange={e => setId(e.target.value)} autoComplete="username" />
      </FormGroup>
      <FormGroup label="비밀번호" labelFor="login-pw">
        <InputGroup id="login-pw" type="password" inputRef={pwEl} value={pw} onChange={e => setPw(e.target.value)} autoComplete="current-password" />
      </FormGroup>
      {err && <LoginErr intent="danger" icon="error" compact className={'login-err'}>{err}</LoginErr>}
      <Button type="submit" intent="primary" fill size="large" text="로그인" endIcon="arrow-right" />
      <LoginAlt className={'login-alt'} aria-hidden="true" />
      <Button className={'login-signup-btn'} disabled={!teamsReady} fill size="large" text="회원가입" onClick={onSignup} />
    </CommonPanelBody>
  </LoginMain>;
}
export default LoginForm;
const LoginErr = styled(Callout)`
  margin-bottom: 12px;
`;
const LoginAlt = styled.div`
  height: 1px;
  margin: 22px 0 16px;
  background: var(--lg-line);
`;
const CommonPanelHead = styled.header`
  display: flex;
  align-items: center;
  gap: 10px;
  min-height: 34px;
  padding: 0 10px 0 12px;
  border-bottom: 1px solid var(--line);
  background: var(--bg-3);
`;
const CommonPanelTitle = styled.h2`
  font-size: calc(13px * var(--fs));
  font-weight: 600;
  color: var(--fg);
  white-space: nowrap;
`;
const CommonPanelBody = styled.div`
  flex: 1;
  min-height: 0;
  overflow: auto;

  &.pad {
    padding: 12px;
  }
`;
