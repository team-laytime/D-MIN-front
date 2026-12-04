// 12-02 서버 로그인(POST /api/auth/login, 세션 쿠키). 승인된 계정은 사번으로, 첫 관리자는 admin으로 들어온다.
//   계정의 역할(서버)이 곧 화면 역할이다(lib/auth.js ROLE_OF). 관리자는 관리자 화면으로 간다.
import { useEffect, useRef, useState } from 'react'
import { Button, Callout, FormGroup, Icon, InputGroup } from '@blueprintjs/core'
import { errorText } from '../lib/api.js'
import { SIGNUP_LABELS, submitSignup } from '../lib/auth.js'
import { SCHEDULER_TEAM, TEAMS } from '../lib/accounts.js'
import { useApp } from '../state/app.jsx'
import { suspendFontZoom } from '../state/theme.js'
import './login.css'

export default function Login() {
  const { login, auth, teamsReady } = useApp()
  // 세션이 끝나 로그인 화면으로 왔으면 그 안내를 기존 오류 자리에 보인다(화면 모양은 그대로)
  useEffect(() => suspendFontZoom(), [])
  // 11-20 피드백: 역할을 고르는 카드를 없앴다. 들어온 아이디가 곧 역할이다.
  const [id, setId] = useState('')
  const [pw, setPw] = useState('')
  const [err, setErr] = useState(auth.notice ?? '')
  const pwEl = useRef(null)
  const [mode, setMode] = useState('login') // 'login' | 'signup' | 'sent'
  const [busy, setBusy] = useState(false)
  const submit = async (e) => {
    e.preventDefault()
    if (busy) return
    setBusy(true); setErr('')
    try {
      await login(id, pw)
    } catch (x) {
      // 12-02 임시 외부 공개 차단: 아이디나 비밀번호가 틀리면(401) 바깥 페이지로 보낸다. 서버 오류 등 다른 실패는 안내만 한다
      if (x.status === 401) { window.location.replace('https://warhop.minkyulabs.com/'); return }
      setErr(errorText(x))
      setPw(''); pwEl.current?.focus()
    } finally { setBusy(false) }
  }

  return (
    <div className="login-page">
      <main className="login-stage">
      <div className={`login-side${mode === 'login' ? '' : ' is-signup'}`}>
        <div className="login-logo">
          <img src="/brand/dmin-logo.png" alt="" width="44" height="44" />
          <span className="login-word">D-MIN</span>
        </div>
      {mode === 'login' ? (
      <form className="login-card login-main panel" onSubmit={submit} aria-labelledby="login-title">
        <header className="panel-head">
          <h2 className="panel-title" id="login-title">로그인</h2>
        </header>
        <div className="panel-body pad">
          <FormGroup label="아이디" labelFor="login-id">
            <InputGroup id="login-id" value={id} autoFocus placeholder="사번 또는 아이디" onChange={(e) => setId(e.target.value)} autoComplete="username" />
          </FormGroup>
          <FormGroup label="비밀번호" labelFor="login-pw">
            <InputGroup id="login-pw" type="password" inputRef={pwEl} value={pw} onChange={(e) => setPw(e.target.value)} autoComplete="current-password" />
          </FormGroup>
          {err && <Callout intent="danger" icon="error" compact className="login-err">{err}</Callout>}
          <Button type="submit" intent="primary" fill size="large" text="로그인" endIcon="arrow-right" />
          <div className="login-alt" aria-hidden="true" />
          <Button className="login-signup-btn" disabled={!teamsReady} fill size="large" text="회원가입" onClick={() => setMode('signup')} />
        </div>
      </form>
      ) : <Signup sent={mode === 'sent'} onSent={() => setMode('sent')} onBack={() => setMode('login')} />}
      </div>
      </main>
      {/* 11-25 푸터 자리(임시 문구, 이름은 나중에 뺌) */}
      {/* Footer Made by Minkyu 제거. Editor: Ph.D 홍 */}
      <footer className="login-footer"></footer>
    </div>
  )
}

/** 11-23 피드백: 회원가입. 사내 시스템이라 바로 쓰는 계정이 아니라 신청 → 관리자 승인 방식이다.
 *  12-02 서버에 신청한다(POST /api/auth/signup-requests). 승인되면 사번이 로그인 아이디가 된다. */
