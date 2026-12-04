import { findQuoteInText } from "../../utils/contract.js";
import { rowKeyOf } from "../../utils/views/ContractTerms.js";
import { Fragment } from "react";
import { withStyles, useCssClassNames } from "../../styles/StyleScope.jsx";
import styles from "./contracts.module.css";
// recap 본문: 근거 문장 위치를 찾아(findQuoteInText) 겹치는 구간은 합치고, 칠한 구간을 누르면 설명
function TextDoc({
  text,
  marks,
  field,
  sel,
  onSel
}) {
  const cx = useCssClassNames([styles]);
  const ranges = marks.map(([k, c]) => {
    const r = findQuoteInText(text, c.evidence.quote);
    return r && {
      s: r[0],
      e: r[1],
      k
    };
  }).filter(Boolean);
  const cuts = [...new Set([0, text.length, ...ranges.flatMap(r => [r.s, r.e])])].sort((a, b) => a - b);
  const parts = cuts.slice(0, -1).map((a, i) => ({
    a,
    b: cuts[i + 1],
    keys: ranges.filter(r => r.s <= a && r.e >= cuts[i + 1]).map(r => r.k)
  }));
  return <pre className={cx("ct-txt")}>
      {parts.map(({
      a,
      b,
      keys
    }) => keys.length ? <mark key={a} role="button" tabIndex={0} className={cx(`${keys.some(k => rowKeyOf(k) === field) ? 'on' : 'other'} ${keys.includes(sel) ? 'sel' : ''}`)} aria-label={`근거 문장: ${keys.join(', ')}`} onClick={() => onSel(keys[0])} onKeyDown={e => {
      if (e.key === 'Enter' || e.key === ' ') {
        e.preventDefault();
        onSel(keys[0]);
      }
    }}>{text.slice(a, b)}</mark> : <Fragment key={a}>{text.slice(a, b)}</Fragment>)}
    </pre>;
}
export default withStyles(TextDoc, [styles]);
