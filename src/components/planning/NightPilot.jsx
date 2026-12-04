import EnvTable from "./primitives/EnvTable.jsx";
import EnvCount from "./primitives/EnvCount.jsx";
import TpHead from "./primitives/TpHead.jsx";
import Tp from "./primitives/Tp.jsx";
import styled from "@emotion/styled";
import { fmt } from "../../utils/time.js";
/** 야간 도선 제한: 규칙(엔진 파라미터)과 이번 계획에서 대상인 배 */
function NightPilot({
  rule,
  vessels
}) {
  if (!rule) return null;
  const hit = v => v.grt != null && (v.grt >= rule.grt_always || v.grt >= rule.grt_min && v.biz === 'IM' && v.draft != null && v.draft >= rule.draft_min);
  const list = vessels.filter(hit);
  const n = x => x.toLocaleString();
  return <Tp className={"tp env-box"}>
      <TpHead className={"tp-head"}><h3>야간 도선 제한</h3><EnvCount className={"env-count"}>대상 {list.length}척</EnvCount></TpHead>
      <NpRule className={"np-rule"}>
        <dt>대상</dt><dd>GRT {n(rule.grt_always)} t 이상, 또는 GRT {n(rule.grt_min)} t 이상이면서 흘수 {rule.draft_min} m 이상인 수입선</dd>
        <dt>접안 불가</dt><dd>{rule.night_start} ~ {rule.release}, 이 사이 접안은 {rule.release}로 미룸</dd>
        <dt>도선 마감</dt><dd>일몰 {rule.pob_before_sunset_small_h}시간 전 (GRT {n(rule.grt_pob_2h)} t 초과는 {rule.pob_before_sunset_large_h}시간 전), 그 뒤 도착하면 다음 날 {rule.release}</dd>
      </NpRule>
      {list.length > 0 && <EnvTable className={"env-table"}>
          <thead><tr><th>선박</th><th className={"r"}>GRT</th><th className={"r"}>흘수</th><th className={"r"}>ETA</th></tr></thead>
          <tbody>
            {list.map(v => <tr key={v.id}><th>{v.name}</th><td className={"r num"}>{n(v.grt)}</td><td className={"r num"}>{v.draft} m</td><td className={"r num"}>{fmt(v.eta)}</td></tr>)}
          </tbody>
        </EnvTable>}
    </Tp>;
}

/** 탭 그림: 선박, 부두(잔교와 계선주), 운영 여건(탱크와 바람). 24 격자 선 그림 */
export default NightPilot;
const NpRule = styled.dl`
  display: grid;
  grid-template-columns: max-content 1fr;
  margin: 0;
  border-bottom: 1px solid var(--line-2);

  & dt {
    margin: 0;
    padding: 10px 16px;
    border-bottom: 1px solid var(--line);
    font-size: calc(13px * var(--fs));
    line-height: 1.5;
  }
  & dd {
    margin: 0;
    padding: 10px 16px;
    border-bottom: 1px solid var(--line);
    font-size: calc(13px * var(--fs));
    line-height: 1.5;
  }
  & dt {
    background: var(--bg-3);
    color: var(--fg-2);
    font-weight: 600;
    border-right: 1px solid var(--line);
  }
  & dd {
    color: var(--fg);
  }
  & dt:nth-last-of-type(1) {
    border-bottom: 0;
  }
  & dd:last-of-type {
    border-bottom: 0;
  }
`;
