import { useState, useRef, useEffect } from "react";
import { Alert } from "@blueprintjs/core";
import { withStyles, useCssClassNames } from "../../styles/StyleScope.jsx";
import styles from "./planning.module.css";
/** 숫자 칸: 입력을 끝낼 때(Enter, 칸 벗어남) 확정한다. onCommit이 문구를 돌려주면 경고창을 띄우고 원래 값으로 돌린 뒤 다시 입력하게 한다 */
function NumField({
  value,
  label,
  onCommit
}) {
  const cx = useCssClassNames([styles]);
  const [draft, setDraft] = useState(String(value));
  const [warn, setWarn] = useState(null);
  const ref = useRef(null);
  useEffect(() => {
    setDraft(String(value));
  }, [value]);
  const commit = () => {
    const t = draft.trim();
    const v = Number(t);
    if (t === '' || !Number.isFinite(v)) {
      setDraft(String(value));
      return;
    }
    if (v === value) return;
    const msg = onCommit(v);
    if (msg) setWarn(msg);
  };
  return <>
      <input ref={ref} className={cx("pin-in")} inputMode="decimal" value={draft} aria-label={label} onChange={e => setDraft(e.target.value)} onBlur={commit} onKeyDown={e => {
      if (e.key === 'Enter') e.currentTarget.blur();
      if (e.key === 'Escape') {
        setDraft(String(value));
        e.currentTarget.blur();
      }
    }} />
      <Alert isOpen={!!warn} icon="warning-sign" intent="warning" confirmButtonText="다시 입력" onClose={() => {
      setWarn(null);
      setDraft(String(value));
      setTimeout(() => {
        ref.current?.focus();
        ref.current?.select();
      }, 0);
    }}>
        <p className={cx("num-warn")}>{warn}</p>
        <p className={cx("num-warn sub")}>다른 값을 입력해 주세요.</p>
      </Alert>
    </>;
}

/** 고칠 수 있는 엔진 값 한 칸: 이름, 값, 단위, 기본값과 되돌리기 */
export default withStyles(NumField, [styles]);
