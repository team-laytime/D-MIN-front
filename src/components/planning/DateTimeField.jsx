import styled from "@emotion/styled";
import { useRef } from "react";
import { fmt, fmtFull, toInput } from "../../utils/time.js";
import { Icon } from "@blueprintjs/core";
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
  return <Dtf className={`dtf ${bad ? 'bad' : ''}`}>
      <DtfText type="button" className={"dtf-text num"} onClick={open} aria-label={`${label}: ${value == null ? '없음' : fmt(value)} (바꾸기)`}>
        {value == null ? '—' : <span><DtfY className={"dtf-y"}>{fmtFull(value).slice(0, 5).replace('-', '/')}</DtfY>{fmt(value)}</span>}<Icon icon="calendar" size={12} />
      </DtfText>
      <DtfInput ref={ref} type="datetime-local" className={"dtf-input"} tabIndex={-1} aria-hidden="true" value={value == null ? '' : toInput(value)} onChange={e => onChange(e.target.value)} />
    </Dtf>;
}

/** 숫자 칸: 입력을 끝낼 때(Enter, 칸 벗어남) 확정한다. onCommit이 문구를 돌려주면 경고창을 띄우고 원래 값으로 돌린 뒤 다시 입력하게 한다 */
export default DateTimeField;
const Dtf = styled.span`
  position: relative;
  display: inline-flex;

  &.bad .dtf-text {
    border-color: var(--red);
    color: var(--red);
  }
`;
const DtfText = styled.button`
  display: inline-flex;
  align-items: center;
  gap: 8px;
  height: 34px;
  padding: 0 10px;
  border: 1px solid var(--line-2);
  border-radius: 3px;
  background: var(--input-bg);
  color: var(--fg);
  font: calc(13.5px * var(--fs)) var(--sans);
  font-variant-numeric: tabular-nums;
  white-space: nowrap;
  cursor: pointer;

  &:focus-visible {
    outline: none;
    border-color: var(--accent);
    box-shadow: 0 0 0 1px var(--accent);
  }
  &:hover {
    border-color: var(--line-3);
  }
  & .bp6-icon {
    color: var(--fg-3);
  }
`;
const DtfY = styled.span`
  @media (max-width: 1440px) {
    & {
      display: none;
    }
  }
`;
const DtfInput = styled.input`
  position: absolute;
  inset: 0;
  width: 100%;
  height: 100%;
  opacity: 0;
  pointer-events: none;
`;
