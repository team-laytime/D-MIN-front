import VtUndo from "./primitives/VtUndo.jsx";
import BtNone from "./primitives/BtNone.jsx";
import Vd2Grid from "./primitives/Vd2Grid.jsx";
import Vd2Head from "./primitives/Vd2Head.jsx";
import Vd2 from "./primitives/Vd2.jsx";
import VtSide from "./primitives/VtSide.jsx";
import PinU from "./primitives/PinU.jsx";
import VtName from "./primitives/VtName.jsx";
import PlanSrOnly from "./primitives/PlanSrOnly.jsx";
import VtScroll from "./primitives/VtScroll.jsx";
import VtList from "./primitives/VtList.jsx";
import styled from "@emotion/styled";
import { shiftGroup, SHIFT_LABEL, BLOCK_KINDS } from "../../utils/scenDiff.js";
import NumField from "./NumField.jsx";
import { Button, Icon } from "@blueprintjs/core";
import DateTimeField from "./DateTimeField.jsx";
function BerthTabView({
  addBlock,
  b,
  blocksOf,
  editBlock,
  label,
  mine,
  piers,
  removeBlock,
  setBlockTime,
  setOpenId,
  shift
}) {
  return <VtBt className={"vt bt"}>
      <VtList className={"vt-list"}>
        <VtScroll className={"vt-scroll"}>
          <VtTableBtTable className={"vt-table bt-table"}>
            <PlanSrOnly className={"plan-sr-only"}>선석과 사용 불가 구간</PlanSrOnly>
            <colgroup><col /><BtCSt className={"bt-c-st"} /><BtCSh className={"bt-c-sh"} /><BtCSh className={"bt-c-sh"} /></colgroup>
            <thead><tr><th>선석</th><th>사용 불가</th><th className={"r"} title="앞 선박 이안 뒤 다음 접안까지">Switching</th><th className={"r"} title="ETA 뒤 접안까지">Direction</th></tr></thead>
            {piers.map(g => <tbody key={g.pier}>
                <BtPier className={"bt-pier"}><th colSpan={4}>{g.name}</th></BtPier>
                {g.list.map(x => {
              const bl = blocksOf(x.id);
              return <tr key={x.id} className={x.id === b.id ? 'open' : ''} onClick={() => setOpenId(x.id)}>
                      <VtName className={"vt-name"}>{label(x)}</VtName>
                      <BtSt className={`bt-st ${bl.length ? 'on' : ''}`}>{bl.length ? `${bl.length}건` : '없음'}</BtSt>
                      {[0, 1].map(k => {
                  const gp = shiftGroup(x.id),
                    v = shift.of(gp)[k];
                  return <BtSh key={k} className={`r bt-sh ${v !== shift.def[gp]?.[k] ? 'changed' : ''}`} onClick={e => e.stopPropagation()} title={`${SHIFT_LABEL[gp] ?? gp} 공통 · 기본값 ${shift.def[gp]?.[k]}h 미만 불가`}>
                            <NumField value={v} label={`${label(x)} ${k ? 'Direction' : 'Switching'} (${SHIFT_LABEL[gp] ?? gp} 공통)`} onCommit={nv => shift.set(gp, k, nv)} />
                            <PinU className={"pin-u"}>h</PinU>
                          </BtSh>;
                })}
                    </tr>;
            })}
              </tbody>)}
          </VtTableBtTable>
        </VtScroll>
      </VtList>

      <VtSide className={"vt-side"}>
        <Vd2 className={"vd2"}>
          <Vd2Head className={"vd2-head"}><h3>{label(b)}</h3></Vd2Head>
          <Vd2BodyBtBody className={"vd2-body bt-body"}>
            <Vd2Grid className={"vd2-grid"}>
              <caption>제원</caption>
              <tbody>
                <tr><th>최대 DWT</th><td>{b.maxDwt != null ? `${b.maxDwt.toLocaleString()} t` : '-'}</td></tr>
                <tr><th>최대 흘수</th><td>{b.maxDraft != null ? `${b.maxDraft} m` : '-'}</td></tr>
                <tr><th>LOA</th><td>{b.minLoa != null ? `${b.minLoa} ~ ` : ''}{b.maxLoa != null ? `${b.maxLoa} m` : '-'}</td></tr>
                <tr><th>크기</th><td>{b.size ?? '-'}</td></tr>
              </tbody>
            </Vd2Grid>
            <BtProd className={"bt-prod"}>
              <BtCap className={"bt-cap"}>취급 제품 <span>{b.products.length}</span></BtCap>
              <ul>{b.products.map(p => <li key={p}>{p}</li>)}</ul>
            </BtProd>

            <BtBlocks className={"bt-blocks"}>
              <BtCap className={"bt-cap"}>
                사용 불가 구간
                <BtAdd className={"bt-add"} icon="add" onClick={() => addBlock(b.id)}>구간 추가</BtAdd>
              </BtCap>
              {mine.length === 0 ? <BtNone className={"bt-none"}>등록된 구간 없음</BtNone> : <BtBlockTable className={"bt-block-table"}>
                    <thead><tr><th>시작</th><th>종료</th><th>종류</th><th>대상</th><th /></tr></thead>
                    <tbody>
                      {mine.map(({
                  x,
                  i
                }) => <tr key={x.id ?? x.incId ?? i} className={x.incId ? 'inc' : ''}>
                          <td><DateTimeField value={x.start} label={`사용 불가 ${i + 1}번 시작`} onChange={t => setBlockTime(i, 'start', t)} /></td>
                          <td><DateTimeField value={x.end} bad={!(x.end > x.start)} label={`사용 불가 ${i + 1}번 종료`} onChange={t => setBlockTime(i, 'end', t)} /></td>
                          <td>
                            <BtSelect className={"bt-select"} value={x.kind} aria-label={`사용 불가 ${i + 1}번 종류`} onChange={e => editBlock(i, y => {
                      y.kind = e.target.value;
                    })}>
                              {Object.entries(BLOCK_KINDS).map(([k, l]) => <option key={k} value={k}>{l}</option>)}
                            </BtSelect>
                          </td>
                          <td>
                            <BtSelect className={"bt-select"} value={x.berths ? 'ONE' : 'ALL'} aria-label={`사용 불가 ${i + 1}번 대상`} onChange={e => editBlock(i, y => {
                      y.berths = e.target.value === 'ALL' ? null : [b.id];
                    })}>
                              <option value="ONE">{x.berths && x.berths.length > 1 ? `${x.berths.length}개 선석` : '이 선석'}</option>
                              <option value="ALL">전 부두</option>
                            </BtSelect>
                          </td>
                          <td className={"r"}><VtUndo type="button" className={"vt-undo"} aria-label={`사용 불가 ${i + 1}번 지우기`} title="지우기" onClick={() => removeBlock(i)}><Icon icon="trash" size={14} /></VtUndo></td>
                        </tr>)}
                    </tbody>
                  </BtBlockTable>}
            </BtBlocks>
          </Vd2BodyBtBody>
        </Vd2>
      </VtSide>
    </VtBt>;
}
export default BerthTabView;
const VtBt = styled.div`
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
  & {
    grid-template-columns: minmax(360px, 0.7fr) minmax(0, 1.3fr);
  }
`;
const VtTableBtTable = styled.table`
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
  & td {
    height: 44px;
  }
  & .bt-c-st {
    width: 76px;
  }
  & thead th {
    white-space: nowrap;
  }
  & thead th.r {
    padding: 0 8px;
    text-align: right;
  }
`;
const BtCSt = styled.col`
  width: 76px;
`;
const BtCSh = styled.col`
  width: 88px;
`;
const BtPier = styled.tr`
  & th {
    height: 34px;
    padding: 0 12px;
    background: var(--bg-1);
    border-bottom: 1px solid var(--line);
    color: var(--fg-2);
    font-size: calc(12.5px * var(--fs));
    font-weight: 700;
    text-align: left;
    position: static;
  }
`;
const BtSt = styled.td`
  color: var(--fg-3);
  font-size: calc(13px * var(--fs));

  &.on {
    color: var(--amber);
    font-weight: 700;
  }
`;
const BtSh = styled.td`
  color: var(--fg-2);
  white-space: nowrap;

  &:where(&) {
    padding: 0 8px;
  }
  & .pin-in {
    width: 50px;
    height: 28px;
    padding: 0 6px;
    font-size: calc(13px * var(--fs));
  }
  & .pin-u {
    margin-left: 3px;
    color: var(--fg-3);
  }
  &.changed .pin-in {
    border-color: var(--accent);
    color: var(--accent);
    font-weight: 700;
  }
`;
const Vd2BodyBtBody = styled.div`
  flex: 1;
  min-height: 0;
  overflow: auto;
  padding: 16px 18px 20px;
  display: grid;
  grid-template-columns: repeat(2, minmax(0, 1fr));
  gap: 18px 20px;
  align-content: start;

  @container (max-width: 860px) {
    & {
      grid-template-columns: 1fr;
    }
  }
  & {
    grid-template-columns: minmax(0, 1fr) minmax(0, 1fr);
  }
`;
const BtProd = styled.div`
  & ul {
    margin: 0;
    padding: 0;
    list-style: none;
    display: flex;
    flex-wrap: wrap;
    gap: 6px;
  }
  & li {
    padding: 5px 10px;
    border: 1px solid var(--line-2);
    border-radius: 3px;
    font-size: calc(13px * var(--fs));
    color: var(--fg);
  }
`;
const BtCap = styled.div`
  display: flex;
  align-items: center;
  gap: 8px;
  min-height: 30px;
  padding-bottom: 7px;
  font-size: calc(13.5px * var(--fs));
  font-weight: 700;
  color: var(--fg);

  & > span {
    color: var(--fg-3);
    font-weight: 500;
  }
`;
const BtBlocks = styled.div`
  grid-column: 1 / -1;
`;
const BtAdd = styled(Button)`
  &.bp6-button {
    margin-left: auto;
    height: 32px;
    font-size: calc(12.5px * var(--fs));
    font-weight: 600;
  }
`;
const BtBlockTable = styled.table`
  width: 100%;
  border-collapse: collapse;
  border: 1px solid var(--line-2);

  & th {
    height: 36px;
    padding: 0 10px;
    background: var(--bg-3);
    border-bottom: 1px solid var(--line-2);
    color: var(--fg-2);
    font-size: calc(12.5px * var(--fs));
    font-weight: 600;
    text-align: left;
  }
  & td {
    height: 50px;
    padding: 0 10px;
    border-bottom: 1px solid var(--line);
  }
  & tr:last-child td {
    border-bottom: 0;
  }
  & tr.inc td {
    background: var(--amber-wash);
  }
  & .vt-eta-input {
    width: 100%;
  }
`;
const BtSelect = styled.select`
  height: 34px;
  padding: 0 8px;
  border: 1px solid var(--line-2);
  border-radius: 3px;
  background: var(--input-bg);
  color: var(--fg);
  font: calc(13.5px * var(--fs)) var(--sans);

  &:focus {
    outline: none;
    border-color: var(--accent);
  }
`;
