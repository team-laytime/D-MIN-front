// 최적화 에이전트의 LLM 호출. OpenAI Responses API를 store: false로 부르고, 도구 호출을 이 서버에서 실행한다.
// 키·모델은 서버 환경변수(OPENAI_API_KEY, OPENAI_MODEL)에서만 읽는다. 결과는 JSON 스키마로 받는다.
const ENDPOINT = 'https://api.openai.com/v1/responses'
const NO_ARGS = { type: 'object', properties: {}, required: [], additionalProperties: false }

export const llmModel = () => process.env.OPENAI_MODEL || 'gpt-6.2-sol'
export const llmAvailable = () => Boolean(process.env.OPENAI_API_KEY)

function outputText(body) {
  const parts = body.output.filter(item => item.type === 'message').flatMap(item => item.content)
  const refusal = parts.find(part => part.type === 'refusal')
  if (refusal) throw Error('모델이 답변을 거절했습니다.')
  return parts.filter(part => part.type === 'output_text').map(part => part.text).join('')
}

/**
 * 도구를 고르고 실행하는 짧은 루프. tools: { name: { description, parameters?, run(args) } }.
 * 반환 { output, calls, model, ms }. 시간 초과·턴 초과·형식 오류는 예외로 알린다.
 */
export async function runAgent({ instructions, task, tools, schema, maxTurns = 6, deadlineMs = 30_000, signal }) {
  const started = Date.now()
  const model = llmModel()
  const deadline = AbortSignal.timeout(deadlineMs)
  const abort = signal ? AbortSignal.any([signal, deadline]) : deadline
  const definitions = Object.entries(tools).map(([name, tool]) => ({
    type: 'function', name, description: tool.description, strict: true, parameters: tool.parameters ?? NO_ARGS,
  }))
  const input = [{ role: 'user', content: task }]
  const calls = []
  try {
    for (let turn = 0; turn < maxTurns; turn++) {
      const res = await fetch(ENDPOINT, {
        method: 'POST', signal: abort,
        headers: { Authorization: `Bearer ${process.env.OPENAI_API_KEY}`, 'Content-Type': 'application/json' },
        body: JSON.stringify({
          model, store: false, reasoning: { effort: 'low' }, instructions, input, tools: definitions,
          text: { format: { type: 'json_schema', name: 'result', strict: true, schema } },
        }),
      })
      const body = await res.json().catch(() => null)
      if (!res.ok) throw Error(`LLM 오류 ${res.status}${body?.error?.code ? ` (${body.error.code})` : ''}`)
      // store: false이므로 추론 항목(encrypted_content 포함)까지 그대로 다음 요청에 다시 보낸다.
      input.push(...body.output)
      const pending = body.output.filter(item => item.type === 'function_call')
      if (!pending.length) return { output: JSON.parse(outputText(body)), calls, model, ms: Date.now() - started }
      for (const call of pending) {
        const tool = tools[call.name]
        let output
        try { output = tool ? await tool.run(JSON.parse(call.arguments || '{}')) : { error: '없는 도구입니다.' } }
        catch (e) { output = { error: e.message } }
        calls.push(call.name)
        input.push({ type: 'function_call_output', call_id: call.call_id, output: JSON.stringify(output) })
      }
    }
  } catch (e) {
    signal?.throwIfAborted()
    if (deadline.aborted) throw Error(`LLM 응답이 ${deadlineMs / 1000}초를 넘었습니다.`)
    throw e
  }
  throw Error(`도구 호출 ${maxTurns}회 안에 판단을 마치지 못했습니다.`)
}
