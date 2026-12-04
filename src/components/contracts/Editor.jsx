import { editKind, toDraft, fromDraft, WEATHER } from "../../utils/contract.js";
import { useState } from "react";
import { HTMLSelect, Button } from "@blueprintjs/core";
import { UNIT } from "../../utils/views/ContractTerms.js";
import { withStyles, useCssClassNames } from "../../styles/StyleScope.jsx";
import styles from "./contracts.module.css";
function Editor({
  row,
  current,
  onSave
}) {
  const cx = useCssClassNames([styles]);
  const kind = editKind(row);
  const start = toDraft(row, current);
  const [draft, setDraft] = useState(start);
  const value = fromDraft(row, draft);
  const label = `${row.label} 고칠 값`;
  const set = e => setDraft(e.target.value);
  return <div className={cx("ct-edit")}>
      {kind === 'weather' && <HTMLSelect value={draft} onChange={set} aria-label={label} options={Object.entries(WEATHER).map(([v, w]) => ({
      value: v,
      label: `${w.label} (계산 공제 ${w.deduct}%)`
    }))} />}
      {kind === 'bool' && <HTMLSelect value={draft} onChange={set} aria-label={label} options={[{
      value: 'true',
      label: '예'
    }, {
      value: 'false',
      label: '아니오'
    }]} />}
      {kind === 'number' && <input className={cx("bp6-input num")} type="number" min="0" step={row.fmt === 'usd' ? 100 : 1} value={draft} onChange={set} aria-label={label} />}
      {kind === 'datetime' && <input className={cx("bp6-input num")} type="datetime-local" value={draft} onChange={set} aria-label={label} />}
      {(kind === 'text' || kind === 'list') && <input className={cx("bp6-input ct-edit-text")} type="text" value={draft} onChange={set} aria-label={label} placeholder={kind === 'list' ? '쉼표로 나눠 적기 (예: 화재, 파업)' : '원본에 적힌 값'} />}
      {UNIT[row.fmt] && <span className={cx("faint tiny")}>{UNIT[row.fmt]}</span>}
      <Button icon="edit" text="고친 값 저장" disabled={value === undefined || draft === start} onClick={() => onSave(value)} />
    </div>;
}
export default withStyles(Editor, [styles]);
