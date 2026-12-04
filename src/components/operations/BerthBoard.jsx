import styled from "@emotion/styled";
import { useTheme } from "../../stores/theme.js";
import { activePlan } from "../../stores/workspace.js";
import { useMemo } from "react";
import { tanker } from "../../utils/views/BerthBoard.js";
import { fmt, fmtFull } from "../../utils/time.js";
function BerthBoard({
  plan: planProp,
  scen,
  t,
  onOpen,
  selected,
  onSelect,
  pier
}) {
  const dark = useTheme() === 'dark';
  const plan = planProp ?? activePlan();
  const columns = useMemo(() => {
    if (!plan) return [];
    const byId = Object.fromEntries(scen.vessels.map(v => [v.id, v]));
    // 확정 스냅숏에는 선박 이름, 화물, 톤, ETA가 같이 있어 데이터셋에 없더라도 보인다.
    const vesselOf = p => byId[p.vid] ?? {
      id: p.vid,
      name: p.name ?? p.vid,
      product: p.product,
      ton: p.ton,
      eta: p.eta
    };
    return scen.berths.filter(b => !pier || b.pier === pier).map(berth => {
      const queue = plan.placements.filter(p => p.bid === berth.id).sort((a, b) => a.etb - b.etb);
      const current = queue.find(p => p.etb <= t && t < p.etu);
      const upcoming = queue.filter(p => p.etb > t);
      const show = current ?? upcoming[0];
      const vessel = show ? vesselOf(show) : null;
      const next = current ? upcoming[0] : upcoming[1];
      return {
        berth,
        current,
        show,
        vessel,
        progress: current ? Math.round(Math.max(0, Math.min(1, (t - current.etb) / (current.etu - current.etb))) * 100) : null,
        status: current ? 'ok' : 'idle',
        picture: tanker(dark, !current, current ? 'on' : 'idle'),
        code: current ? vessel.callSign ? `${vessel.callSign}-${vessel.voyage}` : vessel.id : show ? `다음 ${fmt(show.etb)}` : '배정 없음',
        next: next ? {
          at: fmt(next.etb),
          name: vesselOf(next).name
        } : null
      };
    });
  }, [plan, scen, t, dark, pier]);
  if (!plan) return <p className={"small muted"}>확정된 접안 계획이 없습니다.</p>;
  return <HomeBerthBoard className={"home-berth-board"} style={{
    gridTemplateColumns: `62px repeat(${columns.length}, minmax(0, 1fr))`
  }}>
      <HomeBerthLabels className={"home-berth-labels"} aria-hidden="true">
        <div>선석</div><div>선박명</div><div>입항일시</div><div>접안일시</div><div>이안예정</div><div>화물</div><div>다음 접안</div>
      </HomeBerthLabels>
      {columns.map(column => <HomeBerthColumn key={column.berth.id} className={`home-berth-column ${column.show ? 'click' : ''} ${selected === column.berth.id ? 'sel' : ''}`} role={column.show ? 'button' : undefined} tabIndex={column.show ? 0 : undefined} aria-label={`${column.berth.name} ${column.vessel?.name ?? '배정 없음'}${column.show ? ' 선박 카드' : ''}`} onClick={() => {
      onSelect?.(column.berth.id);
      if (column.show) onOpen?.(column.show.vid);
    }} onKeyDown={event => {
      if (column.show && (event.key === 'Enter' || event.key === ' ')) {
        event.preventDefault();
        onOpen?.(column.show.vid);
      }
    }}>
        <HomeBerthHeading className={"home-berth-heading"}><strong title={column.berth.name}>{column.berth.code}</strong><HomeBerthProgress className={`home-berth-progress ${column.status}`} title={column.current ? '작업 진행률' : undefined}>{column.progress !== null ? <span className={"num"}>{column.progress}%</span> : column.show ? '예정' : '-'}</HomeBerthProgress></HomeBerthHeading>
        <HomeBerthShip className={"home-berth-ship"}><HomeBerthPicture className={"home-berth-picture"} dangerouslySetInnerHTML={{
          __html: column.picture
        }} /><HomeBerthIdentity className={"home-berth-identity"}><strong title={column.vessel?.name}>{column.vessel?.name ?? '-'}</strong><small className={column.current ? 'mono' : ''} title={column.code}>{column.code}</small></HomeBerthIdentity></HomeBerthShip>
        <div className={"num"} aria-label="입항일시" title={column.vessel?.eta != null ? fmtFull(column.vessel.eta) : undefined}>{column.vessel?.eta != null ? fmt(column.vessel.eta) : '-'}</div>
        <div className={`num ${!column.current && column.show ? 'c-blue' : ''}`} aria-label="접안일시" title={column.show ? fmtFull(column.show.etb) : undefined}>{column.show ? fmt(column.show.etb) : '-'}</div>
        <div className={"num"} aria-label="이안예정" title={column.show ? fmtFull(column.show.etu) : undefined}>{column.show ? fmt(column.show.etu) : '-'}</div>
        <HomeBerthCargo className={"home-berth-cargo"} aria-label="화물">{column.vessel ? <>{column.vessel.product ?? '-'}<span className={"num"}>{column.vessel.ton != null ? `${column.vessel.ton.toLocaleString()}t` : ''}</span></> : '-'}</HomeBerthCargo>
        <HomeBerthNext className={"home-berth-next"} aria-label="다음 접안" title={column.next ? `${column.next.at} ${column.next.name}` : undefined}>{column.next ? <><span className={"num"}>{column.next.at}</span> {column.next.name}</> : '-'}</HomeBerthNext>
      </HomeBerthColumn>)}
    </HomeBerthBoard>;
}
export default BerthBoard;
const HomeBerthBoard = styled.div`
  display: grid;
  min-width: 380px;
  font-size: calc(10px * var(--fs));
`;
const HomeBerthLabels = styled.div`
  display: grid;
  grid-template-rows: 25px 34px repeat(5, 20px);
  min-width: 0;

  & {
    background: var(--bg-3);
    color: var(--fg-2);
  }
  & > div {
    display: flex;
    align-items: center;
    padding-left: 5px;
    border-bottom: 1px solid var(--line);
    white-space: nowrap;
    font-size: calc(9px * var(--fs));
  }
`;
const HomeBerthColumn = styled.div`
  display: grid;
  grid-template-rows: 25px 34px repeat(5, 20px);
  min-width: 0;

  & {
    border-left: 1px solid var(--line);
  }
  &.click {
    cursor: pointer;
  }
  &.click:hover {
    background: var(--bg-4);
  }
  & > div {
    display: flex;
    align-items: center;
    justify-content: center;
    gap: 4px;
    padding: 0 4px;
    border-bottom: 1px solid var(--line);
    min-width: 0;
    overflow: hidden;
    white-space: nowrap;
  }
  & .num {
    font-size: calc(9px * var(--fs));
  }
  & .home-berth-heading {
    justify-content: space-between;
    background: var(--bg-3);
  }
  & .home-berth-next {
    display: block;
    text-align: center;
    line-height: 20px;
    text-overflow: ellipsis;
    font-size: calc(8px * var(--fs));
  }
  &.sel {
    box-shadow: inset 0 2px 0 var(--accent);
  }
`;
const HomeBerthHeading = styled.div`
  & strong {
    font-size: calc(11px * var(--fs));
  }
`;
const HomeBerthProgress = styled.span`
  font-size: calc(10px * var(--fs));
  color: var(--fg-2);

  &.ok {
    color: var(--green);
  }
  &.bad {
    color: var(--red);
  }
  &.busy {
    color: var(--accent);
  }
`;
const HomeBerthShip = styled.div`
  justify-content: flex-start !important;
  padding-left: 0 !important;
`;
const HomeBerthPicture = styled.span`
  flex: none;
  display: block;
  width: 37px;
  height: 28px;
  overflow: hidden;

  & svg {
    height: 28px;
    width: 39px;
    display: block;
  }
`;
const HomeBerthIdentity = styled.span`
  display: flex;
  flex-direction: column;
  min-width: 0;
  text-align: left;
  line-height: 1.25;

  & strong {
    display: block;
    overflow: hidden;
    text-overflow: ellipsis;
    font-size: calc(9px * var(--fs));
  }
  & small {
    display: block;
    overflow: hidden;
    text-overflow: ellipsis;
    font-size: calc(8px * var(--fs));
    color: var(--fg-2);
  }
`;
const HomeBerthCargo = styled.div`
  justify-content: space-between !important;
  font-size: calc(9px * var(--fs));
`;
const HomeBerthNext = styled.div`
  & .num {
    color: var(--fg-2);
    font-size: calc(8px * var(--fs));
  }
`;
