import { useMemo } from "react";
import { useApp } from "../stores/AppProvider.jsx";
import { buildCandidateReport, candidateMailDraft, candidateReportMarkdown } from "../utils/candidateReport.js";
import { changedVs } from "../utils/plan.js";
import { money } from "../utils/time.js";
export function useReport() {
  const {
    result,
    scen,
    focusId,
    current,
    version
  } = useApp();
  const cands = result.candidates;
  const ready = Boolean(scen && cands.length);
  const plan = current?.version === version ? current : null;
  // 다시 계산해 후보가 바뀌면 예전에 고른 id가 없을 수 있어 후보 목록 안에서만 받아들인다.
  const valid = id => id && cands.some(c => c.id === id) ? id : null;
  const selId = ready ? valid(plan?.candId) ?? valid(focusId) ?? cands[0].id : null;
  const shownPlan = plan && plan.candId === selId ? plan : null;
  // 확정 때 남긴 판단근거
  const judgment = shownPlan?.reason ?? '';
  const model = useMemo(() => ready ? buildCandidateReport({
    result,
    scen,
    selId,
    judgment,
    plan: shownPlan
  }) : null, [ready, result, scen, selId, judgment, shownPlan]);
  const md = useMemo(() => model ? candidateReportMarkdown(model) : '', [model]);
  const mail = useMemo(() => model ? candidateMailDraft(model) : {
    subject: '',
    body: ''
  }, [model]);

  // 문서와 메일 속 금액이 전부 엔진 결과(또는 엔진 값끼리의 차액)에서 나왔는지 대조한다.
  // 판단근거는 사람이 쓴 문장이라 뺀다.
  const check = useMemo(() => {
    if (!model) return {
      count: 0,
      bad: []
    };
    const allowed = new Set();
    const add = c => {
      allowed.add(money(c));
      allowed.add(money(Math.abs(c)));
    };
    const base = result.baseline;
    if (base) {
      add(base.total);
      for (const p of base.placements) add(p.dem.cents);
    }
    for (const sim of cands) {
      add(sim.total);
      add(sim.total - cands[0].total);
      if (base) {
        add(base.total - sim.total);
        for (const c of changedVs(sim, base)) add(c.saving);
      }
      for (const p of sim.placements) add(p.dem.cents);
    }
    const generated = {
      ...model,
      judgment: ''
    };
    const g = candidateMailDraft(generated);
    const found = [...(candidateReportMarkdown(generated) + g.subject + g.body).matchAll(/-?\$[\d,]+\.\d{2}/g)].map(x => x[0]);
    return {
      count: found.length,
      bad: found.filter(a => !allowed.has(a))
    };
  }, [model, result, cands]);
  return {
    model,
    md,
    mail,
    check,
    plan,
    shownPlan,
    selId,
    judgment
  };
}

