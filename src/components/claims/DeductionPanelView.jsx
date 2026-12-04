import ClaimChip from "./primitives/ClaimChip.jsx";
import ClaimLines from "./primitives/ClaimLines.jsx";
import ClaimActs from "./primitives/ClaimActs.jsx";
import styled from "@emotion/styled";
import EditorDialogs from './EditorDialogs.jsx';
import Panel from "../common/Panel.jsx";
import Checks from "./Checks.jsx";
import { Button } from "@blueprintjs/core";
import { adds, nextId, sets, ITEM_EDIT } from "../../utils/views/ClaimReview.js";
import When from "./When.jsx";
import { hoursText } from "../../utils/demurrage.js";
import Rv from "./Rv.jsx";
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
        <ClaimLines className={"dt dm-lines"}>
          <thead><tr><th>구분</th><th>시작</th><th>끝</th><th className={"r"}>시간</th><th className={"r"}>%</th><th className={"r"}>요율</th><th>사유</th><th>확인 필요</th><th aria-label="동작" /></tr></thead>
          <tbody>
            <ClaimGross id="dm-row-gross" className={`click dm-gross ${focusId === 'gross' ? 'on' : ''}`} onClick={() => onFocus({
            id: 'gross'
          })}>
              <td>총 기간 {edited.has('gross') && <ClaimChip className={"chip accent dm-chip"}>수정됨</ClaimChip>}</td>
              <td><When iso={g.start} tz={tz} /></td><td><When iso={g.end} tz={tz} /></td>
              <td className={"r num"}>{hoursText(g.hours)}</td><td className={"r faint"}>—</td><td className={"r faint"}>—</td><td className={"faint"}>—</td><td><Rv row={g} /></td>
              <ClaimActs className={"dm-acts"} onClick={e => e.stopPropagation()}>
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
              </ClaimActs>
            </ClaimGross>
            {d.items.map(it => <tr key={it.id} id={`dm-row-${it.id}`} className={`click ${focusId === it.id ? 'on' : ''}`} onClick={() => onFocus(it)}>
                <td>{it.kind === 'deduction' ? '공제' : '가산'} <span className={"faint tiny num"}>{it.id}</span> {edited.has(it.id) && <ClaimChip className={"chip accent dm-chip"}>수정됨</ClaimChip>}</td>
                <td><When iso={it.start} tz={tz} /></td><td><When iso={it.end} tz={tz} /></td>
                <td className={"r num"}>{hoursText(it.hours)}</td><td className={"r num"}>{it.percent}%</td><td className={"r num"}>{(it.rate_factor ?? 1) * 100}%</td>
                <td>{it.description}</td><td><Rv row={it} /></td>
                <ClaimActs className={"dm-acts"} onClick={e => e.stopPropagation()}>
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
                </ClaimActs>
              </tr>)}
            <ClaimNet className={"dm-net"}><td colSpan={3}>순 사용 시간</td><td className={"r num"}>{hoursText(d.net_hours)}</td><td colSpan={5} className={"faint tiny"}>총 기간 − 공제 구간(겹치면 가장 큰 %만 적용) + 가산</td></ClaimNet>
          </tbody>
        </ClaimLines>
        <EditorDialogs {...ed.dialogProps} tz={tz} />
      </Panel>
      <Panel code="DERIVED" title="산출 내역" desc="읽기 전용입니다. 위 표를 수정하면 다시 계산됩니다">
        <ClaimLines className={"dt dm-lines dm-derived"}>
          <thead><tr><th>#</th><th>시작</th><th>끝</th><th className={"r"}>시간</th><th className={"r"}>산입 시간</th><th>설명</th><th>출처 항목</th></tr></thead>
          <tbody>{ex.claim_lines.map(l => <tr key={l.id} id={`dm-row-${l.id}`} className={`click ${focusId === l.id ? 'on' : ''}`} onClick={() => onFocus(l)}>
              <td className={"num"}>{l.line_no}</td><td><When iso={l.start} tz={tz} /></td><td><When iso={l.end} tz={tz} /></td>
              <td className={"r num"}>{hoursText(l.hours)}</td><td className={"r num"}>{hoursText(l.hours_counted)}</td><td>{l.description}</td><td className={"num tiny"}>{l.source_id}</td>
            </tr>)}</tbody>
        </ClaimLines>
      </Panel>
    </>;
}
export default DeductionPanelView;
const ClaimGross = styled.tr`
  & td {
    background: var(--bg-3);
  }
`;
const ClaimNet = styled.tr`
  & td {
    background: var(--bg-3);
    font-weight: 600;
  }
`;
