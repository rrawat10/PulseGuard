# Reproducible validation

Baseline latest main was `8f8ea6323abb33fdc9835cc0890d8ffda23d2d7e`, identical to the supplied audit commit. Initial frontend production build and TypeScript check passed after redirecting npm cache into writable workspace. Baseline ESLint reported20errors/8warnings. No baseline test suite existed. Current lint has0errors/8existing Fast Refresh warnings; no lint rule was weakened. Large frontend bundle warning remains.

## Commands actually executed

- `npm ci --cache /workspace/.npm`; `npm run typecheck`; `npm run lint`; `npm run build`: passed. Node24.22.3 in Cloud; CI pins22.14.0.
- `DENO_DIR=/workspace/.deno DENO_TLS_CA_STORE=system /workspace/bin/deno-runtime/bin/deno test --allow-env --allow-read tests/`:29passed at the final checkpoint. This includes10DSP cases, protocol5, calibration5, model validation2, real-handler mocked-HTTP integration1 and six inert endpoint cases. TLS verification uses the Cloud system trust store; it was never disabled.
- `deno check supabase/functions/*/index.ts`: passed at checkpoint; rerun after code changes.
- `PG_TEST_CONTAINER=pulseguard-test-db bash scripts/test-database.sh`: every migration applied and assertions passed on PostgreSQL15.8 in fresh isolated databases. Tests exercise uniqueness, out-of-order arrival, conflicting retries, leases, committed results, RLS and privileged access denial. Final run after calibration/rolling-window/model-retry changes passed. Supabase auth roles are represented by a fixture, not a hosted Auth/Realtime stack.
- `pio run -d firmware`: serial/cloud/replay compiled with PlatformIO6.1.18, espressif32 6.9.0, Arduino2.0.17. Final measured sizes are in FIRMWARE_SETUP.md. Timing helper: `g++ -std=c++17 firmware/tests/timing.cpp -o work/timing && work/timing`. Buffer model: `python firmware/tests/buffer_model.py`. Both passed24simulatedhours; no physical timing claim.
- `python scripts/benchmark-dsp.py`: full MIT-BIH103/105 native360Hz annotations; actual metrics in DSP_BENCHMARK.json. Install `pip install -r scripts/benchmark-requirements.txt` first. Network access is required to PhysioNet; Deno is required via npx. Original Cloud fixture dependencies were task-local and later removed to recover space.
- `deno run --allow-read scripts/benchmark-samples.ts`: all five PTB-XL samples analyzed. One drift gate withholds BPM, as documented.
- `node --experimental-transform-types scripts/browser-review.mjs`: actual headless Chromium at desktop1440×1000/mobile390×844 against a local Vite server and intercepted development Supabase requests. See FRONTEND_REVIEW.md for cases/limits. Install Playwright1.51.1 and Chromium, set CHROMIUM_PATH if needed. For Cloud set writable TMPDIR/XDG_CONFIG_HOME. Script assumes fake URL http://127.0.0.1:54321 and server http://127.0.0.1:3000. These must not point at production.
- `node scripts/secret-scan.mjs`: tracked-source bounded secret scan; no history rewriting.

## Integration boundary

`tests/integration_test.ts` imports actual Edge handlers, SDK, shared DSP and model client. Deterministic HTTP interception supplies auth, database REST/RPC and a77-score model; the raw PTB-XL fixture passes through registration → authenticated replay → ingestion → DSP → model → persisted result. Independent SQL tests exercise real transactions/RLS. Browser automation separately checks rendering. These combined tests do **not** constitute a single hosted Supabase/Realtime end-to-end run. Use `scripts/replay.ts` on isolated localhost Supabase to perform that deployment acceptance test; prepare a replay session and set PG_DEV_FUNCTIONS_URL, PG_DEVICE_ID, PG_SESSION_ID, PG_DEVICE_SECRET, then `deno run --allow-env --allow-read --allow-net scripts/replay.ts sample-data/ptbxl-00038-lead-I.csv`.

No real inference reliability, device timing, ADC voltage, Wi-Fi throughput, electrical safety, power consumption or notification delivery is established by mocks. No real messages were sent. Docker initially exhausted storage; task-only containers/caches were cleaned and actual SQL validation subsequently passed. No production infrastructure was changed.

Optional hosted-model smoke check passed once (77scores,31.5seconds); MODEL_EVALUATION.md records the actual top score and the strict limits of this observation.

The final PostgreSQL assertion pass also covers two-second overlapping job stride, preserving BPM before a model retry, lease-protected upsert on retry completion, and revoked-device rejection. Final recovery regression verifies stable historical loss counters allow clean contiguous windows while new counter changes still reject a window. The preflight command was run without local credentials and correctly reported missing configuration/tools on PATH without exposing values; task-local compiler/runtime paths were used for actual checks.
