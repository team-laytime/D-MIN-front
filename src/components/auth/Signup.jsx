import LoginMain from "./primitives/LoginMain.jsx";
import styled from "@emotion/styled";
import { useState } from "react";
import { TEAMS, teamsOf } from "../../api/accounts.js";
import { Callout, Button, FormGroup, InputGroup, Icon } from "@blueprintjs/core";
import { submitSignup, SIGNUP_LABELS } from "../../api/auth.js";
import { errorText } from "../../api/client.js";
/** 11-23 피드백: 회원가입. 사내 시스템이라 바로 쓰는 계정이 아니라 신청 → 관리자 승인 방식이다.
 *  12-02 서버에 신청한다(POST /api/auth/signup-requests). 승인되면 사번이 로그인 아이디가 된다. */
function Signup({
  sent,
  onSent,
  onBack
}) {
  const [role, setRole] = useState('user');
  const [form, setForm] = useState({
    name: '',
    employeeNo: '',
    email: '',
    team: TEAMS[0],
    password: '',
    confirm: ''
  });
  const [err, setErr] = useState('');
  const [busy, setBusy] = useState(false);
  const set = k => e => setForm(f => ({
    ...f,
    [k]: e.target.value
  }));
  const pickRole = r => {
    setRole(r);
    setForm(f => ({
      ...f,
      team: teamsOf(r)[0]
    }));
  };
  if (sent) {
    return <LoginMainDiv className={"login-card login-main panel"}>
        <CommonPanelHead className={"panel-head"}><CommonPanelTitle className={"panel-title"}>신청 완료</CommonPanelTitle></CommonPanelHead>
        <CommonPanelBody className={"panel-body pad"}>
          <Callout intent="success" icon="tick-circle" title="계정 신청을 받았습니다">관리자가 소속과 역할을 확인한 뒤 승인하면 메일로 알려 드립니다. 승인 전에는 로그인할 수 없습니다.</Callout>
          <Button fill size="large" style={{
          marginTop: 24
        }} icon="arrow-left" text="로그인으로" onClick={onBack} />
        </CommonPanelBody>
      </LoginMainDiv>;
  }
  const submit = async e => {
    e.preventDefault();
    if (busy) return;
    if (form.password !== form.confirm) {
      setErr('비밀번호 확인이 맞지 않습니다.');
      return;
    }
    setBusy(true);
    setErr('');
    try {
      await submitSignup({
        ...form,
        role
      });
      onSent();
    } catch (x) {
      setErr(errorText(x, SIGNUP_LABELS));
    } finally {
      setBusy(false);
    }
  };
  const req = <LoginReq className={"login-req"}>*</LoginReq>;
  return <LoginMain className={"login-card login-main panel"} onSubmit={submit}>
      <CommonPanelHead className={"panel-head"}><CommonPanelTitle className={"panel-title"}>회원가입 (계정 신청)</CommonPanelTitle></CommonPanelHead>
      <LoginSignupForm className={"panel-body pad login-signup-form"}>
        <Login2col className={"login-2col"}>
          <FormGroup label="이름" labelInfo={req}><InputGroup required placeholder="홍길동" value={form.name} onChange={set('name')} maxLength={50} /></FormGroup>
          <FormGroup label="사번" labelInfo={req}><InputGroup required placeholder="SK00000" value={form.employeeNo} onChange={set('employeeNo')} maxLength={20} /></FormGroup>
        </Login2col>
        <FormGroup label="회사 메일" labelInfo={req}><InputGroup required type="email" placeholder="name@example.com" value={form.email} onChange={set('email')} /></FormGroup>
        <FormGroup label="요청 역할" labelInfo={req}>
          <LoginRole className={"login-role"} role="radiogroup" aria-label="요청 역할">
            {[{
            value: 'scheduler',
            label: '선박 스케줄러',
            icon: 'timeline-events'
          }, {
            value: 'user',
            label: '일정 이용자',
            icon: 'calendar'
          }, {
            value: 'payer',
            label: '체선료 지불 담당',
            icon: 'dollar'
          }, {
            value: 'contract',
            label: '계약 문서 담당',
            icon: 'document'
          }].map(o => <button key={o.value} type="button" role="radio" aria-checked={role === o.value} className={role === o.value ? 'on' : ''} onClick={() => pickRole(o.value)}>
                <Icon icon={o.icon} size={16} />
                <span>{o.label}</span>
              </button>)}
          </LoginRole>
        </FormGroup>
        <FormGroup label={role === 'user' ? '담당 부두 · 팀' : '소속 팀'} labelInfo={req}>
          <LoginSelect className={"login-select"}>
            <select key={role} required value={form.team} onChange={set('team')}>
              {teamsOf(role).map(t => <option key={t}>{t}</option>)}
            </select>
            <Icon icon="chevron-down" size={16} />
          </LoginSelect>
        </FormGroup>
        <Login2col className={"login-2col"}>
          <FormGroup label="비밀번호" labelInfo={req}><InputGroup required type="password" value={form.password} onChange={set('password')} autoComplete="new-password" /></FormGroup>
          <FormGroup label="비밀번호 확인" labelInfo={req}><InputGroup required type="password" value={form.confirm} onChange={set('confirm')} autoComplete="new-password" /></FormGroup>
        </Login2col>
        {err && <LoginErr intent="danger" icon="error" compact className={"login-err"}>{err}</LoginErr>}
        <Login2colLoginActions className={"login-2col login-actions"}>
          <Button size="large" icon="arrow-left" text="로그인으로" onClick={onBack} />
          <Button size="large" type="submit" intent="primary" text="신청하기" endIcon="send-message" />
        </Login2colLoginActions>
      </LoginSignupForm>
    </LoginMain>;
}
export default Signup;
const LoginErr = styled(Callout)`
  margin-bottom: 12px;
`;
const LoginMainDiv = styled.div`
  position: relative;
  display: flex;
  flex-direction: column;
  min-width: 0;
  min-height: 0;
  background: var(--bg-2);
  border: 1px solid var(--line);

  &::before {
    content: '';
    position: absolute;
    width: 7px;
    height: 7px;
    pointer-events: none;
    z-index: 1;
  }
  &::after {
    content: '';
    position: absolute;
    width: 7px;
    height: 7px;
    pointer-events: none;
    z-index: 1;
  }
  &::before {
    top: -1px;
    left: -1px;
    border-top: 1px solid var(--line-3);
    border-left: 1px solid var(--line-3);
  }
  &::after {
    bottom: -1px;
    right: -1px;
    border-bottom: 1px solid var(--line-3);
    border-right: 1px solid var(--line-3);
  }

  & .bp6-label {
    font-size: calc(14px * var(--fs));
    margin-bottom: 6px;
  }
  & .bp6-input {
    height: 42px;
    padding: 0 12px;
    font-size: calc(14px * var(--fs));
  }
  & .bp6-button.bp6-large {
    min-height: 44px;
    font-size: calc(15px * var(--fs));
    margin-top: 4px;
    border-radius: 4px;
  }
  & .login-signup-btn {
    margin-top: 10px;
  }
  & .panel-body {
    overflow: visible;
  }
  & .bp6-form-group label.bp6-label {
    display: flex;
    align-items: baseline;
    gap: 2px;
  }
  & .bp6-label .bp6-text-muted {
    color: var(--lg-red);
  }
  & .bp6-html-select select {
    height: 42px;
    padding: 0 30px 0 12px;
    font-size: calc(14px * var(--fs));
    border-radius: 4px;
  }
  & .bp6-html-select .bp6-icon {
    top: 13px;
    right: 10px;
    color: var(--lg-sub);
  }
  & .bp6-input:invalid:not(:placeholder-shown) {
    box-shadow: inset 0 0 0 1px var(--lg-line);
  }
`;
const LoginReq = styled.span`
  color: var(--lg-red);
  font-weight: 700;
  margin-left: 2px;
`;
const LoginSignupForm = styled.div`
  flex: 1;
  min-height: 0;
  overflow: auto;

  &.pad {
    padding: 12px;
  }

  & .bp6-form-group {
    margin-bottom: 10px;
  }
  & .bp6-form-group {
    margin-bottom: 14px;
  }
`;
const Login2col = styled.div`
  display: grid;
  grid-template-columns: 1fr 1fr;
  gap: 10px;

  & {
    gap: 12px;
  }
`;
const LoginRole = styled.div`
  display: grid;
  grid-template-columns: 1fr 1fr;
  gap: 10px;

  & button {
    display: flex;
    align-items: center;
    justify-content: center;
    gap: 8px;
    height: 44px;
    padding: 0 12px;
    border: 1px solid var(--lg-line);
    border-radius: 6px;
    background: #fff;
    color: var(--lg-sub);
    font: inherit;
    font-size: calc(14px * var(--fs));
    font-weight: 500;
    cursor: pointer;
    transition:
      border-color 0.12s,
      background 0.12s,
      color 0.12s;
  }
  & button .bp6-icon {
    color: #a3a8b0;
  }
  & button:hover {
    border-color: #c4c9d0;
    color: var(--lg-ink);
  }
  & button.on {
    border: 2px solid var(--lg-orange);
    background: #fff5f0;
    color: var(--lg-ink);
    font-weight: 700;
  }
  & button.on .bp6-icon {
    color: var(--lg-orange);
  }
  & button:focus-visible {
    outline: 2px solid var(--lg-orange);
    outline-offset: 2px;
  }
`;
const LoginSelect = styled.div`
  position: relative;

  & select {
    width: 100%;
    height: 42px;
    padding: 0 36px 0 12px;
    border: 0;
    border-radius: 4px;
    background: #fff;
    color: var(--lg-ink);
    box-shadow: inset 0 0 0 1px var(--lg-line);
    font: inherit;
    font-size: calc(14px * var(--fs));
    appearance: none;
    -webkit-appearance: none;
    cursor: pointer;
  }
  & select:hover {
    box-shadow: inset 0 0 0 1px #c4c9d0;
  }
  & select:focus {
    outline: none;
    box-shadow: inset 0 0 0 2px var(--lg-orange);
  }
  & .bp6-icon {
    position: absolute;
    top: 50%;
    right: 12px;
    transform: translateY(-50%);
    color: var(--lg-sub);
    pointer-events: none;
  }
`;
const Login2colLoginActions = styled.div`
  display: grid;
  grid-template-columns: 1fr 1fr;
  gap: 10px;

  & {
    gap: 12px;
  }
  & {
    margin-top: 30px;
  }
  & .bp6-button {
    min-height: 44px;
  }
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
