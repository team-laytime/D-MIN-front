import ClaimChip from "./primitives/ClaimChip.jsx";
import ClaimLines from "./primitives/ClaimLines.jsx";
import ClaimNowrap from "./primitives/ClaimNowrap.jsx";
import ClaimActs from "./primitives/ClaimActs.jsx";
import styled from "@emotion/styled";
import EditorDialogs from './EditorDialogs.jsx';
import useEditor from "../../hooks/claims/useEditor.js";
import Panel from "../common/Panel.jsx";
import Checks from "./Checks.jsx";
import { Button } from "@blueprintjs/core";
import { adds, nextId, sourceText, LINE_EDIT, sets } from "../../utils/views/ClaimReview.js";
import { isGuess, hoursText, isFormMemory } from "../../utils/demurrage.js";
import When from "./When.jsx";
import Rv from "./Rv.jsx";
function LinesPanel({
  run,
  edited,
  focusId,
  onFocus,
  apply
}) {
  const ex = run.extract;
  const tz = ex.port_tz;
  const ed = useEditor(apply, tz);
  return <Panel code="LINES" title="청구 내역 (KST)" desc={tz !== 'Asia/Seoul' ? `아래 작은 글씨는 현지 시각(${tz})` : undefined} actions={<><Checks checks={ex.checks} /><Button size="small" icon="add" text="행 추가" onClick={() => ed.edit({
      title: '행 추가',
      add: true,
      fields: ['start', 'end', 'counted_ratio', 'rate_factor', 'description'],
      values: {
        counted_ratio: 1,
        rate_factor: 1
      },
      make: adds('add_line', nextId(ex.claim_lines, 'h'))
    })} /></>}>
      <ClaimLines className={"dt dm-lines"}>
        <thead><tr><th>#</th><th>시작 시각</th><th>종료 시각</th><th className={"r"}>시간</th><th className={"r"}>산입</th><th className={"r"}>요율</th><th className={"r"}>산입 시간</th><th>설명</th><th>출처</th><th>비고</th><th aria-label="동작" /></tr></thead>
        <tbody>
          {!ex.claim_lines.length && <tr><td colSpan={11} className={"faint"}>청구 내역이 없습니다. 행을 추가해 주세요.</td></tr>}
          {ex.claim_lines.map(l => {
          const g = (l.review ?? []).filter(isGuess);
          const guessed = k => g.some(r => r.startsWith(k)) && <ClaimChip className={"chip red dm-chip"} title="모델 추정 — 확인 필요">추정</ClaimChip>;
          return <tr key={l.id} id={`dm-row-${l.id}`} className={`click ${focusId === l.id ? 'on' : ''} ${g.length ? 'dm-guess' : ''}`} onClick={() => onFocus(l)}>
              <td className={"num"}>{l.line_no}{!/^e\d+$/.test(l.id) && <div className={"faint tiny"}>추가</div>}</td>
              <td><When iso={l.start} tz={tz} /></td>
              <td><When iso={l.end} tz={tz} /></td>
              <td className={`r num ${l.arith_mismatch ? 'c-amber' : ''}`}>{hoursText(l.hours)}</td>
              <td className={"r num"}>{l.counted_ratio == null ? '—' : `${l.counted_ratio * 100}%`} {guessed('ratio')}</td>
              <td className={"r num"}>{(l.rate_factor ?? 1) * 100}%</td>
              <td className={"r num"}>{hoursText(l.hours_counted)} {guessed('counted')}</td>
              <td>{l.description} {edited.has(l.id) && <ClaimChip className={"chip accent dm-chip"}>수정됨</ClaimChip>}</td>
              <ClaimNowrap className={"tiny dm-nowrap"}>{sourceText(l.source ?? (l.review?.includes('from llm') ? 'llm' : l.review?.some(isFormMemory) ? 'form' : ex.source))}</ClaimNowrap>
              <td><Rv row={l} /></td>
              <ClaimActs className={"dm-acts"} onClick={e => e.stopPropagation()}>
                <ClaimActStack className={"dm-act-stack"}>
                  <span>
                    <Button size="small" variant="minimal" text="수정" aria-label={`${l.line_no}행 수정`} onClick={() => ed.edit({
                    title: `${l.line_no}행 수정`,
                    fields: LINE_EDIT,
                    values: l,
                    make: sets('set_line', l.id)
                  })} />
                    <Button size="small" variant="minimal" icon="trash" aria-label={`${l.line_no}행 삭제`} title="삭제" onClick={() => ed.remove({
                    label: `${l.line_no}행`,
                    edit: {
                      op: 'delete_line',
                      id: l.id
                    }
                  })} />
                  </span>
                  {g.length > 0 ? <>
                    <Button size="small" intent="danger" variant="outlined" icon="tick" text="값 확인" title="모델 값을 원본과 대조해 그대로 둡니다(이 행 확인)" onClick={() => apply([{
                    op: 'confirm',
                    id: l.id
                  }])} />
                    <Button size="small" intent="danger" variant="minimal" icon="edit" text="값 수정" title="산입 비율 · 산입 시간을 넣습니다" onClick={() => ed.edit({
                    title: `${l.line_no}행 산입 값 수정`,
                    fields: ['counted_ratio', 'hours_counted'],
                    values: l,
                    make: sets('set_line', l.id)
                  })} />
                  </> : l.review?.length > 0 && <Button size="small" variant="minimal" icon="tick" text="확인" onClick={() => apply([{
                  op: 'confirm',
                  id: l.id
                }])} />}
                </ClaimActStack>
              </ClaimActs>
            </tr>;
        })}
        </tbody>
      </ClaimLines>
      <EditorDialogs {...ed.dialogProps} tz={tz} />
    </Panel>;
}
export default LinesPanel;
const ClaimActStack = styled.div`
  display: flex;
  flex-direction: column;
  align-items: flex-end;
  gap: 2px;
`;
