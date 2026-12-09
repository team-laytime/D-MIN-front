import styled from "@emotion/styled";
import { formOf, KIND, similarityText, formNo } from "../../utils/contract.js";
import St from "../common/St.jsx";
import { Button, HTMLSelect } from "@blueprintjs/core";
import { chooseForm } from "../../hooks/useContract.js";
// 맞춘 양식: 파서가 문서 내용(지문)으로 맞춘 양식. 틀리면 「양식이 틀림」으로 새 양식 · 다른 양식을 고른다(파서 기록 _form).
// 양식 기억은 다음 추출 때 다시 만들어지므로 고른 결과는 그때 반영된다. 화면에는 양식 번호 · 비슷한 정도 · 확인 문서 수만.
function FormLine({
  doc,
  chosen,
  ids,
  by
}) {
  const f = formOf(doc);
  const pickedLabel = c => c === 'new' ? '새 양식' : `양식 ${formNo(c)}`;
  // 되돌리기 = 파서 _form 'auto'(사람이 고른 양식을 지우고 지문으로 다시 맞춤, D-MIN-contract #21)
  const changed = chosen && chosen.choice !== 'auto' && chosen.choice !== (f?.id ?? 'new');
  return <li>
      <CtFormDoc className={"ct-form-doc"}>{KIND[doc.kind]} <span className={"num"}>{doc.doc_id}</span></CtFormDoc>
      <CtFormInfo className={"ct-form-info"}>
        {changed ? <span className={"tiny"}><span className={"c-blue"}>{pickedLabel(chosen.choice)}(으)로 고침</span> <span className={"faint"}>· {chosen.by}{chosen.at && <> · <span className={"num"}>{chosen.at.slice(11)}</span></>} · 다음 추출부터 반영</span></span> : f ? <><span title={f.id}><St tone="ok">양식 {formNo(f.id)}</St></span> <span className={"faint tiny"}>확인 문서 <span className={"num"}>{f.checked_docs}</span>건 · {similarityText(f.similarity)}{f.fields ? <> · 양식 기억으로 채운 칸 <span className={"num"}>{f.fields}</span></> : ''}</span></> : <><St tone="idle">새 양식</St> <span className={"faint tiny"}>처음 보는 모양</span></>}
      </CtFormInfo>
      {changed ? <Button size="small" variant="minimal" icon="undo" text="되돌리기" onClick={() => chooseForm(doc.doc_id, 'auto', by)} /> : <HTMLSelect size="small" fill value="" aria-label={`${doc.doc_id} 양식이 틀림`} onChange={e => e.target.value && chooseForm(doc.doc_id, e.target.value, by)} options={[{
      value: '',
      label: '양식이 틀림…'
    }, ...(f ? [{
      value: 'new',
      label: '새 양식으로(다른 양식과 묶지 않음)'
    }] : []), ...ids.filter(id => id !== f?.id).map(id => ({
      value: id,
      label: `다른 양식 ${formNo(id)}로`
    }))]} disabled={!f && !ids.length} title={!f && !ids.length ? '고를 수 있는 다른 양식이 아직 없습니다' : undefined} />}
    </li>;
}
export default FormLine;
const CtFormDoc = styled.span`
  min-width: 150px;
  font-size: 12px;
`;
const CtFormInfo = styled.span`
  min-width: 0;
  overflow: hidden;
  text-overflow: ellipsis;
  white-space: nowrap;
`;
