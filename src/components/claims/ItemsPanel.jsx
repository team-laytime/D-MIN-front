import Chip from "../common/Chip.jsx";
import styled from "@emotion/styled";
import Panel from "../common/Panel.jsx";
import { NonIdealState } from "@blueprintjs/core";
import { isGuess, ITEM_KIND, reasonText, hoursText, usd } from "../../utils/demurrage.js";
function ItemsPanel({
  items,
  focus,
  onPick,
  onFocus
}) {
  return <Panel code="ITEMS" title="검토 항목" desc="먼저 볼 것부터 나열했습니다. 누르면 청구 내역의 그 행과 원문으로 갑니다">
      {!items.length ? <NonIdealState icon="tick-circle" title="검토할 항목이 없습니다" description="모든 행을 확인했고 쟁점도 없습니다." /> : <ClaimItems className={"dm-items"}>
            {items.map((it, i) => <li key={i}>
                <ClaimItem type="button" className={`dm-item ${focus === it ? 'on' : ''} ${isGuess(it.reason) ? 'guess' : ''}`} onClick={() => onPick(it)} onFocus={() => onFocus(it)}>
                  <Chip className={`chip ${it.kind === 'blocker' ? 'red' : it.kind === 'finding' ? 'accent' : 'amber'}`}>{ITEM_KIND[it.kind]}</Chip>
                  <ClaimItemMain className={"dm-item-main"}>
                    <span>{reasonText(it.reason)}</span>
                    <span className={"faint tiny"}>{[it.id && (/^e\d+$/.test(it.id) ? `${it.id.slice(1)}행` : '추가한 행'), it.page && `청구서 ${it.page}쪽`, it.hours != null && hoursText(it.hours)].filter(Boolean).join(' · ')}</span>
                  </ClaimItemMain>
                  {it.amount_impact_cents != null && <span className={"num c-accent"}>{usd(it.amount_impact_cents)}</span>}
                </ClaimItem>
              </li>)}
          </ClaimItems>}
    </Panel>;
}

// 원문 위치: 목업은 문서 미리보기 자리 + 인용 글. 진짜 서버가 붙으면 쪽 이미지를 받아 그린다.
export default ItemsPanel;
const ClaimItems = styled.ul`
  margin: 0;
  padding: 0;
  list-style: none;
`;
const ClaimItem = styled.button`
  width: 100%;
  display: flex;
  align-items: center;
  gap: 10px;
  padding: 8px 12px;
  border: 0;
  border-bottom: 1px solid var(--line);
  background: none;
  color: var(--fg);
  text-align: left;
  cursor: pointer;

  &:hover {
    background: var(--bg-4);
  }
  &.on {
    background: var(--accent-wash);
    box-shadow: inset 2px 0 0 var(--accent);
  }
  &.guess {
    box-shadow: inset 2px 0 0 var(--red);
  }
  &.guess.on {
    box-shadow: inset 2px 0 0 var(--accent);
  }
  & .chip {
    flex: none;
    min-width: 72px;
    justify-content: center;
  }
`;
const ClaimItemMain = styled.span`
  display: flex;
  flex-direction: column;
  gap: 1px;
  min-width: 0;
  margin-right: auto;
`;
