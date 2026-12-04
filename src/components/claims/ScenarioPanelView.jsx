import Stats from "../common/Stats.jsx";
import { usd, FINDING, hoursText, negoKey, NEGO, timeText, NEGO_REASON } from "../../utils/demurrage.js";
import Panel from "../common/Panel.jsx";
import { SegmentedControl, InputGroup, Button } from "@blueprintjs/core";
import { setChoices } from "../../hooks/useDemurrage.js";
import { saveScenario } from "../../api/demurrage.js";
import { withStyles, useCssClassNames } from "../../styles/StyleScope.jsx";
import styles from "./claims.module.css";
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
  const cx = useCssClassNames([styles]);
  return <div className={cx("dm-col")}>
      <Stats className={cx("dm-big")} items={[{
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
      <div className={cx("dm-two")}>
        <div className={cx("dm-col")}>
          <Panel code="FINDINGS" title="쟁점" desc="선주 계산과 다른 곳입니다. 기본은 모두 이의 제기입니다">
            {!rc.findings?.length ? <p className={cx("faint dm-pad")}>쟁점이 없습니다.</p> : <ul className={cx("dm-choices")}>{rc.findings.map(f => {
              const conceded = choices.concede.includes(f.type);
              return <li key={f.type}>
                    <div className={cx("dm-choice-main")}>
                      <b>{FINDING[f.type] ?? f.type}</b>
                      <span className={cx("faint tiny")}>{f.line_nos.length ? `${f.line_nos.join(', ')}행 · ` : ''}{f.hours_diff ? `${hoursText(f.hours_diff)} · ` : ''}<span className={cx("num")}>{usd(f.amount_impact_cents)}</span></span>
                      {f.note && <span className={cx("tiny")}>{f.note}</span>}
                      {f.depends_on && <span className={cx("c-amber tiny")}>조건: {f.depends_on}</span>}
                    </div>
                    <SegmentedControl size="small" value={conceded ? 'concede' : 'dispute'} onValueChange={v => toggle(f.type, 'concede', v === 'concede')} options={[{
                  value: 'dispute',
                  label: '이의 제기'
                }, {
                  value: 'concede',
                  label: '수용'
                }]} />
                  </li>;
            })}</ul>}
          </Panel>
          <Panel code="PER-ITEM" title="항목별 단독 영향" desc="기준(모두 이의 제기 · 감액 미주장)에서 한 항목만 바꾼 금액입니다. 서로 더하지 않습니다">
            <table className={cx("dt")}><tbody>{scen.per_item.map(p => {
                const nego = p.key.includes('#'); // 쟁점은 수용하면 늘고, 감액 요소는 주장하면 준다
                return <tr key={p.key}><td>{label(p.key)} <span className={cx("faint tiny")}>{nego ? '주장 시' : '수용 시'}</span></td><td className={cx(`r num ${nego ? 'c-green' : 'c-red'}`)}>{nego ? '−' : '+'}{usd(p.amount_impact_cents_alone)}</td></tr>;
              })}</tbody></table>
            {!scen.per_item.length && <p className={cx("faint dm-pad")}>바꿀 항목이 없습니다.</p>}
          </Panel>
          <Panel code="NOTES" title="참고 사항">
            {scen.notes.length ? <ul className={cx("dm-list dm-pad")}>{scen.notes.map(n => <li key={n}>{n}</li>)}</ul> : <p className={cx("faint dm-pad")}>없습니다.</p>}
          </Panel>
        </div>
        <div className={cx("dm-col")}>
          <Panel code="NEGO" title="감액 요소" desc="협상에서 주장할 수 있는 감액입니다. 기본은 주장하지 않습니다">
            {!negos.length ? <p className={cx("faint dm-pad")}>감액 요소가 없습니다.</p> : <ul className={cx("dm-choices")}>{negos.map(p => {
              const key = negoKey(p);
              const on = choices.claim_nego.includes(key);
              return <li key={key}>
                    <div className={cx("dm-choice-main")}>
                      <b>{NEGO[p.kind] ?? p.kind} <span className={cx(`chip ${p.strength === '강' ? 'green' : 'amber'}`)}>근거 {p.strength}</span></b>
                      <span className={cx("faint tiny num")}>{timeText(p.start).slice(5)} ~ {timeText(p.end).slice(11)} · {hoursText(p.hours)}{p.reduce_cents ? ` · −${usd(p.reduce_cents)}` : ''}</span>
                      <span className={cx("tiny")}>{NEGO_REASON[p.reason] ?? p.reason} · 현재 계산: {p.in_default}</span>
                      <span className={cx("tiny faint")}>{p.basis}</span>
                      {p.quote && <span className={cx("tiny faint")}>“{p.quote}” (SOF)</span>}
                    </div>
                    {live.has(key) ? <SegmentedControl size="small" value={on ? 'claim' : 'skip'} onValueChange={v => toggle(key, 'claim_nego', v === 'claim')} options={[{
                  value: 'skip',
                  label: '미주장'
                }, {
                  value: 'claim',
                  label: '주장'
                }]} /> : <span className={cx("faint tiny")}>이미 제외된 구간</span>}
                  </li>;
            })}</ul>}
          </Panel>
        </div>
      </div>
      <Panel code="SAVED" title="저장한 시나리오" desc="이름을 붙여 저장하고 비교합니다. 시연용이라 새로고침하면 사라집니다" actions={<form className={cx("dm-save")} onSubmit={e => {
      e.preventDefault();
      if (name.trim()) save();
    }}>
          <InputGroup size="small" value={name} onChange={e => setName(e.target.value)} placeholder="시나리오 이름 (예: 이동만 수용)" aria-label="시나리오 이름" />
          <Button size="small" type="submit" icon="floppy-disk" text="현재 선택 저장" disabled={!name.trim()} />
        </form>}>
        {!saved.length ? <p className={cx("faint dm-pad")}>저장한 시나리오가 없습니다.</p> : <table className={cx("dt")}>
            <thead><tr><th>이름</th><th>수용</th><th>감액 주장</th><th className={cx("r")}>예상 지급액</th><th className={cx("r")}>이견 없는 금액</th><th className={cx("r")}>추가 청구 가능액</th><th aria-label="동작" /></tr></thead>
            <tbody>{saved.map((s, i) => <tr key={s.name}>
                <td>{s.name}<div className={cx("faint tiny")}>{s.by} · {timeText(s.at).slice(5)}</div></td>
                <td className={cx("tiny")}>{s.choices.concede.map(label).join(', ') || '—'}</td>
                <td className={cx("tiny")}>{s.choices.claim_nego.map(label).join(', ') || '—'}</td>
                <td className={cx("r num")}>{usd(cmp[i]?.amount_cents)}</td>
                <td className={cx("r num")}>{usd(cmp[i]?.undisputed_cents)}</td>
                <td className={cx("r num c-red")}>{usd(cmp[i]?.exposure_cents)}</td>
                <td className={cx("dm-acts")}>
                  <Button size="small" variant="minimal" text="적용" onClick={() => setChoices(pick, s.choices)} />
                  <Button size="small" variant="minimal" icon="trash" aria-label={`${s.name} 삭제`} onClick={async () => setSaved(await saveScenario(pick, s.name, null, by))} />
                </td>
              </tr>)}</tbody>
          </table>}
      </Panel>
    </div>;
}
export default withStyles(ScenarioPanelView, [styles]);
