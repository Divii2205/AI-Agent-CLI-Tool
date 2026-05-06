# CLAUDE.md

This file provides guidance to Claude Code (claude.ai/code) when working with code in this repository.

## Project status

This repo currently contains only `Assignment 02.md` — the spec. No `package.json`, source code, or build pipeline exists yet. Treat the assignment file as the authoritative spec; the inline JavaScript in that file is the **reference implementation** for the agent loop, not finished code to copy.

## What's being built

A conversational CLI agent (Node.js) that:

1. Reads a natural-language instruction from the terminal.
2. Calls an LLM (OpenAI) which reasons in a structured **JSON-per-step** loop, one step at a time.
3. Executes tools the LLM asks for (file creation, etc.) and feeds results back as observations.
4. Loops until the LLM emits an `OUTPUT` step.

The end-to-end demo case the assignment grades on: a prompt like *"clone the Scaler website"* must produce a folder with working `index.html` / `style.css` / `script.js` containing **Header, Hero Section, Footer** that visually resemble scaler.com when opened in a browser.

## The agent loop (non-negotiable contract)

The model **must** reply with a single JSON object per turn:

```json
{ "step": "START | THINK | TOOL | OBSERVE | OUTPUT", "content": "string", "tool_name": "string", "tool_args": "string" }
```

- `START` — restating the task.
- `THINK` — multiple of these are expected before any tool call or output. The "Agent Loop & Reasoning" grading criterion (2 marks) explicitly rewards visible multi-step reasoning. Do not collapse THINK steps.
- `TOOL` — names a tool and its args; the host runs it and pushes back an `OBSERVE`.
- `OBSERVE` — injected by the host (role: `developer`), never produced by the model.
- `OUTPUT` — terminates the loop.

The host appends every assistant turn AND every observation to the message history before the next call. Statelessness across runs is fine; statelessness within a run is **not** — the model needs the whole transcript.

## Stack

The reference code uses:
- ESM Node (`import` syntax, `"dotenv/config"` side-effect import)
- `openai` SDK with `gpt-4.1-mini`
- `axios` for HTTP
- `child_process.exec` for shell

Match this stack unless there's a reason to deviate. `OPENAI_API_KEY` lives in `.env`, which must be gitignored before the repo goes public.

## Platform note (important — the sample disagrees with reality)

The sample's `executeCommand` tool description says *"executes lunix / unix command"*, but the dev machine is **Windows 11 + PowerShell**. Shelling out to unix commands like `mkdir -p` or `touch` will fail or behave differently. Two options:

1. **Preferred:** replace `executeCommand` with scoped file-IO tools (`createDirectory`, `writeFile`, `readFile`, `listDirectory`) backed by `node:fs/promises`. Cross-platform, safer to demo, easier for the model to reason about.
2. If you keep a shell tool, route it through PowerShell and constrain the prompt to PowerShell syntax.

## Hardening the reference code before relying on it

The sample in `Assignment 02.md` has known weak spots that will bite during a live demo:

- `JSON.parse(content)` is unguarded — a single malformed token from the model crashes the whole run. Wrap in try/catch and feed the parse error back as an `OBSERVE` so the model can self-correct.
- `executeCommand`'s callback returns `error` from inside the Promise executor (does not reject) and only resolves with `cmd` (not stdout). Whatever replaces this tool should reject on error and resolve with actual output.
- The `while (true)` loop has no iteration cap. Add one (e.g., 25–40) so a stuck model can't burn tokens forever.
- The user prompt is hardcoded inside `main()`. For a *conversational* CLI (the assignment's word), wire `readline` / `node:readline/promises` so the user can type prompts interactively.

## Submission constraints (shapes what "done" means)

Marking scheme — 10 points total:

| Criterion | Marks |
|---|---|
| GitHub Repository (public) | 2 |
| YouTube Demo Video (2–3 min, public/unlisted) | 2 |
| Agent Loop & Reasoning | 2 |
| Quality of Cloned Website | 2 |
| Code Quality & Documentation | 2 |

Both submissions (GitHub link **and** YouTube link) are required — missing either disqualifies the submission. The video should show the CLI running live and the generated site opening in a browser, so the agent's terminal output (the `THINK` / `TOOL` / `OBSERVE` steps) needs to be readable on camera, not just dumped raw `console.log`.
