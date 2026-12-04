import { useState, useEffect } from "react";
import { listScenarios, runScenario, saveScenario } from "../../api/demurrage.js";
import { setChoices } from "../../hooks/useDemurrage.js";
import { FINDING, negoKey, NEGO } from "../../utils/demurrage.js";
import { Spinner, Callout } from "@blueprintjs/core";
import ScenarioPanelView from "./ScenarioPanelView.jsx";
import { withStyles, useCssClassNames } from "../../styles/StyleScope.jsx";
import styles from "./claims.module.css";
function ScenarioPanel({
  run,
  scen,
  pick,
  choices,
  by,
  rev
}) {
  const cx = useCssClassNames([styles]);
  const rc = run.reconcile;
  const [name, setName] = useState('');
  const [saved, setSaved] = useState([]);
  const [cmp, setCmp] = useState([]);
  useEffect(() => {
    listScenarios(pick).then(setSaved);
  }, [pick, rev]);
  useEffect(() => {
    let live = true;
    Promise.all(saved.map(s => runScenario(pick, s.choices))).then(r => live && setCmp(r));
    return () => {
      live = false;
    };
  }, [saved, pick, run]);
  const toggle = (key, list, on) => setChoices(pick, {
    ...choices,
    [list]: on ? [...choices[list], key] : choices[list].filter(k => k !== key)
  });
  const save = async () => {
    setSaved(await saveScenario(pick, name.trim(), choices, by));
    setName('');
  };
  const negos = rc.nego_points ?? [];
  const label = key => FINDING[key] ?? (() => {
    const p = negos.find(x => negoKey(x) === key);
    return p ? `${NEGO[p.kind] ?? p.kind} (${key})` : key;
  })();
  // 켜고 끌 수 있는 감액 후보 = 서버 scenario의 per_item에 있는 것(이미 뺀 구간은 빠진다)
  const live = new Set((scen?.per_item ?? []).map(p => p.key));
  if (!scen) return <div className={cx("dm-state")}><Spinner size={20} /></div>;
  if (scen.amount_cents == null) {
    return <Callout intent="danger" icon="error" title="시나리오를 계산할 수 없습니다"><ul className={cx("dm-list")}>{scen.notes.map(n => <li key={n}>{n}</li>)}</ul></Callout>;
  }
  return <ScenarioPanelView by={by} choices={choices} cmp={cmp} label={label} live={live} name={name} negos={negos} pick={pick} rc={rc} save={save} saved={saved} scen={scen} setName={setName} setSaved={setSaved} toggle={toggle} />;
}
export default withStyles(ScenarioPanel, [styles]);
