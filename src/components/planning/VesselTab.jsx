import VtUndo from "./primitives/VtUndo.jsx";
import VtSide from "./primitives/VtSide.jsx";
import VtName from "./primitives/VtName.jsx";
import PlanSrOnly from "./primitives/PlanSrOnly.jsx";
import VtScroll from "./primitives/VtScroll.jsx";
import VtList from "./primitives/VtList.jsx";
import styled from "@emotion/styled";
import { useState, useMemo } from "react";
import { toMin, fmt, toInput } from "../../utils/time.js";
import { InputGroup, Button, Icon } from "@blueprintjs/core";
import DateTimeField from "./DateTimeField.jsx";
import VesselCompare from "./VesselCompare.jsx";
import VesselDetail from "./VesselDetail.jsx";
/** 선박 탭: 왼쪽 목록(선박, ETA) + 오른쪽 상세 또는 두 척 비교 */
function VesselTab({
  scen,
  vessels,
  query,
  setQuery,
  etaDesc,
  setEtaDesc,
  setEta,
  rawOf,
  berthById
}) {
  const [openId, setOpenId] = useState(null);
  const [picked, setPicked] = useState([]); // 비교할 배 (최대 2척)
  const [comparing, setComparing] = useState(false);
  const byId = useMemo(() => Object.fromEntries(scen.vessels.map(v => [v.id, v])), [scen.vessels]);
  const open = byId[openId] ?? vessels[0] ?? null;
  const pair = picked.map(id => byId[id]).filter(Boolean);
  const showCompare = comparing && pair.length === 2;
  const etaOf = v => toMin(rawOf(v)?.eta);
  const togglePick = id => setPicked(p => p.includes(id) ? p.filter(x => x !== id) : [...p, id].slice(-2));
  return <Vt className={"vt"}>
      <VtList className={"vt-list"}>
        <VtBar className={"vt-bar"}>
          <VtSearch leftIcon="search" placeholder="선박명 또는 화물" value={query} onChange={e => setQuery(e.target.value)} className={"vt-search"} aria-label="선박 거르기" />
          <VtComparisonBtn className={"vt-cmp-btn"} intent={pair.length === 2 ? 'primary' : 'none'} icon="comparison" disabled={pair.length !== 2} onClick={() => setComparing(true)}>비교하기{picked.length ? ` ${picked.length}/2` : ''}</VtComparisonBtn>
        </VtBar>
        <VtScroll className={"vt-scroll"}>
          <VtTable className={"vt-table"}>
            <PlanSrOnly className={"plan-sr-only"}>선박과 고칠 수 있는 ETA</PlanSrOnly>
            <colgroup><VtCPick className={"vt-c-pick"} /><col /><VtCEta className={"vt-c-eta"} /></colgroup>
            <thead>
              <tr>
                <th aria-label="비교 선택" />
                <th>선박</th>
                <th><PiSort type="button" className={"pi-sort"} onClick={() => setEtaDesc(x => !x)} aria-label="ETA 순서 바꾸기">ETA <Icon icon={etaDesc ? 'caret-up' : 'caret-down'} size={12} /></PiSort></th>
              </tr>
            </thead>
            <tbody>
              {vessels.map(v => {
              const fixed = scen.fixes.find(f => f.vid === v.id);
              const changed = v.eta != null && etaOf(v) != null && v.eta !== etaOf(v);
              const isOpen = !showCompare && open?.id === v.id;
              const isPicked = picked.includes(v.id);
              return <tr key={v.id} className={`${isOpen ? 'open' : ''} ${isPicked ? 'picked' : ''}`} onClick={() => {
                setOpenId(v.id);
                setComparing(false);
              }}>
                    <VtPick className={"vt-pick"} onClick={e => e.stopPropagation()}>
                      <input type="checkbox" checked={isPicked} onChange={() => togglePick(v.id)} aria-label={`${v.name} 비교에 넣기`} />
                    </VtPick>
                    <VtName className={"vt-name"}>
                      <span>{v.name}</span>
                      {fixed && <VtTag className={"vt-tag"} title={`${berthById[fixed.bid]?.label ?? fixed.bid} ${fmt(fixed.etb)} 고정`}>고정</VtTag>}
                    </VtName>
                    <VtEta className={`vt-eta ${changed ? 'changed' : ''}`} onClick={e => e.stopPropagation()}>
                      <DateTimeField value={v.eta} bad={v.eta == null} label={`${v.name} ETA`} onChange={t => setEta(v.id, t)} />
                      {changed && <VtUndo type="button" className={"vt-undo"} title={`원래 ETA ${fmt(etaOf(v))}로`} aria-label="원래 ETA로" onClick={() => setEta(v.id, toInput(etaOf(v)))}><Icon icon="undo" size={13} /></VtUndo>}
                    </VtEta>
                  </tr>;
            })}
              {!vessels.length && <tr><VtEmpty colSpan={3} className={"vt-empty"}>「{query}」에 맞는 선박이 없습니다.</VtEmpty></tr>}
            </tbody>
          </VtTable>
        </VtScroll>
      </VtList>

      <VtSide className={"vt-side"}>
        {showCompare ? <VesselCompare pair={pair} rawOf={rawOf} etaOf={etaOf} onClose={() => setComparing(false)} onClear={() => {
        setPicked([]);
        setComparing(false);
      }} /> : open && <VesselDetail v={open} rawOf={rawOf} etaOf={etaOf} picked={picked.includes(open.id)} onPick={() => togglePick(open.id)} />}
      </VtSide>
    </Vt>;
}

