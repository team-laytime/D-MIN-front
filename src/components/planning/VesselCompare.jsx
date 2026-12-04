import Vd2Body from "./primitives/Vd2Body.jsx";
import Vd2Head from "./primitives/Vd2Head.jsx";
import styled from "@emotion/styled";
import { vesselGroups } from "../../utils/views/ScenarioInput.js";
import { Button, Icon } from "@blueprintjs/core";
function VesselCompare({
  pair,
  rawOf,
  etaOf,
  onClose,
  onClear
}) {
  const [a, b] = pair;
  const ga = vesselGroups(a, rawOf, etaOf),
    gb = vesselGroups(b, rawOf, etaOf);
  return <Vd2Vessel className={"vd2 vc2"}>
      <Vd2Head className={"vd2-head"}>
        <h3>두 척 비교</h3>
        <VesselActions className={"vc2-actions"}>
          <Button icon="cross" onClick={onClear}>선택 지우기</Button>
          <Button icon="arrow-left" onClick={onClose}>상세로</Button>
        </VesselActions>
      </Vd2Head>
      <Vd2Body className={"vd2-body"}>
        <VesselTable className={"vc2-table"}>
          <colgroup><VesselK className={"vc2-k"} /><col /><col /></colgroup>
          <thead><tr><th /><th>{a.name}</th><th>{b.name}</th></tr></thead>
          {ga.map((g, gi) => <tbody key={g.title}>
              <VesselGroup className={"vc2-group"}><th colSpan={3}>{g.title}{g.lock && <Icon icon="lock" size={12} />}</th></VesselGroup>
              {g.rows.map(([k, va], ri) => {
            const vb = gb[gi].rows[ri][1];
            return <tr key={k} className={va !== vb ? 'diff' : ''}><th>{k}</th><td>{va}</td><td>{vb}</td></tr>;
          })}
            </tbody>)}
        </VesselTable>
      </Vd2Body>
    </Vd2Vessel>;
}

/**
 * 계획 기간 풍속 선 그래프. 11-26 부두 묶음별 하역 중단 풍속(주황 점선)과 이안 기준 풍속(빨강 점선, 엔진 접안 불가 기준)을 함께 그린다.
 * 계획용으로 낮춘 기준(plan)이 있으면 그 띠도.
 */
export default VesselCompare;
const Vd2Vessel = styled.div`
  display: flex;
  flex-direction: column;
  min-height: 0;
  height: 100%;

  & .vd2-body {
    display: block;
  }
`;
const VesselActions = styled.div`
  & .bp6-button {
    margin-left: auto;
    height: 34px;
    font-size: calc(12.5px * var(--fs));
  }
  & {
    margin-left: auto;
    display: flex;
    gap: 6px;
  }
  & .bp6-button {
    margin-left: 0;
  }
`;
const VesselTable = styled.table`
  width: 100%;
  border-collapse: collapse;
  table-layout: fixed;
  border: 1px solid var(--line-2);

  & thead th {
    position: sticky;
    top: -16px;
    z-index: 1;
    height: 44px;
    padding: 0 14px;
    background: var(--bg-3);
    border-bottom: 1px solid var(--line-2);
    font-size: calc(14.5px * var(--fs));
    font-weight: 700;
    color: var(--fg);
    text-align: left;
    overflow: hidden;
    text-overflow: ellipsis;
    white-space: nowrap;
  }
  & thead th + th {
    border-left: 1px solid var(--line-2);
  }
  & tbody tr:not(.vc2-group) th {
    height: 40px;
    padding: 0 14px;
    border-bottom: 1px solid var(--line);
    font-size: calc(13.5px * var(--fs));
    text-align: left;
  }
  & tbody tr:not(.vc2-group) td {
    height: 40px;
    padding: 0 14px;
    border-bottom: 1px solid var(--line);
    font-size: calc(13.5px * var(--fs));
    text-align: left;
  }
  & tbody tr:not(.vc2-group) th {
    color: var(--fg-2);
    font-weight: 500;
    background: var(--bg-3);
    border-right: 1px solid var(--line);
    white-space: nowrap;
  }
  & tbody td + td {
    border-left: 1px solid var(--line);
  }
  & tbody td {
    color: var(--fg-2);
    font-variant-numeric: tabular-nums;
  }
  & tr.diff td {
    color: var(--fg);
    font-weight: 700;
  }
`;
const VesselK = styled.col`
  width: 22%;
`;
const VesselGroup = styled.tr`
  & th {
    height: 34px;
    padding: 0 14px;
    background: var(--bg-1);
    border-top: 1px solid var(--line-2);
    border-bottom: 1px solid var(--line);
    color: var(--fg);
    font-size: calc(13px * var(--fs));
    font-weight: 700;
    text-align: left;
  }
  & th .bp6-icon {
    margin-left: 6px;
    color: var(--fg-3);
    vertical-align: -1px;
  }
`;
