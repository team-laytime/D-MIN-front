import Sev from "../precedents/primitives/Sev.jsx";
import styled from "@emotion/styled";
import { Button } from "@blueprintjs/core";
import { changeText } from "../../utils/incidents.js";
/** 12-03 조건 반영 띠: 지금 보는 후보가 어떤 조건을 넣은 것인지 · 기준으로 돌아가기(체크 모두 풀기) */
function ConditionBar({
  scen,
  cv,
  onBack
}) {
  const incs = cv.incIds.map(id => scen.incidents.find(i => i.id === id)).filter(Boolean);
  return <CondBar className={"cond-bar"} role="region" aria-label="조건 반영">
      <Button icon="arrow-left" onClick={onBack}>기준으로</Button>
      <CondBarBody className={"cond-bar-body"}>
        <b>조건 반영 {cv.running ? '· 계산 중' : ''}</b>
        <span className={"small"}>계획 조건은 아직 그대로입니다. 아래 후보는 이 조건 {incs.length}건을 넣고 계산한 값이고, 이 후보로 확정하면 조건도 함께 반영됩니다.</span>
        <CondBarList className={"cond-bar-list"}>{incs.map(inc => <li key={inc.id}><Sev className={"sev mail"}>{inc.kind}</Sev> {changeText(scen, inc)}</li>)}</CondBarList>
      </CondBarBody>
    </CondBar>;
}

/** 마운트될 때 한 번 run을 부른다(조건 반영 뒤 이어서 확정) */
export default ConditionBar;
const CondBar = styled.div`
  display: flex;
  align-items: flex-start;
  gap: 14px;
  padding: 12px 14px;
  border: 1px solid var(--accent, #2d72d2);
  border-radius: 6px;
  background: color-mix(in srgb, var(--accent, #2d72d2) 7%, transparent);
`;
const CondBarBody = styled.div`
  flex: 1;
  display: flex;
  flex-direction: column;
  gap: 4px;
  min-width: 0;
`;
const CondBarList = styled.ul`
  margin: 2px 0 0;
  padding: 0;
  list-style: none;
  display: flex;
  flex-wrap: wrap;
  gap: 4px 14px;
  font-size: calc(12.5px * var(--fs));
`;
