import Chip from "../common/Chip.jsx";
import DataTable from "../common/DataTable.jsx";
import ClaimCol from "./primitives/ClaimCol.jsx";
import ClaimActs from "./primitives/ClaimActs.jsx";
import ClaimListClaimPad from "./primitives/ClaimListClaimPad.jsx";
import ClaimPad from "./primitives/ClaimPad.jsx";
import ClaimTwo from "./primitives/ClaimTwo.jsx";
import styled from "@emotion/styled";
import Stats from "../common/Stats.jsx";
import { usd, FINDING, hoursText, negoKey, NEGO, timeText, NEGO_REASON, negoPlain } from "../../utils/demurrage.js";
import Panel from "../common/Panel.jsx";
import { SegmentedControl, InputGroup, Button } from "@blueprintjs/core";
import { setChoices } from "../../hooks/useDemurrage.js";
import { saveScenario } from "../../api/demurrage.js";
import { CLAIM_CONTRACT_SERVER } from "../../api/client.js";
import { EVENT_LABELS, diffText } from "../../utils/sofDiff.js";
// 「우리 SOF 대조」 결과 → 감액 요소 한 줄: 우리 SOF로 계산하면 줄어드는 금액 · 어긋난 사건 · 청구 후 기록 줄 수(계산 못 하면 null)
const ourSofLine = d => d?.status === 'OK' && d.money?.diffCents != null ? {
  cents: -d.money.diffCents,
  late: d.afterClaimLineIds?.length ?? 0,
  events: (d.events ?? []).filter(e => e.diffMinutes && e.owner.length && e.ours.length)
} : null;
const UNKNOWN = 'unknown choice: ';
function ScenarioPanelView({
  ourSof,
  toggleOurSof,
  by,
  choices,
  cmp,
  label,
  live,
  name,
  negos,
  pick,
  rc,
  save,
  saved,
  scen,
  setName,
  setSaved,
  toggle
}) {
  const ours = Boolean(choices.our_sof);
  const line = ourSofLine(ourSof);
  // 우리 SOF로 셀 때 선주 SOF에만 있는 구간 · 쟁점은 엔진이 「unknown choice」로 알린다 → 무엇이 빠졌는지 말로
  const notes = scen.notes.filter(n => !n.startsWith('per_item')) // 엔진이 늘 붙이는 「per_item」 표 메모 — 그 표는 쟁점 · 감액 요소 옆 금액과 같아 화면에 두지 않는다
  .map(n => ours && n.startsWith(UNKNOWN) ? `우리 SOF 계산에는 없는 항목이라 빠졌습니다: ${label(n.slice(UNKNOWN.length))}` : n);
  return <ClaimCol className={"dm-col"}>
      <ClaimBig className={"dm-big"} items={[{
      label: '제시 금액',
      value: usd(scen.amount_cents),
      sub: `아래에서 고른 대로 계산${ours ? ' · 우리 SOF 기준' : ''} · 선주 청구 ${usd(scen.claimed_cents)} · 계약 기준${ours ? '(우리 SOF)' : ''} ${usd(scen.recalculated_cents)}`,
      tone: 'accent'
    }, {
      label: '다툼 없는 금액',
      value: usd(scen.undisputed_cents),
      sub: scen.undisputed_cents ? '감액을 모두 주장해도 남는 금액 · 먼저 지급할 수 있음' : '감액을 모두 주장하면 남는 금액이 없어 먼저 지급할 금액 없음',
      tone: 'green'
    }, {
      label: '선주가 덜 청구한 금액',
      value: usd(scen.exposure_cents),
      sub: scen.exposure_cents ? '지급 기준 아님. 선주가 나중에 고쳐 더 청구할 수 있는 금액' : '없음',
      tone: 'red'
    }]} />
      <ClaimTwo className={"dm-two"}>
        <ClaimCol className={"dm-col"}>
          <Panel code="FINDINGS" title="쟁점" desc="선주 계산이 계약과 다른 곳입니다. 처음에는 모두 「이의 제기」입니다">
            {!rc.findings?.length ? <ClaimPad className={"faint dm-pad"}>쟁점이 없습니다.</ClaimPad> : <ClaimChoices className={"dm-choices"}>{rc.findings.map(f => {
              const conceded = choices.concede.includes(f.type);
              return <li key={f.type}>
                    <ClaimChoiceMain className={"dm-choice-main"}>
                      <b>{FINDING[f.type] ?? f.type}</b>
                      <span className={"faint tiny"}>{f.line_nos.length ? `${f.line_nos.join(', ')}행 · ` : ''}{f.hours_diff ? `${hoursText(f.hours_diff)} · ` : ''}<span className={"num"}>{usd(f.amount_impact_cents)}</span></span>
                      {f.note && <span className={"tiny"}>{f.note}</span>}
                      {f.depends_on && <span className={"c-amber tiny"}>조건: {f.depends_on}</span>}
                    </ClaimChoiceMain>
                    <SegmentedControl size="small" value={conceded ? 'concede' : 'dispute'} onValueChange={v => toggle(f.type, 'concede', v === 'concede')} options={[{
                  value: 'dispute',
                  label: '이의 제기'
                }, {
                  value: 'concede',
                  label: '수용'
                }]} />
                  </li>;
            })}</ClaimChoices>}
          </Panel>
          {notes.length > 0 && <Panel code="NOTES" title="참고 사항">
            {notes.length ? <ClaimListClaimPad className={"dm-list dm-pad"}>{notes.map(n => <li key={n}>{n}</li>)}</ClaimListClaimPad> : <ClaimPad className={"faint dm-pad"}>없습니다.</ClaimPad>}
          </Panel>}
        </ClaimCol>
        <ClaimCol className={"dm-col"}>
          <Panel code="NEGO" title="감액 요소" desc="청구 오류는 아니지만 협상에서 빼 달라고 할 수 있는 시간입니다. 처음에는 주장하지 않습니다. 「최대 −」 금액은 하나만 골랐을 때 기준이고, 여러 개를 고르면 겹치는 시간은 한 번만 빠집니다">
            {(line && (line.cents > 0 || ours)) && <ClaimChoices className={"dm-choices"}><li>
                <ClaimChoiceMain className={"dm-choice-main"}>
                  <b>우리 SOF와 차이 <Chip className={`chip ${line.late ? 'amber' : 'green'}`} title={line.late ? '청구가 들어온 뒤 넣거나 고친 우리 기록이 있습니다. 협상 근거로는 약합니다' : '부두 하역팀이 청구 전에 남긴 기록입니다'}>{line.late ? `근거 약함 · 청구 후 기록 ${line.late}줄` : '청구 전 기록'}</Chip></b>
                  <span className={"faint tiny num"}>{line.events.map(e => `${EVENT_LABELS[e.code] ?? e.code} ${diffText(e.diffMinutes)}`).join(' · ')}{line.cents > 0 ? ` · 최대 −${usd(line.cents)}` : ''}</span>
                  <span className={"tiny"}>선주 SOF 대신 부두 하역팀 기록(우리 SOF)으로 같은 계약 조건에서 다시 셉니다. 고르면 쟁점 · 다른 감액 요소도 우리 SOF 기준으로 함께 세어 겹치는 시간은 한 번만 빠집니다. 사건별 차이는 「우리 SOF 대조」 탭에 있습니다.</span>
                </ClaimChoiceMain>
                <SegmentedControl size="small" value={ours ? 'claim' : 'skip'} onValueChange={v => toggleOurSof(v === 'claim')} options={[{
                value: 'skip',
                label: '주장 안 함'
              }, {
                value: 'claim',
                label: '주장함'
              }]} />
              </li></ClaimChoices>}
            {!negos.length ? (line ? null : <ClaimPad className={"faint dm-pad"}>감액 요소가 없습니다.</ClaimPad>) : <ClaimChoices className={"dm-choices"}>{negos.map(p => {
              const key = negoKey(p);
              const on = choices.claim_nego.includes(key);
              return <li key={key}>
                    <ClaimChoiceMain className={"dm-choice-main"}>
                      <b>{NEGO[p.kind] ?? p.kind} <Chip className={`chip ${p.strength === '강' ? 'green' : 'amber'}`} title={p.strength === '강' ? '계약서 조항으로 뺄 수 있음' : '계약서 · Rider를 확인해야 함'}>{p.strength === '강' ? '근거 확실' : '계약서 확인 필요'}</Chip></b>
                      <span className={"faint tiny num"}>{timeText(p.start).slice(5)} ~ {timeText(p.end).slice(5)} · {hoursText(p.hours)}{p.reduce_cents ? ` · 최대 −${usd(p.reduce_cents)}` : ''}</span>
                      {p.reduce_cents >= scen.recalculated_cents && <span className={"c-amber tiny"}>이 구간이 모두 인정되면 체선이 없어져 체선료 전액이 빠집니다(최대치)</span>}
                      <span className={"tiny"}>{negoPlain(p.basis) ?? (NEGO_REASON[p.reason] ?? p.reason)}</span>
                      {p.quote && <span className={"tiny faint"}>SOF 원문: “{p.quote}”</span>}
                      <details className={"tiny faint"}><summary>계약 근거 자세히</summary>{p.basis} · 현재 계산: {p.in_default}</details>
                    </ClaimChoiceMain>
                    {live.has(key) ? <SegmentedControl size="small" value={on ? 'claim' : 'skip'} onValueChange={v => toggle(key, 'claim_nego', v === 'claim')} options={[{
                  value: 'skip',
                  label: '주장 안 함'
                }, {
                  value: 'claim',
                  label: '주장함'
                }]} /> : <span className={"faint tiny"}>{ours ? '우리 SOF 계산에는 없는 구간' : '이미 제외된 구간'}</span>}
                  </li>;
            })}</ClaimChoices>}
          </Panel>
        </ClaimCol>
      </ClaimTwo>
      <Panel code="SAVED" title="저장한 시나리오" desc={`이름을 붙여 저장하고 비교합니다.${CLAIM_CONTRACT_SERVER ? '' : ' 시연용이라 새로고침하면 사라집니다'}`} actions={<ClaimSave className={"dm-save"} onSubmit={e => {
      e.preventDefault();
      if (name.trim()) save();
    }}>
          <InputGroup size="small" value={name} onChange={e => setName(e.target.value)} placeholder="시나리오 이름 (예: 이동만 수용)" aria-label="시나리오 이름" />
          <Button size="small" type="submit" icon="floppy-disk" text="현재 선택 저장" disabled={!name.trim()} />
        </ClaimSave>}>
        {!saved.length ? <ClaimPad className={"faint dm-pad"}>저장한 시나리오가 없습니다.</ClaimPad> : <DataTable className={"dt"}>
            <thead><tr><th>이름</th><th>수용</th><th>감액 주장</th><th className={"r"}>제시 금액</th><th className={"r"}>다툼 없는 금액</th><th className={"r"}>선주가 덜 청구한 금액</th><th aria-label="동작" /></tr></thead>
            <tbody>{saved.map((s, i) => <tr key={s.name}>
                <td>{s.name}<div className={"faint tiny"}>{s.by} · {timeText(s.at).slice(5)}</div></td>
                <td className={"tiny"}>{s.choices.concede.map(label).join(', ') || '—'}</td>
                <td className={"tiny"}>{[...(s.choices.our_sof ? ['our_sof'] : []), ...s.choices.claim_nego].map(label).join(', ') || '—'}</td>
                <td className={"r num"}>{usd(cmp[i]?.amount_cents)}</td>
                <td className={"r num"}>{usd(cmp[i]?.undisputed_cents)}</td>
                <td className={"r num c-red"}>{usd(cmp[i]?.exposure_cents)}</td>
                <ClaimActs className={"dm-acts"}>
                  <Button size="small" variant="minimal" text="적용" onClick={() => setChoices(pick, s.choices)} />
                  <Button size="small" variant="minimal" icon="trash" aria-label={`${s.name} 삭제`} onClick={async () => setSaved(await saveScenario(pick, s.name, null, by))} />
                </ClaimActs>
              </tr>)}</tbody>
          </DataTable>}
      </Panel>
    </ClaimCol>;
}
export default ScenarioPanelView;
const ClaimBig = styled(Stats)`
  & .stat-value {
    font-size: calc(24px * var(--fs));
  }
  & .stat-sub {
    white-space: normal;
  }
`;
const ClaimChoices = styled.ul`
  margin: 0;
  padding: 0;
  list-style: none;

  & li {
    display: flex;
    align-items: center;
    gap: 12px;
    padding: 9px 12px;
    border-bottom: 1px solid var(--line);
  }
  & li:last-child {
    border-bottom: 0;
  }
  & .bp6-segmented-control {
    flex: none;
  }
`;
const ClaimChoiceMain = styled.div`
  display: flex;
  flex-direction: column;
  gap: 2px;
  min-width: 0;
  margin-right: auto;

  & b {
    font-weight: 600;
    display: inline-flex;
    align-items: center;
    gap: 6px;
  }
`;
const ClaimSave = styled.form`
  display: flex;
  gap: 6px;
`;
