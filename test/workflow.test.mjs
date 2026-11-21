import { test } from "node:test"
import assert from "node:assert/strict"
import { readFileSync } from "node:fs"
import {
  OFFICIAL_BASE_URL,
  findLookAlikes,
  assertOfficialBaseUrl,
  runWorkflow,
} from "../src/workflow.mjs"

test("the starter targets the official AnyRouter API root", () => {
  assert.equal(OFFICIAL_BASE_URL, "https://anyrouter.dev/api/v1")
  assert.equal(assertOfficialBaseUrl(), OFFICIAL_BASE_URL)
})

test("a look-alike base URL is refused", () => {
  assert.throws(() => assertOfficialBaseUrl("https://anyrouter.top/api/v1"), /non-official/)
})

test("steps run in order and feed the previous answer forward", async () => {
  const calls = []
  const original = globalThis.fetch
  globalThis.fetch = async (url, init) => {
    const body = JSON.parse(init.body)
    calls.push({ url: String(url), model: body.model, prompt: body.messages[0].content })
    const text = body.messages[0].content.includes("classify") ? "urgent" : "draft for urgent"
    return {
      ok: true,
      json: async () => ({
        choices: [{ message: { content: text } }],
        usage: { prompt_tokens: 10, completion_tokens: 5 },
      }),
    }
  }
  try {
    const result = await runWorkflow({
      input: "payouts are failing",
      steps: [
        { name: "classify", prompt: "classify: {input}" },
        { name: "draft", prompt: "draft for {previous}", model: "openai/gpt-6-luna" },
      ],
    })
    assert.deepEqual(result.steps, [
      { name: "classify", output: "urgent" },
      { name: "draft", output: "draft for urgent" },
    ])
    assert.deepEqual(result.usage, { input_tokens: 20, output_tokens: 10 })
    assert.equal(calls[0].url, `${OFFICIAL_BASE_URL}/chat/completions`)
    assert.equal(calls[0].model, "anyrouter/auto")
    assert.equal(calls[1].model, "openai/gpt-6-luna")
  } finally {
    globalThis.fetch = original
  }
})

test("an empty step list is rejected before any request", async () => {
  await assert.rejects(() => runWorkflow({ steps: [] }), /non-empty array/)
})

test("the source never names a look-alike domain", () => {
  for (const file of ["src/workflow.mjs", "README.md", "package.json"]) {
    const text = readFileSync(new URL(`../${file}`, import.meta.url), "utf8")
    assert.deepEqual(findLookAlikes(text), [], `${file} mentions a look-alike domain`)
  }
})
