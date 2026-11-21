import { LOOK_ALIKE_HOSTS, OFFICIAL_BASE_URL } from "./config.mjs"

export { OFFICIAL_BASE_URL } from "./config.mjs"

export function findLookAlikes(text) {
  return LOOK_ALIKE_HOSTS.filter((host) => String(text).includes(host))
}

/** Throw unless the endpoint is the official AnyRouter API root. */
export function assertOfficialBaseUrl(baseUrl = OFFICIAL_BASE_URL) {
  if (baseUrl !== OFFICIAL_BASE_URL) {
    throw new Error(`refusing a non-official AnyRouter base URL: ${baseUrl}`)
  }
  const hits = findLookAlikes(baseUrl)
  if (hits.length > 0) {
    throw new Error(`non-official domain in base URL: ${hits.join(", ")}`)
  }
  return baseUrl
}

async function chat({ model, prompt, apiKey, signal }) {
  const response = await fetch(`${OFFICIAL_BASE_URL}/chat/completions`, {
    method: "POST",
    headers: {
      "content-type": "application/json",
      ...(apiKey ? { authorization: `Bearer ${apiKey}` } : {}),
    },
    body: JSON.stringify({
      model,
      messages: [{ role: "user", content: prompt }],
      stream: false,
    }),
    signal,
  })
  if (!response.ok) {
    throw new Error(`AnyRouter chat failed: HTTP ${response.status}`)
  }
  const body = await response.json()
  const text = body?.choices?.[0]?.message?.content
  if (typeof text !== "string") {
    throw new Error("AnyRouter returned no message content")
  }
  const usage = body?.usage ?? {}
  return {
    text,
    usage: {
      input_tokens: Number(usage.prompt_tokens ?? 0),
      output_tokens: Number(usage.completion_tokens ?? 0),
    },
  }
}

/**
 * Run an ordered list of steps, each feeding the next.
 *
 * Data shape: `{ steps, input, apiKey, signal }` in, `{ steps, usage }` out.
 * A step is `{ name, prompt, model? }`. The prompt may contain `{input}` and
 * `{previous}`, replaced before the call. The default model is `anyrouter/auto`.
 */
export async function runWorkflow({
  steps,
  input = "",
  apiKey = process.env.ANYROUTER_API_KEY ?? "",
  signal,
}) {
  assertOfficialBaseUrl()
  if (!Array.isArray(steps) || steps.length === 0) {
    throw new Error("steps must be a non-empty array")
  }
  const results = []
  let previous = ""
  const usage = { input_tokens: 0, output_tokens: 0 }
  for (const step of steps) {
    if (!step || typeof step.name !== "string" || typeof step.prompt !== "string") {
      throw new Error("each step needs a name and a prompt")
    }
    const prompt = step.prompt.replaceAll("{input}", input).replaceAll("{previous}", previous)
    const reply = await chat({ model: step.model ?? "anyrouter/auto", prompt, apiKey, signal })
    usage.input_tokens += reply.usage.input_tokens
    usage.output_tokens += reply.usage.output_tokens
    results.push({ name: step.name, output: reply.text })
    previous = reply.text
  }
  return { steps: results, usage }
}
