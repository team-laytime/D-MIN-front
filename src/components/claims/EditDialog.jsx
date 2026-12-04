import styled from "@emotion/styled";
import { toForm, TYPE, fromForm, OPTIONS, FIELD } from "../../utils/views/ClaimReview.js";
import { useState } from "react";
import { Dialog, DialogBody, FormGroup, HTMLSelect, InputGroup, DialogFooter, Button } from "@blueprintjs/core";
function EditDialog({
  spec,
  tz,
  onClose,
  onSubmit
}) {
  const init = k => toForm(TYPE[k], spec.values?.[k], tz);
  const [form, setForm] = useState(() => Object.fromEntries(spec.fields.map(k => [k, init(k)])));
  const [reason, setReason] = useState('');
  const [busy, setBusy] = useState(false);
  const submit = async e => {
    e.preventDefault();
    const changed = spec.fields.filter(k => spec.add || form[k] !== init(k)).map(k => ({
      field: k,
      from: spec.values?.[k],
      to: fromForm(TYPE[k] ?? 'number', form[k])
    }));
    if (!changed.length) {
      onClose();
      return;
    }
    setBusy(true);
    await onSubmit(changed, reason.trim());
  };
  return <ClaimDialog isOpen onClose={onClose} title={spec.title} className={"dm-dialog"}>
      <form onSubmit={submit}>
        <DialogBody>
          {spec.fields.map((k, i) => {
          const opts = OPTIONS[TYPE[k]];
          const set = v => setForm(f => ({
            ...f,
            [k]: v
          }));
          return <FormGroup key={k} label={FIELD[k]} labelFor={`dm-f-${k}`} helperText={TYPE[k] === 'time' ? `항구 현지 시각 YYYY-MM-DD HH:MM (${tz})` : undefined}>
                {opts ? <HTMLSelect id={`dm-f-${k}`} fill value={form[k]} onChange={e => set(e.target.value)} options={opts.map(([value, label]) => ({
              value,
              label
            }))} autoFocus={i === 0} /> : <InputGroup id={`dm-f-${k}`} value={form[k]} onChange={e => set(e.target.value)} className={TYPE[k] === 'text' ? '' : 'num'} autoFocus={i === 0} />}
              </FormGroup>;
        })}
          <FormGroup label="사유(선택)" labelFor="dm-f-reason"><InputGroup id="dm-f-reason" value={reason} onChange={e => setReason(e.target.value)} placeholder="예) SOF 대조" /></FormGroup>
        </DialogBody>
        <DialogFooter actions={<><Button text="취소" onClick={onClose} /><Button type="submit" intent="primary" text={spec.add ? '추가' : '수정'} loading={busy} /></>}>
          <span className={"faint tiny"}>원래 판독 결과는 덮어쓰지 않고 수정 이력으로 남깁니다</span>
        </DialogFooter>
      </form>
    </ClaimDialog>;
}
export default EditDialog;
const ClaimDialog = styled(Dialog)`
  width: 460px;
`;
