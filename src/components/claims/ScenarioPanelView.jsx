import Chip from "../common/Chip.jsx";
import DataTable from "../common/DataTable.jsx";
import ClaimCol from "./primitives/ClaimCol.jsx";
import ClaimActs from "./primitives/ClaimActs.jsx";
import ClaimListClaimPad from "./primitives/ClaimListClaimPad.jsx";
import ClaimPad from "./primitives/ClaimPad.jsx";
import ClaimTwo from "./primitives/ClaimTwo.jsx";
import styled from "@emotion/styled";
import Stats from "../common/Stats.jsx";
import { usd, FINDING, hoursText, negoKey, NEGO, timeText, NEGO_REASON } from "../../utils/demurrage.js";
import Panel from "../common/Panel.jsx";
import { SegmentedControl, InputGroup, Button } from "@blueprintjs/core";
import { setChoices } from "../../hooks/useDemurrage.js";
import { saveScenario } from "../../api/demurrage.js";
import { CLAIM_CONTRACT_SERVER } from "../../api/client.js";
function ScenarioPanelView({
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
  return <ClaimCol className={"dm-col"}>
      <ClaimBig className={"dm-big"} items={[{
      label: '예상 지급액',
      value: usd(scen.amount_cents),
      sub: `선주 청구 ${usd(scen.claimed_cents)} · 재계산 ${usd(scen.recalculated_cents)}`,
      tone: 'accent'
    }, {
      label: '이견 없는 금액',
      value: usd(scen.undisputed_cents),
      sub: '선지급 가능',
      tone: 'green'
    }, {
      label: '추가 청구 가능액',
      value: usd(scen.exposure_cents),
      sub: '지급 기준 아님. 선주가 나중에 늘려 청구할 수 있는 금액',
      tone: 'red'
    }]} />
      <ClaimTwo className={"dm-two"}>
        <ClaimCol className={"dm-col"}>
          <Panel code="FINDINGS" title="쟁점" desc="선주 계산과 다른 곳입니다. 기본은 모두 이의 제기입니다">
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
          <Panel code="PER-ITEM" title="항목별 단독 영향" desc="기준(모두 이의 제기 · 감액 미주장)에서 한 항목만 바꾼 금액입니다. 서로 더하지 않습니다">
            <DataTable className={"dt"}><tbody>{scen.per_item.map(p => {
                const nego = p.key.includes('#'); // 쟁점은 수용하면 늘고, 감액 요소는 주장하면 준다
                return <tr key={p.key}><td>{label(p.key)} <span className={"faint tiny"}>{nego ? '주장 시' : '수용 시'}</span></td><td className={`r num ${nego ? 'c-green' : 'c-red'}`}>{nego ? '−' : '+'}{usd(p.amount_impact_cents_alone)}</td></tr>;
              })}</tbody></DataTable>
            {!scen.per_item.length && <ClaimPad className={"faint dm-pad"}>바꿀 항목이 없습니다.</ClaimPad>}
          </Panel>
          <Panel code="NOTES" title="참고 사항">
            {scen.notes.length ? <ClaimListClaimPad className={"dm-list dm-pad"}>{scen.notes.map(n => <li key={n}>{n}</li>)}</ClaimListClaimPad> : <ClaimPad className={"faint dm-pad"}>없습니다.</ClaimPad>}
          </Panel>
        </ClaimCol>
        <ClaimCol className={"dm-col"}>
          <Panel code="NEGO" title="감액 요소" desc="협상에서 주장할 수 있는 감액입니다. 기본은 주장하지 않습니다">
            {!negos.length ? <ClaimPad className={"faint dm-pad"}>감액 요소가 없습니다.</ClaimPad> : <ClaimChoices className={"dm-choices"}>{negos.map(p => {
              const key = negoKey(p);
              const on = choices.claim_nego.includes(key);
              return <li key={key}>
                    <ClaimChoiceMain className={"dm-choice-main"}>
                      <b>{NEGO[p.kind] ?? p.kind} <Chip className={`chip ${p.strength === '강' ? 'green' : 'amber'}`}>근거 {p.strength}</Chip></b>
                      <span className={"faint tiny num"}>{timeText(p.start).slice(5)} ~ {timeText(p.end).slice(11)} · {hoursText(p.hours)}{p.reduce_cents ? ` · −${usd(p.reduce_cents)}` : ''}</span>
                      <span className={"tiny"}>{NEGO_REASON[p.reason] ?? p.reason} · 현재 계산: {p.in_default}</span>
                      <span className={"tiny faint"}>{p.basis}</span>
                      {p.quote && <span className={"tiny faint"}>“{p.quote}” (SOF)</span>}
                    </ClaimChoiceMain>
                    {live.has(key) ? <SegmentedControl size="small" value={on ? 'claim' : 'skip'} onValueChange={v => toggle(key, 'claim_nego', v === 'claim')} options={[{
                  value: 'skip',
                  label: '미주장'
                }, {
                  value: 'claim',
                  label: '주장'
                }]} /> : <span className={"faint tiny"}>이미 제외된 구간</span>}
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
            <thead><tr><th>이름</th><th>수용</th><th>감액 주장</th><th className={"r"}>예상 지급액</th><th className={"r"}>이견 없는 금액</th><th className={"r"}>추가 청구 가능액</th><th aria-label="동작" /></tr></thead>
            <tbody>{saved.map((s, i) => <tr key={s.name}>
                <td>{s.name}<div className={"faint tiny"}>{s.by} · {timeText(s.at).slice(5)}</div></td>
                <td className={"tiny"}>{s.choices.concede.map(label).join(', ') || '—'}</td>
                <td className={"tiny"}>{s.choices.claim_nego.map(label).join(', ') || '—'}</td>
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
