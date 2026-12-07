import Vd2Body from "./primitives/Vd2Body.jsx";
import Vd2Grid from "./primitives/Vd2Grid.jsx";
import Vd2Head from "./primitives/Vd2Head.jsx";
import Vd2 from "./primitives/Vd2.jsx";
import styled from "@emotion/styled";
import { Button, Icon } from "@blueprintjs/core";
import { vesselGroups } from "../../utils/views/ScenarioInput.js";
import { useApp } from "../../stores/AppProvider.jsx";
import ContractCheckRequest from "./ContractCheckRequest.jsx";
import { Fragment } from "react";
function VesselDetail({
  v,
  rawOf,
  etaOf,
  picked,
  onPick
}) {
  const {
    isScheduler
  } = useApp();
  return <Vd2 className={"vd2"}>
      <Vd2Head className={"vd2-head"}>
        <h3>{v.name}</h3>
        <Vd2Pick className={"vd2-pick"} icon={picked ? 'tick' : 'add'} active={picked} onClick={onPick}>{picked ? '비교에 넣음' : '비교에 넣기'}</Vd2Pick>
      </Vd2Head>
      <Vd2Body className={"vd2-body"}>
        {vesselGroups(v, rawOf, etaOf).map(g => <Fragment key={g.title}><Vd2Grid className={`vd2-grid ${g.lock ? 'locked' : ''}`}>
            <caption>{g.title}{g.lock && <Icon icon="lock" size={12} />}</caption>
            <tbody>
              {g.rows.map(([k, val, note]) => <tr key={k}><th>{k}</th><td>{val}{note && <small>{note}</small>}</td></tr>)}
            </tbody>
          </Vd2Grid>{g.lock && isScheduler && <ContractCheckRequest v={v} />}</Fragment>)}
      </Vd2Body>
    </Vd2>;
}
export default VesselDetail;
const Vd2Pick = styled(Button)`
  &.bp6-button {
    margin-left: auto;
    height: 34px;
    font-size: calc(12.5px * var(--fs));
  }
`;
