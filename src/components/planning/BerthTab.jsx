import { useState } from "react";
import BerthTabView from "./BerthTabView.jsx";
import { withStyles } from "../../styles/StyleScope.jsx";
import styles from "./planning.module.css";
/** 부두 탭: 왼쪽 선석 목록, 오른쪽 그 선석의 제원과 사용 불가 구간(고칠 수 있음) */
function BerthTab({
  scen,
  piers,
  blocksOf,
  addBlock,
  editBlock,
  removeBlock,
  setBlockTime,
  shift
}) {
  const [openId, setOpenId] = useState(scen.berths[0]?.id ?? null);
  const b = scen.berths.find(x => x.id === openId) ?? scen.berths[0];
  const mine = scen.blocks.map((x, i) => ({
    x,
    i
  })).filter(({
    x
  }) => !x.berths || x.berths.includes(b.id));
  const label = x => x.label ?? x.code;
  return <BerthTabView addBlock={addBlock} b={b} blocksOf={blocksOf} editBlock={editBlock} label={label} mine={mine} piers={piers} removeBlock={removeBlock} setBlockTime={setBlockTime} setOpenId={setOpenId} shift={shift} />;
}

/** 선박 탭: 왼쪽 목록(선박, ETA) + 오른쪽 상세 또는 두 척 비교 */
export default withStyles(BerthTab, [styles]);
