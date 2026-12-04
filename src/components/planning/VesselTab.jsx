import { useState, useMemo } from "react";
import { toMin, fmt, toInput } from "../../utils/time.js";
import { InputGroup, Button, Icon } from "@blueprintjs/core";
import DateTimeField from "./DateTimeField.jsx";
import VesselCompare from "./VesselCompare.jsx";
import VesselDetail from "./VesselDetail.jsx";
import { withStyles, useCssClassNames } from "../../styles/StyleScope.jsx";
import styles from "./planning.module.css";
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
  const cx = useCssClassNames([styles]);
  const [openId, setOpenId] = useState(null);
  const [picked, setPicked] = useState([]); // 비교할 배 (최대 2척)
  const [comparing, setComparing] = useState(false);
  const byId = useMemo(() => Object.fromEntries(scen.vessels.map(v => [v.id, v])), [scen.vessels]);
  const open = byId[openId] ?? vessels[0] ?? null;
  const pair = picked.map(id => byId[id]).filter(Boolean);
  const showCompare = comparing && pair.length === 2;
  const etaOf = v => toMin(rawOf(v)?.eta);
  const togglePick = id => setPicked(p => p.includes(id) ? p.filter(x => x !== id) : [...p, id].slice(-2));
  return <div className={cx("vt")}>
      <section className={cx("vt-list")}>
        <div className={cx("vt-bar")}>
          <InputGroup leftIcon="search" placeholder="선박명 또는 화물" value={query} onChange={e => setQuery(e.target.value)} className={cx("vt-search")} aria-label="선박 거르기" />
          <Button className={cx("vt-cmp-btn")} intent={pair.length === 2 ? 'primary' : 'none'} icon="comparison" disabled={pair.length !== 2} onClick={() => setComparing(true)}>비교하기{picked.length ? ` ${picked.length}/2` : ''}</Button>
        </div>
        <div className={cx("vt-scroll")}>
          <table className={cx("vt-table")}>
            <caption className={cx("plan-sr-only")}>선박과 고칠 수 있는 ETA</caption>
            <colgroup><col className={cx("vt-c-pick")} /><col /><col className={cx("vt-c-eta")} /></colgroup>
            <thead>
              <tr>
                <th aria-label="비교 선택" />
                <th>선박</th>
                <th><button type="button" className={cx("pi-sort")} onClick={() => setEtaDesc(x => !x)} aria-label="ETA 순서 바꾸기">ETA <Icon icon={etaDesc ? 'caret-up' : 'caret-down'} size={12} /></button></th>
              </tr>
            </thead>
            <tbody>
              {vessels.map(v => {
              const fixed = scen.fixes.find(f => f.vid === v.id);
              const changed = v.eta != null && etaOf(v) != null && v.eta !== etaOf(v);
              const isOpen = !showCompare && open?.id === v.id;
              const isPicked = picked.includes(v.id);
              return <tr key={v.id} className={cx(`${isOpen ? 'open' : ''} ${isPicked ? 'picked' : ''}`)} onClick={() => {
                setOpenId(v.id);
                setComparing(false);
              }}>
                    <td className={cx("vt-pick")} onClick={e => e.stopPropagation()}>
                      <input type="checkbox" checked={isPicked} onChange={() => togglePick(v.id)} aria-label={`${v.name} 비교에 넣기`} />
                    </td>
                    <td className={cx("vt-name")}>
                      <span>{v.name}</span>
                      {fixed && <em className={cx("vt-tag")} title={`${berthById[fixed.bid]?.label ?? fixed.bid} ${fmt(fixed.etb)} 고정`}>고정</em>}
                    </td>
                    <td className={cx(`vt-eta ${changed ? 'changed' : ''}`)} onClick={e => e.stopPropagation()}>
                      <DateTimeField value={v.eta} bad={v.eta == null} label={`${v.name} ETA`} onChange={t => setEta(v.id, t)} />
                      {changed && <button type="button" className={cx("vt-undo")} title={`원래 ETA ${fmt(etaOf(v))}로`} aria-label="원래 ETA로" onClick={() => setEta(v.id, toInput(etaOf(v)))}><Icon icon="undo" size={13} /></button>}
                    </td>
                  </tr>;
            })}
              {!vessels.length && <tr><td colSpan={3} className={cx("vt-empty")}>「{query}」에 맞는 선박이 없습니다.</td></tr>}
            </tbody>
          </table>
        </div>
      </section>

      <section className={cx("vt-side")}>
        {showCompare ? <VesselCompare pair={pair} rawOf={rawOf} etaOf={etaOf} onClose={() => setComparing(false)} onClear={() => {
        setPicked([]);
        setComparing(false);
      }} /> : open && <VesselDetail v={open} rawOf={rawOf} etaOf={etaOf} picked={picked.includes(open.id)} onPick={() => togglePick(open.id)} />}
      </section>
    </div>;
}

/** 상세와 비교가 같은 칸을 쓴다. 묶음(제원, 화물, 입항, 계약 조건)마다 [이름, 값, 덧말] */
export default withStyles(VesselTab, [styles]);