function Signup({ sent, onSent, onBack }) {
  const [role, setRole] = useState('user')
  const [form, setForm] = useState({ name: '', employeeNo: '', email: '', team: TEAMS[0], password: '', confirm: '' })
  const [err, setErr] = useState('')
  const [busy, setBusy] = useState(false)
  const set = (k) => (e) => setForm((f) => ({ ...f, [k]: e.target.value }))
  const pickRole = (r) => { setRole(r); setForm((f) => ({ ...f, team: r === 'scheduler' ? SCHEDULER_TEAM : TEAMS[0] })) }
  if (sent) {
    return (
      <div className="login-card login-main panel">
        <header className="panel-head"><h2 className="panel-title">신청 완료</h2></header>
        <div className="panel-body pad">
          <Callout intent="success" icon="tick-circle" title="계정 신청을 받았습니다">관리자가 소속과 역할을 확인한 뒤 승인하면 메일로 알려 드립니다. 승인 전에는 로그인할 수 없습니다.</Callout>
          <Button fill size="large" style={{ marginTop: 24 }} icon="arrow-left" text="로그인으로" onClick={onBack} />
        </div>
      </div>
    )
  }
  const submit = async (e) => {
    e.preventDefault()
    if (busy) return
    if (form.password !== form.confirm) { setErr('비밀번호 확인이 맞지 않습니다.'); return }
    setBusy(true); setErr('')
    try {
      await submitSignup({ ...form, role })
      onSent()
    } catch (x) {
      setErr(errorText(x, SIGNUP_LABELS))
    } finally { setBusy(false) }
  }
  const req = <span className="login-req">*</span>
  return (
    <form className="login-card login-main panel" onSubmit={submit}>
      <header className="panel-head"><h2 className="panel-title">회원가입 (계정 신청)</h2></header>
      <div className="panel-body pad login-signup-form">
        <div className="login-2col">
          <FormGroup label="이름" labelInfo={req}><InputGroup required placeholder="홍길동" value={form.name} onChange={set('name')} maxLength={50} /></FormGroup>
          <FormGroup label="사번" labelInfo={req}><InputGroup required placeholder="SK00000" value={form.employeeNo} onChange={set('employeeNo')} maxLength={20} /></FormGroup>
        </div>
        <FormGroup label="회사 메일" labelInfo={req}><InputGroup required type="email" placeholder="name@example.com" value={form.email} onChange={set('email')} /></FormGroup>
        <FormGroup label="요청 역할" labelInfo={req}>
          <div className="login-role" role="radiogroup" aria-label="요청 역할">
            {[{ value: 'scheduler', label: '선박 스케줄러', icon: 'timeline-events' }, { value: 'user', label: '일정 이용자', icon: 'calendar' }].map((o) => (
              <button key={o.value} type="button" role="radio" aria-checked={role === o.value} className={role === o.value ? 'on' : ''} onClick={() => pickRole(o.value)}>
                <Icon icon={o.icon} size={16} />
                <span>{o.label}</span>
              </button>
            ))}
          </div>
        </FormGroup>
        <FormGroup label={role === 'user' ? '담당 부두 · 팀' : '소속 팀'} labelInfo={req}>
          <div className="login-select">
            <select key={role} required value={form.team} onChange={set('team')}>
              {(role === 'user' ? TEAMS : [SCHEDULER_TEAM]).map((t) => <option key={t}>{t}</option>)}
            </select>
            <Icon icon="chevron-down" size={16} />
          </div>
        </FormGroup>
        <div className="login-2col">
          <FormGroup label="비밀번호" labelInfo={req}><InputGroup required type="password" value={form.password} onChange={set('password')} autoComplete="new-password" /></FormGroup>
          <FormGroup label="비밀번호 확인" labelInfo={req}><InputGroup required type="password" value={form.confirm} onChange={set('confirm')} autoComplete="new-password" /></FormGroup>
        </div>
        {err && <Callout intent="danger" icon="error" compact className="login-err">{err}</Callout>}
        <div className="login-2col login-actions">
          <Button size="large" icon="arrow-left" text="로그인으로" onClick={onBack} />
          <Button size="large" type="submit" intent="primary" text="신청하기" endIcon="send-message" />
        </div>
      </div>
    </form>
  )
}
