import ScreenBody from "./ScreenBody.jsx";
import styled from "@emotion/styled";
import { itemOf } from "../../stores/workspace.js";
import Steps from "./Steps.jsx";
function Screen({
  bodyAs: Body = "div",
  tab,
  title,
  desc,
  step,
  actions,
  bodyClass = '',
  children,
  className = ""
}) {
  const item = itemOf(tab);
  return <CommonScreen className={`screen ${className}`}>
      <CommonScreenHead className={"screen-head"}>
        <div>
          <CommonScreenTitle className={"screen-title"}>{title ?? item?.label}</CommonScreenTitle>
        </div>
        {desc && <CommonScreenDesc className={"screen-desc"}>{desc}</CommonScreenDesc>}
        {step && <Steps now={step} />}
        {actions && <CommonScreenActions className={"screen-actions"}>{actions}</CommonScreenActions>}
      </CommonScreenHead>
      <ScreenBody className={`screen-body ${bodyClass}`} as={Body}>{children}</ScreenBody>
    </CommonScreen>;
}
export default Screen;
const CommonScreen = styled.div`
  height: 100%;
  display: flex;
  flex-direction: column;
  min-height: 0;
`;
const CommonScreenHead = styled.div`
  display: flex;
  align-items: center;
  gap: 16px;
  padding: 12px 16px 10px;
  border-bottom: 1px solid var(--line);
  background: var(--bg-1);
`;
const CommonScreenTitle = styled.h1`
  font-size: calc(17px * var(--fs));
  font-weight: 600;
  letter-spacing: -0.01em;
`;
const CommonScreenDesc = styled.p`
  font-size: calc(12px * var(--fs));
  color: var(--fg-2);
`;
const CommonScreenActions = styled.div`
  margin-left: auto;
  display: flex;
  gap: 8px;
  align-items: center;
`;
