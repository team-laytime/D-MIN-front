import ownedStyles from "../precedents/precedents.module.css";
import Panel from "../common/Panel.jsx";
import { Button, Checkbox } from "@blueprintjs/core";
import { changeText } from "../../utils/incidents.js";
import { fmt } from "../../utils/time.js";
import { withStyles, useCssClassNames } from "../../styles/StyleScope.jsx";
import styles from "../planning/planning.module.css";
import styles1 from "./comparison.module.css";
/**
 * 11-25 조건 변경 요청: 받은 메일 중 반영할 것을 골라 한꺼번에 결정한다. 고른 것은 반영, 나머지는 반영 안 함으로 모두 해소.
 * 체크한 조합마다 A · B · C를 계산해 저장해 두고, 체크를 바꾸면 그 조합의 후보로 바뀐다. 계획 조건 반영은 확정할 때 한 번.
 */
function MailDecide({
  scen,
  mails,
  decided,
  decision,
  onDecide,
  onUndo,
  onTry,
  sel,
  onToggle,
  isCached,
  shownIds,
  canEdit,
  running
}) {
  const cx = useCssClassNames([styles, styles1, ownedStyles]);
  // 12-03 체크박스는 계속 켜고 끈다. 체크한 조합을 계산해 둔 적이 있으면 바로 그 후보로 바뀌고, 처음이면 「조건 반영」으로 계산한다.
  //   계획 조건은 확정할 때 체크한 것만 반영한다 — 그 전에는 체크를 풀면 그대로 되돌아간다.
  const ids = mails.map(({
    inc
  }) => inc.id);
  const picked = sel.filter(id => ids.includes(id));
  const same = (a, b) => a.length === b.length && a.every(x => b.includes(x));
  const showing = picked.length > 0 && same(picked, shownIds);
  const applied = decided.filter(d => d.status === 'applied');
  return <Panel code="CHANGE-REQ" title={`조건 변경 요청 ${mails.length + decided.length}건`} pad actions={decision && <Button size="small" icon="undo" disabled={!canEdit || running} onClick={onUndo} title="마지막으로 반영한 조건을 되돌립니다(그 전 후보로 바로 돌아감)">되돌리기</Button>}>
      <ul className={cx("md-list")}>
        {decided.map(({
        inc,
        status
      }) => <li key={inc.id} className={cx(`md-done ${status === 'applied' ? 'on' : 'off'}`)}>
            <Checkbox checked={status === 'applied'} disabled aria-label={`${inc.title} ${status === 'applied' ? '반영됨' : '반영 안 함'}`} />
            <span><span className={cx(`sev ${status === 'applied' ? 'ok' : 'low'}`)}>{status === 'applied' ? '반영됨' : '반영 안 함'}</span> {changeText(scen, inc)}
              <small>{inc.from} · {fmt(inc.at)}</small>
            </span>
          </li>)}
        {mails.map(({
        inc
      }) => <li key={inc.id} className={cx(sel.includes(inc.id) ? 'pick' : '')}>
            <Checkbox checked={sel.includes(inc.id)} disabled={!canEdit || running} onChange={() => onToggle(inc.id)} aria-label={`${inc.title} 반영`} />
            <span><span className={cx("sev mail")}>{inc.kind}</span> {changeText(scen, inc)}
              <small>{inc.from} · {fmt(inc.at)}</small>
            </span>
          </li>)}
      </ul>
      <div className={cx("md-foot")}>
        <span className={cx("small")}>{decided.length ? <>반영됨 <b>{applied.length}</b>건 · </> : null}체크 <b>{picked.length}</b>건</span>
        {!mails.length ? <span className={cx("small muted")}>모두 정했습니다</span> : !picked.length ? <span className={cx("small muted")}>체크하면 그 조건으로 계산해 봅니다</span> : showing ? <span className={cx("small c-green")}>이 조건의 후보를 보는 중</span> : <Button size="small" intent="primary" icon="arrow-right" disabled={!canEdit || running} title="체크한 조건을 넣고 A · B · C를 계산해 봅니다. 계획 조건은 확정할 때 반영합니다" onClick={() => onTry(picked)}>{isCached(picked) ? '저장한 결과 보기' : `조건 반영 (${picked.length}건)`}</Button>}
      </div>
    </Panel>;
}

/** 12-03 조건 반영 띠: 지금 보는 후보가 어떤 조건을 넣은 것인지 · 기준으로 돌아가기(체크 모두 풀기) */
export default withStyles(MailDecide, [styles, styles1, ownedStyles]);
