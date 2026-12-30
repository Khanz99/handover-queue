# Handover Queue

**Turn messy text into a reviewable action queue, with a local language model.**

This mini project is based on an everyday problem: when juggling university work, studies and a home lab, decisions and follow-ups are scattered across notes. The app uses an LLM to identify possible actions, then lets the person correct them before anything is saved.

![Queue populated by the actual local Qwen model](docs/live-qwen.png)

## Quick start

- Node.js 20+ (tested on Node 24).
- Install [Ollama](https://ollama.com/download) on your own computer. No paid key or hosted database needed.
- Run in a terminal:

```sh
ollama pull qwen2.5:1.5b
ollama serve  # only if Ollama is not already running
```

Open another terminal at the repository root:

```sh
npm test
npm start
```

Open http://127.0.0.1:3000. Select **Use sample**, then **Extract action items**. Wait for the model, check the suggestions, edit/deselect/add a missed action and **Save selected actions**. Process more notes under another project, mark a task done and reload. Use Export JSON to back up the queue.

There are no npm runtime dependencies. To choose a larger local model, set the environment variable `MODEL_NAME` to a model already pulled in Ollama. Example: `MODEL_NAME=qwen2.5:3b npm start` (macOS/Linux), or in PowerShell, `$env:MODEL_NAME="qwen2.5:3b"; npm start`. If the model is not running, the app shows an error rather than pretending to extract anything.

### Alternative runtime used in verification

The same app also supports llama.cpp's local OpenAI-compatible API; the real model test ran with Qwen2.5-1.5B-Instruct Q4_K_M on this runtime. Start a local [llama.cpp server](https://github.com/ggml-org/llama.cpp) with a compatible GGUF (the tested [Qwen model](https://huggingface.co/Qwen/Qwen2.5-1.5B-Instruct-GGUF)), listening on 127.0.0.1:8099. For example:

```sh
llama-server -m /path/to/model.gguf --host 127.0.0.1 --port 8099 --ctx-size 4096
MODEL_PROVIDER=llamacpp MODEL_URL=http://127.0.0.1:8099 MODEL_NAME=qwen2.5-1.5b-instruct npm start
```

The default Ollama integration uses its documented structured JSON output interface, and its request construction is unit-tested. The actual model execution here was through llama.cpp, not a live Ollama server. See [Ollama structured outputs](https://docs.ollama.com/capabilities/structured-outputs).

## Design and trade-offs

```text
Browser capture form
        | POST /api/extract
Node HTTP server (loopback only)
        | structured JSON request
Local LLM (Ollama or llama.cpp)
        | summary + evidence + potential owner and date
Evidence validation / conservative rules
        | editable candidates; no automatic save
Human review
        | selected tasks
Browser localStorage (persistent queue)
```

- A simple Node backend and HTML/CSS/JS UI keep the setup small. No framework, login, Supabase, database migration or cloud-hosted secrets. A database is a good future step for multi-device sync.
- The model selects actions and returns supporting quotes. The server checks quotes against the submitted note, clears unsupported owners or deadlines, and uses the source quote as the default task title. A narrow explicit-name rule recovers a missed "Name will …" owner. Narrow guards flag obvious completed or tentative statements; these are not a general semantic verifier.
- A human can correct/deselect candidates and add missing tasks; explicit dates sort automatically, ambiguous dates remain visibly unscheduled until reviewed. Priorities are human-set, not invented by the LLM.
- Local storage keeps tasks across note sessions and reloads; exact duplicates are skipped. Users can filter/search, edit, complete/reopen, delete and export/import records.
- The app binds only to loopback; the configured model URL must also be loopback. No third-party AI calls. Do not expose either local server to the internet. Browser storage is not encrypted and contains task snippets; use non-sensitive notes and export backups. Model/runtime logs can still contain inputs depending on configuration.

## Testing and a real AI error

Three synthetic test notes with expected actions are in [samples/notes.json](samples/notes.json). Every sample is fictional.

1. **Actual initial model run:** [model-initial.json](samples/model-initial.json) shows the small Qwen model attached “Send review link” to the quote about Lebo checking filters, and omitted the second action. It also returned “next” as a deadline and omitted Asha's name. That is why the agent output is not trusted as a finished task.
2. **Prompt retest:** [model-retest.json](samples/model-retest.json) shows that a small example and sentence-by-sentence instruction recovered the two actions in the first note and the explicit owner/date in the third. It still suggested completed and hypothetical statements in the second note, and omitted Lebo as owner.
3. **Postprocess fix:** source-derived titles, literal name recovery, deadline checks, and very narrow tentative/completed guards. Replaying the captured model outputs through the final validator ([model-guard-replay.json](samples/model-guard-replay.json)) gave the expected task count, owner and due date for all three examples. The replay is not a new model run; summaries and more complex language remain imperfect. The UI allows correction.
4. **Unit/API checks:** `npm test` covers shape/errors, evidence, unsupported metadata, duplicate suggestions, actual failure regressions, loopback-only requests and the HTTP endpoint.
5. **Browser checks:** deterministic synthetic fixtures tested through three note sessions, four saved tasks, priority, mark done, reload, edit, filters and no horizontal overflow at 390px. See `test/browser_qa.py` and `test/ui-server.js`. [Fixture screenshot](docs/queue.png) is separate from the real-model screenshot.
6. **Live end-to-end check:** real Chromium -> Node HTTP -> local Qwen -> review -> save -> reload passed on sample 1 after validation changes. The named task had Lebo and 2027-01-06, the unnamed task had neither; two tasks persisted. Screenshot at the top is from this real-model test.

To repeat the model check after you start the local model (set the same provider/model env as above):

```sh
npm run test:live
node scripts/replay.js
```

Inspect the outputs against the expected fields rather than treating parseable JSON as proof of correctness.

Optional browser QA: install Python Playwright and a Chromium runtime, start `node test/ui-server.js`, and run `python test/browser_qa.py` (set `CHROMIUM_PATH` if using an existing binary). The fixture server is intentionally separate from the real application.

## AI assistance and next steps

This prototype was produced with substantial AI coding assistance (ChatGPT/Boards drafted the implementation and automated tests, ran the local model and inspected failures, then revised validation based on the evidence). The project scope grows out of the applicant's prior local-AI home-lab work. No claim is made that the applicant wrote this code unassisted. Candidate review and technical walkthrough should happen before submission; the applicant should be able to explain the choices, reproduce the tests and adjust the implementation.

With more time: test a stronger local model across longer/noisier notes; improve handling of relative and corrected dates with an explicitly chosen reference date; add a source-selection aid for missed actions and check persistence across devices. Useful next regression: notes containing a deliberate prompt-injection-like instruction and notes with multilingual date phrasing.
