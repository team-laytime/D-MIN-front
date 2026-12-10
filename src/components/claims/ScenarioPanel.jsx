import ClaimList from "./primitives/ClaimList.jsx";
import ClaimState from "./primitives/ClaimState.jsx";
import { useState, useEffect } from "react";
import { listScenarios, runScenario, saveScenario } from "../../api/demurrage.js";
import { compareSof } from "../../api/serverClaim.js";
import { CLAIM_CONTRACT_SERVER } from "../../api/client.js";
import { setChoices } from "../../hooks/useDemurrage.js";
import { FINDING, negoKey, NEGO, timeText } from "../../utils/demurrage.js";
import { Spinner, Callout } from "@blueprintjs/core";
import { diffCodes, ourSofChoice, ourSofLabel } from "../../utils/sofDiff.js";
import ScenarioPanelView from "./ScenarioPanelView.jsx";
function ScenarioPanel({
  run,
  scen,
  pick,
  choices,
  by,
  rev,
  sofCodes
}) {
  const rc = run.reconcile;
  const [name, setName] = useState('');
  const [saved, setSaved] = useState([]);
  const [cmp, setCmp] = useState([]);
  // 「우리 SOF 대조」 결과(서버 계산). 우리 SOF로 계산하면 줄어들 때만 감액 요소 한 줄로 보인다
  const [ourSof, setOurSof] = useState(null);
  useEffect(() => {
    if (!CLAIM_CONTRACT_SERVER) return;
    let live = true;
    setOurSof(null);
    compareSof(run.claim_id).then(d => live && setOurSof(d)).catch(() => {});
    return () => {
      live = false;
    };
  }, [run.claim_id]);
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
  const toggleOurSof = on => {
    const all = diffCodes(ourSof?.events);
    setChoices(pick, { ...choices, our_sof: on ? ourSofChoice(sofCodes ?? all, all) || true : false }); // 차이 목록을 못 읽었으면 전부(true)
  };
  const save = async () => {
    setSaved(await saveScenario(pick, name.trim(), choices, by));
    setName('');
  };
  const negos = rc.nego_points ?? [];
  const label = key => key === 'our_sof' ? ourSofLabel(choices.our_sof) : FINDING[key] ?? (() => {
    const p = negos.find(x => negoKey(x) === key);
    return p ? `${NEGO[p.kind] ?? p.kind} ${timeText(p.start).slice(5)}~` : key;
  })();
  // 켜고 끌 수 있는 감액 후보 = 서버 scenario의 per_item에 있는 것(이미 뺀 구간은 빠진다)
  const live = new Set((scen?.per_item ?? []).map(p => p.key));
  if (!scen) return <ClaimState className={"dm-state"}><Spinner size={20} /></ClaimState>;
  if (scen.amount_cents == null) {
    return <Callout intent="danger" icon="error" title="시나리오를 계산할 수 없습니다"><ClaimList className={"dm-list"}>{scen.notes.map(n => <li key={n}>{n}</li>)}</ClaimList></Callout>;
  }
  return <ScenarioPanelView ourSof={ourSof} toggleOurSof={toggleOurSof} by={by} choices={choices} cmp={cmp} label={label} live={live} name={name} negos={negos} pick={pick} rc={rc} save={save} saved={saved} scen={scen} setName={setName} setSaved={setSaved} toggle={toggle} />;
}
export default ScenarioPanel;
