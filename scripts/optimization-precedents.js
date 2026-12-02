import { candidateAvailability, buildScen, rankSims } from '../src/lib/dataset.js'
import { checksForConstraint, searchPrecedents } from '../src/lib/precedent.js'
import { comparisonContext, situationQuery, solverDiagnosticContext } from '../src/lib/precedentComparison.js'
import { withTimeBase } from '../src/lib/time.js'

const checksFor = (options) => [...new Set(options.flatMap(({ constraint }) => checksForConstraint(constraint)))]

/** Build evidence and search from the same submitted conditions and displayed plans. */
export function reviewCandidates(index, dataset, results) {
  const asOf = dataset.request.start
  return withTimeBase(asOf, () => {
    const scen = buildScen(dataset)
    const availability = candidateAvailability(results)
    const search = (context) => index ? searchPrecedents(index, situationQuery(context)) : { status: 'unavailable' }
    if (availability.some(candidate => !candidate.available)) {
      const context = solverDiagnosticContext(scen, availability)
      return { asOf, situation: context.situation, diagnostic: { checks: checksFor(context.options), search: search(context) } }
    }
    const sims = rankSims(results)
    const risks = Object.fromEntries(sims.map(sim => [sim.id, sim.risk]))
    const bySlot = {}
    let situation
    for (const sim of sims) {
      const context = comparisonContext(scen, sim, sims, risks)
      situation = context.situation
      // Display A can use B's plan and request when the equal-cost tank margin is better.
      const source = results.find(candidate => candidate.request === sim.req)
      bySlot[sim.id] = {
        search: search(context),
        evidence: {
          asOf, slot: sim.id, calculatedSlot: source.slot, preset: source.preset.label,
          presetReason: source.preset.why ?? source.preset.desc, selection: source.preset.selection ?? null,
          solverStatus: sim.status, proven: sim.proven ?? false, engineVersion: sim.resp.engine?.version ?? null,
          expectedDemurrageCents: sim.total,
          riskState: sim.risk?.state ?? 'unavailable', riskCounts: sim.risk?.data?.counts ?? null,
          notes: sim.notes,
          checks: checksFor(context.options.filter(option => !option.risk || option.id.startsWith(`${sim.id}:`))),
        },
      }
    }
    return { asOf, situation, bySlot }
  })
}
