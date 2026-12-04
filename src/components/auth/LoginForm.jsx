import { Button, Callout, FormGroup, InputGroup } from '@blueprintjs/core'
import { useCssClassNames, withStyles } from '../../styles/StyleScope.jsx'
import styles from './auth.module.css'

function LoginForm({ id, setId, pw, setPw, err, pwEl, submit, teamsReady, onSignup }) {
  const cx = useCssClassNames([styles])
  return <form className={cx('login-card login-main panel')} onSubmit={submit} aria-labelledby="login-title">
    <header className={cx('panel-head')}><h2 className={cx('panel-title')} id="login-title">로그인</h2></header>
    <div className={cx('panel-body pad')}>
      <FormGroup label="아이디" labelFor="login-id">
        <InputGroup id="login-id" value={id} autoFocus placeholder="사번 또는 아이디" onChange={e => setId(e.target.value)} autoComplete="username" />
      </FormGroup>
      <FormGroup label="비밀번호" labelFor="login-pw">
        <InputGroup id="login-pw" type="password" inputRef={pwEl} value={pw} onChange={e => setPw(e.target.value)} autoComplete="current-password" />
      </FormGroup>
      {err && <Callout intent="danger" icon="error" compact className={cx('login-err')}>{err}</Callout>}
      <Button type="submit" intent="primary" fill size="large" text="로그인" endIcon="arrow-right" />
      <div className={cx('login-alt')} aria-hidden="true" />
      <Button className={cx('login-signup-btn')} disabled={!teamsReady} fill size="large" text="회원가입" onClick={onSignup} />
    </div>
  </form>
}
export default withStyles(LoginForm, [styles])
