import { shiftGroup, SHIFT_LABEL, BLOCK_KINDS } from "../../utils/scenDiff.js";
import NumField from "./NumField.jsx";
import { Button, Icon } from "@blueprintjs/core";
import DateTimeField from "./DateTimeField.jsx";
import { withStyles, useCssClassNames } from "../../styles/StyleScope.jsx";
import styles from "./planning.module.css";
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
  const cx = useCssClassNames([styles]);
  return <div className={cx("vt bt")}>
      <section className={cx("vt-list")}>
        <div className={cx("vt-scroll")}>
          <table className={cx("vt-table bt-table")}>
            <caption className={cx("plan-sr-only")}>선석과 사용 불가 구간</caption>
            <colgroup><col /><col className={cx("bt-c-st")} /><col className={cx("bt-c-sh")} /><col className={cx("bt-c-sh")} /></colgroup>
            <thead><tr><th>선석</th><th>사용 불가</th><th className={cx("r")} title="앞 선박 이안 뒤 다음 접안까지">Switching</th><th className={cx("r")} title="ETA 뒤 접안까지">Direction</th></tr></thead>
            {piers.map(g => <tbody key={g.pier}>
                <tr className={cx("bt-pier")}><th colSpan={4}>{g.name}</th></tr>
                {g.list.map(x => {
              const bl = blocksOf(x.id);
              return <tr key={x.id} className={cx(x.id === b.id ? 'open' : '')} onClick={() => setOpenId(x.id)}>
                      <td className={cx("vt-name")}>{label(x)}</td>
                      <td className={cx(`bt-st ${bl.length ? 'on' : ''}`)}>{bl.length ? `${bl.length}건` : '없음'}</td>
                      {[0, 1].map(k => {
                  const gp = shiftGroup(x.id),
                    v = shift.of(gp)[k];
                  return <td key={k} className={cx(`r bt-sh ${v !== shift.def[gp]?.[k] ? 'changed' : ''}`)} onClick={e => e.stopPropagation()} title={`${SHIFT_LABEL[gp] ?? gp} 공통 · 기본값 ${shift.def[gp]?.[k]}h 미만 불가`}>
                            <NumField value={v} label={`${label(x)} ${k ? 'Direction' : 'Switching'} (${SHIFT_LABEL[gp] ?? gp} 공통)`} onCommit={nv => shift.set(gp, k, nv)} />
                            <span className={cx("pin-u")}>h</span>
                          </td>;
                })}
                    </tr>;
            })}
              </tbody>)}
          </table>
        </div>
      </section>

      <section className={cx("vt-side")}>
        <div className={cx("vd2")}>
          <header className={cx("vd2-head")}><h3>{label(b)}</h3></header>
          <div className={cx("vd2-body bt-body")}>
            <table className={cx("vd2-grid")}>
              <caption>제원</caption>
              <tbody>
                <tr><th>최대 DWT</th><td>{b.maxDwt != null ? `${b.maxDwt.toLocaleString()} t` : '-'}</td></tr>
                <tr><th>최대 흘수</th><td>{b.maxDraft != null ? `${b.maxDraft} m` : '-'}</td></tr>
                <tr><th>LOA</th><td>{b.minLoa != null ? `${b.minLoa} ~ ` : ''}{b.maxLoa != null ? `${b.maxLoa} m` : '-'}</td></tr>
                <tr><th>크기</th><td>{b.size ?? '-'}</td></tr>
              </tbody>
            </table>
            <div className={cx("bt-prod")}>
              <div className={cx("bt-cap")}>취급 제품 <span>{b.products.length}</span></div>
              <ul>{b.products.map(p => <li key={p}>{p}</li>)}</ul>
            </div>

            <div className={cx("bt-blocks")}>
              <div className={cx("bt-cap")}>
                사용 불가 구간
                <Button className={cx("bt-add")} icon="add" onClick={() => addBlock(b.id)}>구간 추가</Button>
              </div>
              {mine.length === 0 ? <div className={cx("bt-none")}>등록된 구간 없음</div> : <table className={cx("bt-block-table")}>
                    <thead><tr><th>시작</th><th>종료</th><th>종류</th><th>대상</th><th /></tr></thead>
                    <tbody>
                      {mine.map(({
                  x,
                  i
                }) => <tr key={x.id ?? x.incId ?? i} className={cx(x.incId ? 'inc' : '')}>
                          <td><DateTimeField value={x.start} label={`사용 불가 ${i + 1}번 시작`} onChange={t => setBlockTime(i, 'start', t)} /></td>
                          <td><DateTimeField value={x.end} bad={!(x.end > x.start)} label={`사용 불가 ${i + 1}번 종료`} onChange={t => setBlockTime(i, 'end', t)} /></td>
                          <td>
                            <select className={cx("bt-select")} value={x.kind} aria-label={`사용 불가 ${i + 1}번 종류`} onChange={e => editBlock(i, y => {
                      y.kind = e.target.value;
                    })}>
                              {Object.entries(BLOCK_KINDS).map(([k, l]) => <option key={k} value={k}>{l}</option>)}
                            </select>
                          </td>
                          <td>
                            <select className={cx("bt-select")} value={x.berths ? 'ONE' : 'ALL'} aria-label={`사용 불가 ${i + 1}번 대상`} onChange={e => editBlock(i, y => {
                      y.berths = e.target.value === 'ALL' ? null : [b.id];
                    })}>
                              <option value="ONE">{x.berths && x.berths.length > 1 ? `${x.berths.length}개 선석` : '이 선석'}</option>
                              <option value="ALL">전 부두</option>
                            </select>
                          </td>
                          <td className={cx("r")}><button type="button" className={cx("vt-undo")} aria-label={`사용 불가 ${i + 1}번 지우기`} title="지우기" onClick={() => removeBlock(i)}><Icon icon="trash" size={14} /></button></td>
                        </tr>)}
                    </tbody>
                  </table>}
            </div>
          </div>
        </div>
      </section>
    </div>;
}
export default withStyles(BerthTabView, [styles]);
