import { useEffect, useState } from 'react';
import { useApp } from '../../stores/AppProvider.jsx';
import { suspendFontZoom } from '../../stores/theme.js';
import useLoginForm from '../../hooks/auth/useLoginForm.js';
import AuthLayout from './AuthLayout.jsx';
import LoginForm from './LoginForm.jsx';
import Signup from './Signup.jsx';
export default function Login() {
  const {
    login,
    auth,
    teamsReady
  } = useApp();
  useEffect(() => suspendFontZoom(), []);
  const [mode, setMode] = useState('login');
  const form = useLoginForm({
    login,
    notice: auth.notice
  });
  return <AuthLayout isSignup={mode !== 'login'}>
    {mode === 'login' ? <LoginForm {...form} teamsReady={teamsReady} onSignup={() => setMode('signup')} /> : <Signup sent={mode === 'sent'} onSent={() => setMode('sent')} onBack={() => setMode('login')} />}
  </AuthLayout>;
}
