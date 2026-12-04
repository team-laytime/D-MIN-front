import EditorDialogs from './EditorDialogs.jsx'
import Panel from "../common/Panel.jsx";
import Checks from "./Checks.jsx";
import { Button } from "@blueprintjs/core";
import { adds, nextId, sets, ITEM_EDIT } from "../../utils/views/ClaimReview.js";
import When from "./When.jsx";
import { hoursText } from "../../utils/demurrage.js";
import Rv from "./Rv.jsx";
import { withStyles, useCssClassNames } from "../../styles/StyleScope.jsx";
import styles from "./claims.module.css";
function DeductionPanelView({
  apply,
  d,
  ed,
  edited,
  ex,
  focusId,
  g,
  onFocus,
  tz
}) {
  const cx = useCssClassNames([styles]);
  return <>
      <Panel code="DEDUCT" title="총 기간 + 공제 · 가산 내역" desc={`공제형 청구서는 이 표를 수정합니다 · 시각은 KST${tz !== 'Asia/Seoul' ? `, 아래는 현지 시각` : ''}`} actions={<><Checks checks={ex.checks} /><Button size="small" icon="add" text="행 추가" onClick={() => ed.edit({
        title: '공제 · 가산 행 추가',
        add: true,
        fields: ['kind', 'start', 'end', 'percent', 'rate_factor', 'description'],
        values: {
          kind: 'deduction',
          percent: 100,
          rate_factor: 1
        },
        make: (c, r) => adds('add_item', nextId(d.items, c.find(x => x.field === 'kind')?.to === 'addition' ? 'a' : 'd'))(c, r)
      })} /></>}>
        <table className={cx("dt dm-lines")}>
          <thead><tr><th>구분</th><th>시작</th><th>끝</th><th className={cx("r")}>시간</th><th className={cx("r")}>%</th><th className={cx("r")}>요율</th><th>사유</th><th>확인 필요</th><th aria-label="동작" /></tr></thead>
          <tbody>
            <tr id="dm-row-gross" className={cx(`click dm-gross ${focusId === 'gross' ? 'on' : ''}`)} onClick={() => onFocus({
            id: 'gross'
          })}>
              <td>총 기간 {edited.has('gross') && <span className={cx("chip accent dm-chip")}>수정됨</span>}</td>
              <td><When iso={g.start} tz={tz} /></td><td><When iso={g.end} tz={tz} /></td>
              <td className={cx("r num")}>{hoursText(g.hours)}</td><td className={cx("r faint")}>—</td><td className={cx("r faint")}>—</td><td className={cx("faint")}>—</td><td><Rv row={g} /></td>
              <td className={cx("dm-acts")} onClick={e => e.stopPropagation()}>
                <Button size="small" variant="minimal" icon="edit" aria-label="총 기간 수정" title="수정" onClick={() => ed.edit({
                title: '총 기간 수정',
                fields: ['start', 'end', 'hours'],
                values: g,
                make: sets('set_gross')
              })} />
                {g.review?.length > 0 && <Button size="small" variant="minimal" icon="tick" text="확인" onClick={() => apply([{
                op: 'confirm',
                id: 'gross'
              }])} />}
              </td>
            </tr>
            {d.items.map(it => <tr key={it.id} id={`dm-row-${it.id}`} className={cx(`click ${focusId === it.id ? 'on' : ''}`)} onClick={() => onFocus(it)}>
                <td>{it.kind === 'deduction' ? '공제' : '가산'} <span className={cx("faint tiny num")}>{it.id}</span> {edited.has(it.id) && <span className={cx("chip accent dm-chip")}>수정됨</span>}</td>
                <td><When iso={it.start} tz={tz} /></td><td><When iso={it.end} tz={tz} /></td>
                <td className={cx("r num")}>{hoursText(it.hours)}</td><td className={cx("r num")}>{it.percent}%</td><td className={cx("r num")}>{(it.rate_factor ?? 1) * 100}%</td>
                <td>{it.description}</td><td><Rv row={it} /></td>
                <td className={cx("dm-acts")} onClick={e => e.stopPropagation()}>
                  <Button size="small" variant="minimal" icon="edit" aria-label={`${it.id} 수정`} title="수정" onClick={() => ed.edit({
                title: `${it.id} 수정`,
                fields: ITEM_EDIT,
                values: it,
                make: sets('set_item', it.id)
              })} />
                  {it.review?.length > 0 && <Button size="small" variant="minimal" icon="tick" text="확인" onClick={() => apply([{
                op: 'confirm',
                id: it.id
              }])} />}
                  <Button size="small" variant="minimal" icon="trash" aria-label={`${it.id} 삭제`} title="삭제" onClick={() => ed.remove({
                label: `${it.id} ${it.description}`,
                edit: {
                  op: 'delete_item',
                  id: it.id
                }
              })} />
                </td>
              </tr>)}
            <tr className={cx("dm-net")}><td colSpan={3}>순 사용 시간</td><td className={cx("r num")}>{hoursText(d.net_hours)}</td><td colSpan={5} className={cx("faint tiny")}>총 기간 − 공제 구간(겹치면 가장 큰 %만 적용) + 가산</td></tr>
          </tbody>
        </table>
        <EditorDialogs {...ed.dialogProps} tz={tz} />
      </Panel>
      <Panel code="DERIVED" title="산출 내역" desc="읽기 전용입니다. 위 표를 수정하면 다시 계산됩니다">
        <table className={cx("dt dm-lines dm-derived")}>
          <thead><tr><th>#</th><th>시작</th><th>끝</th><th className={cx("r")}>시간</th><th className={cx("r")}>산입 시간</th><th>설명</th><th>출처 항목</th></tr></thead>
          <tbody>{ex.claim_lines.map(l => <tr key={l.id} id={`dm-row-${l.id}`} className={cx(`click ${focusId === l.id ? 'on' : ''}`)} onClick={() => onFocus(l)}>
              <td className={cx("num")}>{l.line_no}</td><td><When iso={l.start} tz={tz} /></td><td><When iso={l.end} tz={tz} /></td>
              <td className={cx("r num")}>{hoursText(l.hours)}</td><td className={cx("r num")}>{hoursText(l.hours_counted)}</td><td>{l.description}</td><td className={cx("num tiny")}>{l.source_id}</td>
            </tr>)}</tbody>
        </table>
      </Panel>
    </>;
}
export default withStyles(DeductionPanelView, [styles]);