/** 상세와 비교가 같은 칸을 쓴다. 묶음(제원, 화물, 입항, 계약 조건)마다 [이름, 값, 덧말] */
export default VesselTab;
const Vt = styled.div`
  container-type: inline-size;
  display: grid;
  grid-template-columns: minmax(380px, 0.95fr) minmax(0, 1.05fr);
  gap: 0;
  height: calc(100vh - 215px);
  min-height: 420px;
  border: 1px solid var(--line-2);
  background: var(--bg-2);

  @media (max-width: 1100px) {
    & {
      grid-template-columns: 1fr;
      height: auto;
    }
  }
`;
const VtBar = styled.div`
  display: flex;
  align-items: center;
  gap: 8px;
  padding: 10px 12px;
  border-bottom: 1px solid var(--line-2);
`;
const VtSearch = styled(InputGroup)`
  flex: 1;
  min-width: 0;

  & .bp6-input {
    height: 36px;
    font-size: calc(13.5px * var(--fs));
  }
  & .bp6-icon {
    margin: 11px 10px !important;
  }
`;
const VtComparisonBtn = styled(Button)`
  &.bp6-button {
    height: 36px;
    padding: 0 14px;
    font-size: calc(13px * var(--fs));
    font-weight: 600;
    white-space: nowrap;
  }
`;
const VtTable = styled.table`
  width: 100%;
  border-collapse: collapse;
  table-layout: fixed;

  & th {
    position: sticky;
    top: 0;
    z-index: 1;
    height: 38px;
    padding: 0 12px;
    background: var(--bg-3);
    border-bottom: 1px solid var(--line-2);
    color: var(--fg-2);
    font-size: calc(12.5px * var(--fs));
    font-weight: 600;
    text-align: left;
  }
  & td {
    height: 50px;
    padding: 0 12px;
    border-bottom: 1px solid var(--line);
    font-size: calc(14px * var(--fs));
    color: var(--fg);
  }
  & tbody tr {
    cursor: pointer;
  }
  & tbody tr:hover td {
    background: var(--bg-3);
  }
  & tbody tr.open td {
    background: var(--accent-wash);
  }
  & tbody tr.picked .vt-pick {
    background: var(--accent-wash);
  }
`;
const VtCPick = styled.col`
  width: 44px;
`;
const VtCEta = styled.col`
  width: 46%;
`;
const PiSort = styled.button`
  display: inline-flex;
  align-items: center;
  gap: 3px;
  border: 0;
  padding: 0;
  background: none;
  color: inherit;
  font: inherit;
  cursor: pointer;
`;
const VtPick = styled.td`
  text-align: center;
  padding: 0 !important;

  & input {
    width: 17px;
    height: 17px;
    accent-color: var(--accent);
    cursor: pointer;
    vertical-align: middle;
  }
`;
const VtTag = styled.em`
  margin-left: 8px;
  padding: 1px 6px;
  border: 1px solid var(--accent);
  border-radius: 3px;
  color: var(--accent);
  font-size: calc(11px * var(--fs));
  font-style: normal;
  font-weight: 600;
  vertical-align: 1px;
`;
const VtEta = styled.td`
  white-space: nowrap;

  &.changed .vt-eta-input {
    border-color: var(--amber);
    color: var(--amber);
    font-weight: 600;
  }
`;
const VtEmpty = styled.td`
  color: var(--fg-2);
  cursor: default;
`;
