# anyrouter-workflow

[![License: MIT](https://img.shields.io/badge/license-MIT-blue.svg)](LICENSE)

A small starter for multi-step AI workflows on
[AnyRouter](https://anyrouter.dev/?utm_source=github&utm_medium=readme&utm_campaign=anyrouter-workflow). Each step is a prompt, an optional model and
a name. Steps run in order, and each one sees the previous answer, so a
classify-then-draft pipeline is a few lines.

The only valid AnyRouter domain is `https://anyrouter.dev` (short link
`https://anyr.dev` for social posts). Any other domain using the AnyRouter name
is not affiliated with this project, and the client refuses one.

## Example: support replies

Sorts each message, then drafts the answer. Nothing is sent: a person reads the draft.

```bash
export ANYROUTER_API_KEY=sk-ar-v1-...
node examples/support-replies.mjs "Payouts have been failing for 3 days."
```

## Use

```bash
npm install
export ANYROUTER_API_KEY=sk-ar-v1-...
node your-script.mjs
```

```js
import { runWorkflow } from "anyrouter-workflow"

const { steps, usage } = await runWorkflow({
  input: "Help! My payouts have been failing for 3 days.",
  steps: [
    { name: "classify", prompt: "Classify this as urgent or not: {input}" },
    { name: "draft", prompt: "Write a short support reply for: {previous}" },
  ],
})

console.log(steps.map((s) => `${s.name}: ${s.output}`).join("\n"))
```

`{input}` is replaced with the workflow input and `{previous}` with the previous
step's answer. A step can pin a model with `model`, otherwise it uses
`anyrouter/auto`, which routes to a capable model.

For structured answers, send state and typed questions through the
[Decisions API](https://anyrouter.dev/docs/api-reference/systemone?utm_source=github&utm_medium=readme&utm_campaign=anyrouter-workflow) instead of a
chat prompt. See the
[decisions app](https://github.com/AnyRouterHQ/anyrouter-decisions-app) for a
working example.

## Test

```bash
npm test
```

The tests stub `fetch`, then assert the calls go to
`https://anyrouter.dev/api/v1/chat/completions`, that steps run in order and feed
forward, and that a look-alike base URL is refused.

## Notes

- Free models cost no credits and have request limits;
  see the [current free limits](https://anyrouter.dev/docs/features/free-tier?utm_source=github&utm_medium=readme&utm_campaign=anyrouter-workflow).
- Bring-your-own-key routes through your own provider keys at `$0` markup.
- AnyRouter retries a failed upstream automatically, so a step does not need its
  own retry loop.
