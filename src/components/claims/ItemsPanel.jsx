import Panel from "../common/Panel.jsx";
import { NonIdealState } from "@blueprintjs/core";
import { isGuess, ITEM_KIND, reasonText, hoursText, usd } from "../../utils/demurrage.js";
import { withStyles, useCssClassNames } from "../../styles/StyleScope.jsx";
import styles from "./claims.module.css";
function ItemsPanel({
  items,
  focus,
  onPick,
  onFocus
}) {
  const cx = useCssClassNames([styles]);
  return <Panel code="ITEMS" title="검토 항목" desc="중요한 순서입니다. 누르면 해당 행으로 이동합니다">
      {!items.length ? <NonIdealState icon="tick-circle" title="검토할 항목이 없습니다" description="모든 행을 확인했고 쟁점도 없습니다." /> : <ul className={cx("dm-items")}>
            {items.map((it, i) => <li key={i}>
                <button type="button" className={cx(`dm-item ${focus === it ? 'on' : ''} ${isGuess(it.reason) ? 'guess' : ''}`)} onClick={() => onPick(it)} onFocus={() => onFocus(it)}>
                  <span className={cx(`chip ${it.kind === 'blocker' ? 'red' : it.kind === 'finding' ? 'accent' : 'amber'}`)}>{ITEM_KIND[it.kind]}</span>
                  <span className={cx("dm-item-main")}>
                    <span>{reasonText(it.reason)}</span>
                    <span className={cx("faint tiny")}>{[it.id && `행 ${it.id}`, it.page && `${it.page}쪽`, it.hours != null && hoursText(it.hours)].filter(Boolean).join(' · ')}</span>
                  </span>
                  {it.amount_impact_cents != null && <span className={cx("num c-accent")}>{usd(it.amount_impact_cents)}</span>}
                </button>
              </li>)}
          </ul>}
    </Panel>;
}

// 원문 위치: 목업은 문서 미리보기 자리 + 인용 글. 진짜 서버가 붙으면 쪽 이미지를 받아 그린다.
export default withStyles(ItemsPanel, [styles]);
