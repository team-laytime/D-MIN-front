import MailPreview from "../reports/primitives/MailPreview.jsx";
import styled from "@emotion/styled";
import { MARK, groupOf, rowsOf } from "../../utils/views/MailBody.js";
import RiskTable from "./RiskTable.jsx";
import Gantt from "./Gantt.jsx";
import Tanks from "./Tanks.jsx";
import Dem from "./Dem.jsx";
function MailBody({
  text,
  plan
}) {
  const out = [];
  let last = 0;
  for (const m of text.matchAll(MARK)) {
    if (m.index > last) {
      const t = text.slice(last, m.index).replace(/^\n+/, '').replace(/\n+$/, '');
      if (t) out.push(<MailPreview key={`t${last}`} className={"ml-preview"}>{t}</MailPreview>);
    }
    const g = groupOf(m[2]);
    const k = `b${m.index}`;
    out.push(m[1] === '표' ? <RiskTable key={k} plan={plan} g={g} /> : m[1] === '간트' ? <Gantt key={k} rows={rowsOf(plan, m[2])} /> : m[1] === '입출항' ? <RiskTable key={k} plan={plan} g={g} port /> : m[1] === '탱크' ? <Tanks key={k} plan={plan} tank={g?.tank} /> : <Dem key={k} plan={plan} />);
    last = m.index + m[0].length;
  }
  if (last < text.length) {
    const t = text.slice(last).replace(/^\n+/, '');
    if (t) out.push(<MailPreview key={`t${last}`} className={"ml-preview"}>{t}</MailPreview>);
  }
  return <Mlb className={"mlb"}>{out}</Mlb>;
}
export default MailBody;
const Mlb = styled.div`
  display: grid;
  gap: 8px;
  min-width: 0;

  & > * {
    min-width: 0;
    max-width: 100%;
  }
`;
