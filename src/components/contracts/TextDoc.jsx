import styled from "@emotion/styled";
import { findQuoteInText } from "../../utils/contract.js";
import { rowKeyOf } from "../../utils/views/ContractTerms.js";
import { Fragment } from "react";
// recap 본문: 근거 문장 위치를 찾아(findQuoteInText) 겹치는 구간은 합치고, 칠한 구간을 누르면 설명
function TextDoc({
  text,
  marks,
  field,
  sel,
  onSel
}) {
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
  return <CtTxt className={"ct-txt"}>
      {parts.map(({
      a,
      b,
      keys
    }) => keys.length ? <mark key={a} role="button" tabIndex={0} className={`${keys.some(k => rowKeyOf(k) === field) ? 'on' : 'other'} ${keys.includes(sel) ? 'sel' : ''}`} aria-label={`근거 문장: ${keys.join(', ')}`} onClick={() => onSel(keys[0])} onKeyDown={e => {
      if (e.key === 'Enter' || e.key === ' ') {
        e.preventDefault();
        onSel(keys[0]);
      }
    }}>{text.slice(a, b)}</mark> : <Fragment key={a}>{text.slice(a, b)}</Fragment>)}
    </CtTxt>;
}
export default TextDoc;
const CtTxt = styled.pre`
  margin: 0;
  padding: 10px 12px;
  white-space: pre-wrap;
  background: var(--bg-1);
  color: var(--fg);
  font-family: var(--mono);
  line-height: 1.7;

  & mark {
    padding: 0 1px;
    background: none;
    color: inherit;
    font-weight: 700;
    text-decoration: underline 2px var(--accent);
    text-underline-offset: 3px;
    cursor: pointer;
  }
  & mark.other {
    font-weight: 600;
    text-decoration: underline 1px dashed var(--blue);
  }
  & mark.sel {
    background: var(--accent-wash);
  }
`;
