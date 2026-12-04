import { useRef } from "react";
import { fmt, fmtFull, toInput } from "../../utils/time.js";
import { Icon } from "@blueprintjs/core";
import { withStyles, useCssClassNames } from "../../styles/StyleScope.jsx";
import styles from "./planning.module.css";
/**
 * 11-26 날짜 · 시각 칸: 고르는 창(브라우저 달력)은 연도까지 고른다. 칸에는 「2025/11/03 15:47」, 화면이 좁으면 연도를 빼고
 * 「11/03 15:47」만 보인다(시각이 잘리지 않게). 칸을 누르면 달력이 열린다. onChange는 datetime-local 값('YYYY-MM-DDTHH:mm')
 */
function DateTimeField({
  value,
  label,
  onChange,
  bad = false
}) {
  const cx = useCssClassNames([styles]);
  const ref = useRef(null);
  const open = () => {
    const el = ref.current;
    if (!el) return;
    try {
      el.showPicker();
    } catch {
      el.focus();
    }
  };
  return <span className={cx(`dtf ${bad ? 'bad' : ''}`)}>
      <button type="button" className={cx("dtf-text num")} onClick={open} aria-label={`${label}: ${value == null ? '없음' : fmt(value)} (바꾸기)`}>
        {value == null ? '—' : <span><span className={cx("dtf-y")}>{fmtFull(value).slice(0, 5).replace('-', '/')}</span>{fmt(value)}</span>}<Icon icon="calendar" size={12} />
      </button>
      <input ref={ref} type="datetime-local" className={cx("dtf-input")} tabIndex={-1} aria-hidden="true" value={value == null ? '' : toInput(value)} onChange={e => onChange(e.target.value)} />
    </span>;
}

/** 숫자 칸: 입력을 끝낼 때(Enter, 칸 벗어남) 확정한다. onCommit이 문구를 돌려주면 경고창을 띄우고 원래 값으로 돌린 뒤 다시 입력하게 한다 */
export default withStyles(DateTimeField, [styles]);
