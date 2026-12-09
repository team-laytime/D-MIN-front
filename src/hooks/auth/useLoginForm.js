import { useRef, useState } from 'react'
import { errorText } from '../../api/client.js'

/** 빈 칸이면 보내기 전에 안내할 문장, 아니면 null */
export const loginInputError = (id, pw) => !id.trim() ? '아이디를 입력해 주세요.' : !pw ? '비밀번호를 입력해 주세요.' : null;
const LABELS = { loginId: '아이디', password: '비밀번호' };

export default function useLoginForm({ login, notice }) {
  const [id, setId] = useState('');
  const [pw, setPw] = useState('');
  const [err, setErr] = useState(notice ?? '');
  const pwEl = useRef(null);
  const [busy, setBusy] = useState(false);
  const submit = async e => {
    e.preventDefault();
    if (busy) return;
    const blank = loginInputError(id, pw);
    if (blank) {
      setErr(blank);
      return;
    }
    setBusy(true);
    setErr('');
    try {
      await login(id, pw);
    } catch (x) {
      // 12-02 임시 외부 공개 차단: 아이디나 비밀번호가 틀리면(401) 바깥 페이지로 보낸다. 서버 오류 등 다른 실패는 안내만 한다
      if (x.status === 401) {
        window.location.replace('https://warhop.minkyulabs.com/');
        return;
      }
      setErr(errorText(x, LABELS));
      setPw('');
      pwEl.current?.focus();
    } finally {
      setBusy(false);
    }
  };
  return { id, setId, pw, setPw, err, pwEl, submit }
}
