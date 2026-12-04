import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import { dirname, resolve } from 'node:path'
import { buildScen } from '../../src/utils/dataset.js'
import { setTimeBase } from '../../src/utils/time.js'
import { candidateCosts, situationFromScenario } from '../../src/utils/precedentSituation.js'
import { searchPrecedents } from '../../src/utils/precedent.js'

const [corpusPath, indexPath, browserPath] = process.argv.slice(2)
if (!browserPath) throw new Error('Usage: node verify_precedent_situation.mjs CORPUS FULL_INDEX BROWSER_INDEX')
const read = (path) => JSON.parse(readFileSync(path, 'utf8'))
const corpus = read(corpusPath), full = read(indexPath), browser = read(browserPath)
assert.equal(full.formatVersion, 2)
assert.deepEqual(browser.cases, full.cases.filter((c) => c.partition === 'development'))
const checks = [], queries = []
let complete = 0, mappedDisplaySubstitutions = 0
for (const row of corpus.cases) {
  const card = full.cases.find((c) => c.caseId === row.case_id)
  assert.ok(card)
  const snapshot = read(resolve(dirname(corpusPath), row.snapshot))
  const request = snapshot.candidates[0].request
  setTimeBase(request.start)
  const scen = buildScen({ request, days: request.params?.horizon?.days ?? 3 })
  assert.deepEqual(card.situation, situationFromScenario(scen))
  assert.equal(card.candidates.length, 3)
  for (const candidate of card.candidates) {
    const displayed = snapshot.displayed?.find((d) => d.slot === candidate.slot)
    const source = displayed ? snapshot.candidates.find((c) => c.schedule_id === displayed.schedule_id
      && c.preset.id === displayed.source_preset_id) : snapshot.candidates.find((c) => c.slot === candidate.slot)
    assert.equal(candidate.scheduleId, source.schedule_id ?? null)
    assert.equal(candidate.appliedPreset, source.request?.request_id ?? source.preset?.id ?? null)
    assert.equal(candidate.expectedDemurrageCents, source.response?.plan?.total_cents ?? null)
    assert.equal(candidate.risks.length, source.risks?.risks?.length ?? 0)
    if (candidate.slot !== source.slot) mappedDisplaySubstitutions++
  }
  assert.deepEqual(card.candidates, candidateCosts(card.candidates))
  if (card.selected) {
    const selected = card.candidates.find((c) => c.slot === card.selected.slot)
    assert.equal(selected.scheduleId, card.selected.schedule_id)
    assert.equal(selected.expectedDemurrageCents, card.selected.expected_demurrage_cents)
  }
  if (card.candidateSetComplete) complete++
  const query = { mode: 'simulation', retrieval: 'situation', asOf: card.asOf,
    caseId: card.caseId, caseGroupId: card.caseGroupId, situation: card.situation,
    diagnosisOnly: !card.candidateSetComplete, capabilities: {} }
  const result = searchPrecedents(browser, query)
  assert.ok(result.matches.length <= 3)
  assert.equal(new Set(result.matches.map((c) => c.caseGroupId)).size, result.matches.length)
  for (const match of result.matches) {
    assert.equal(match.partition, 'development')
    assert.notEqual(match.caseGroupId, card.caseGroupId)
    assert.ok(Date.parse(match.observableBy) <= Date.parse(card.asOf))
    assert.ok(match.common.length && match.comparedFamilies >= 2)
    if (!card.candidateSetComplete) {
      assert.equal(match.intent, 'diagnosis')
      assert.equal(match.referenceAllowed, false)
    }
  }
  const changed = { ...browser, cases: browser.cases.map((c) => ({ ...c,
    selected: c.selected ? { ...c.selected, slot: 'C', expected_demurrage_cents: 1 } : null,
    candidates: c.candidates.map((x) => ({ ...x, expectedDemurrageCents: 999999999 })) })) }
  assert.deepEqual(searchPrecedents(changed, query).matches.map((c) => [c.caseId, c.score]), result.matches.map((c) => [c.caseId, c.score]))
  queries.push({ caseId: card.caseId, partition: card.partition, status: result.status,
    matches: result.matches.map((c) => c.caseId) })
}
checks.push('All displayed slots, actual presets, costs and risks match the audited snapshots')
checks.push('Selected costs match the displayed selection, including A/B tie substitution')
checks.push('Whole-situation retrieval excludes future/evaluation/current groups and caps results at three')
checks.push('Cost and historical selection changes do not affect any query ranking')
checks.push('Missing candidates are diagnosis-only and never become selection references')
console.log(JSON.stringify({ windows: corpus.cases.length, complete, mappedDisplaySubstitutions,
  developmentCases: browser.cases.length, checks, queries }, null, 2))
