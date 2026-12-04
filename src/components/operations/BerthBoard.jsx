import ownedStyles from "./operations.module.css";
import { useTheme } from "../../stores/theme.js";
import { activePlan } from "../../stores/workspace.js";
import { useMemo } from "react";
import { tanker } from "../../utils/views/BerthBoard.js";
import { fmt, fmtFull } from "../../utils/time.js";
import { useCssClassNames, withStyles } from "../../styles/StyleScope.jsx";
function BerthBoard({
  plan: planProp,
  scen,
  t,
  onOpen,
  selected,
  onSelect,
  pier
}) {
  const cx = useCssClassNames([ownedStyles]);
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
  if (!plan) return <p className={cx("small muted")}>확정된 접안 계획이 없습니다.</p>;
  return <div className={cx("home-berth-board")} style={{
    gridTemplateColumns: `62px repeat(${columns.length}, minmax(0, 1fr))`
  }}>
      <div className={cx("home-berth-labels")} aria-hidden="true">
        <div>선석</div><div>선박명</div><div>입항일시</div><div>접안일시</div><div>이안예정</div><div>화물</div><div>다음 접안</div>
      </div>
      {columns.map(column => <div key={column.berth.id} className={cx(`home-berth-column ${column.show ? 'click' : ''} ${selected === column.berth.id ? 'sel' : ''}`)} role={column.show ? 'button' : undefined} tabIndex={column.show ? 0 : undefined} aria-label={`${column.berth.name} ${column.vessel?.name ?? '배정 없음'}${column.show ? ' 선박 카드' : ''}`} onClick={() => {
      onSelect?.(column.berth.id);
      if (column.show) onOpen?.(column.show.vid);
    }} onKeyDown={event => {
      if (column.show && (event.key === 'Enter' || event.key === ' ')) {
        event.preventDefault();
        onOpen?.(column.show.vid);
      }
    }}>
        <div className={cx("home-berth-heading")}><strong title={column.berth.name}>{column.berth.code}</strong><span className={cx(`home-berth-progress ${column.status}`)} title={column.current ? '작업 진행률' : undefined}>{column.progress !== null ? <span className={cx("num")}>{column.progress}%</span> : column.show ? '예정' : '-'}</span></div>
        <div className={cx("home-berth-ship")}><span className={cx("home-berth-picture")} dangerouslySetInnerHTML={{
          __html: column.picture
        }} /><span className={cx("home-berth-identity")}><strong title={column.vessel?.name}>{column.vessel?.name ?? '-'}</strong><small className={cx(column.current ? 'mono' : '')} title={column.code}>{column.code}</small></span></div>
        <div className={cx("num")} aria-label="입항일시" title={column.vessel?.eta != null ? fmtFull(column.vessel.eta) : undefined}>{column.vessel?.eta != null ? fmt(column.vessel.eta) : '-'}</div>
        <div className={cx(`num ${!column.current && column.show ? 'c-blue' : ''}`)} aria-label="접안일시" title={column.show ? fmtFull(column.show.etb) : undefined}>{column.show ? fmt(column.show.etb) : '-'}</div>
        <div className={cx("num")} aria-label="이안예정" title={column.show ? fmtFull(column.show.etu) : undefined}>{column.show ? fmt(column.show.etu) : '-'}</div>
        <div className={cx("home-berth-cargo")} aria-label="화물">{column.vessel ? <>{column.vessel.product ?? '-'}<span className={cx("num")}>{column.vessel.ton != null ? `${column.vessel.ton.toLocaleString()}t` : ''}</span></> : '-'}</div>
        <div className={cx("home-berth-next")} aria-label="다음 접안" title={column.next ? `${column.next.at} ${column.next.name}` : undefined}>{column.next ? <><span className={cx("num")}>{column.next.at}</span> {column.next.name}</> : '-'}</div>
      </div>)}
    </div>;
}
export default withStyles(BerthBoard, [ownedStyles]);
