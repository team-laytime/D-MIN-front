// Runs only against the isolated synthetic server in startup.mjs.
export async function smoke(b, output, mode) {
  const nav = label => b.evaluate(`[...document.querySelectorAll('.rail-item')].find(b=>b.textContent.includes(${JSON.stringify(label)})).click()`)
  const check = async (condition, message) => { if (!await b.evaluate(condition)) throw Error(message) }
  const result = []
  await b.evaluate("document.querySelectorAll('.cmp-report thead .cmp-col')[1].click()")
  await b.waitFor("document.querySelector('[data-tour=order] .panel-title')?.textContent.includes('후보 B')")
  result.push('candidate B selection updates Gantt')
  await b.evaluate("document.querySelector('.cmp-dem tbody tr').click()")
  result.push('demurrage row focuses vessel')
  await nav('계획 조건')
  await b.waitFor("!!document.querySelector('.plan-input')")
  await b.input('input[type=datetime-local]', '2025-11-09T06:00')
  await b.evaluate('window.recalcClick=performance.now()')
  await b.click('다시 계산')
  await nav('후보 비교·확정')
  await b.waitFor("document.querySelectorAll('.cmp-report .cmp-money').length===3 && !document.querySelector('.cmp-status') && performance.getEntriesByType('resource').some(x=>x.name.endsWith('/events')&&x.startTime>window.recalcClick)")
  result.push('recalculate via POST /runs and SSE returns A/B/C')
  await nav('운영 현황')
  await b.waitFor("!!document.querySelector('.home-map-vessel')")
  await b.click('표')
  await b.waitFor("document.querySelectorAll('.home-sched-table tbody tr').length===24")
  await b.screenshot(`${output}/${mode}-home.png`)
  await b.click('기준 시각 고르기')
  await b.evaluate("document.querySelectorAll('.scen-pop-item')[1].click()")
  await b.waitFor("document.querySelector('.scen-trigger')?.textContent.includes('2025/11/10') && !!document.querySelector('.home-map-vessel')")
  result.push('scenario switch reloads map and schedule')
  await nav('후보 비교·확정')
  await b.waitFor("document.querySelectorAll('.cmp-report .cmp-money').length===3")
  await b.screenshot(`${output}/${mode}-compare.png`)
  await check("document.querySelectorAll('.cmp-report tbody .cmp-money').length===3", 'Missing candidate totals')
  return result
}
