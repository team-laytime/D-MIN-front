// Read audited local snapshots, sharing browser situation/cost normalization.
// Used by build_precedent_search.py; no solver or remote service is invoked.
import { readFileSync } from 'node:fs'
import { buildScen } from '../../src/utils/dataset.js'
import { setTimeBase } from '../../src/utils/time.js'
import { candidateCosts, candidateSummary, situationFromScenario } from '../../src/utils/precedentSituation.js'

const items = JSON.parse(readFileSync(0, 'utf8'))
const result = items.map(({ path, forecast }) => {
  const snapshot = JSON.parse(readFileSync(path, 'utf8'))
  const request = snapshot.candidates.find((c) => c.request)?.request
  setTimeBase(request.start)
  const scen = buildScen({ request, days: request.params?.horizon?.days ?? 3 })
  // The displayed A can be the calculated B when the tie rule applies. Map by
  // schedule identity, not the letter, to retain the actual parameters/risks.
  const candidates = ['A', 'B', 'C'].map((slot) => {
    const display = snapshot.displayed?.find((d) => d.slot === slot)
    const source = display ? snapshot.candidates.find((c) => c.schedule_id === display.schedule_id
      && c.preset?.id === display.source_preset_id) : snapshot.candidates.find((c) => c.slot === slot)
    if (!source) throw new Error(`Missing displayed candidate identity: ${snapshot.case_id}/${slot}`)
    const plan = source?.response?.plan
    const summary = candidateSummary({ id: slot, preset: source?.preset, req: source?.request,
      resp: source?.response, total: plan?.total_cents, status: source?.response?.status,
      dropped: source?.response?.dropped, tankViolation: plan?.tank_violation, requirements: plan?.requirements },
    { state: source?.risks ? 'done' : 'unavailable', data: source?.risks })
    return { ...summary, calculatedSlot: source?.slot ?? null, scheduleId: source?.schedule_id ?? null,
      placementId: source?.placement_id ?? null }
  })
  return { situation: situationFromScenario(scen, forecast), candidates: candidateCosts(candidates),
    candidateSetComplete: candidates.every((c) => c.available) }
})
process.stdout.write(JSON.stringify(result))
