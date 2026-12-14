# Revised scope status and engineering handoff

This inventory follows the mandatory scope revision, which supersedes voice and emergency-automation requirements in the original request. Nothing was deployed into production; no external SMS/email was sent. NOTICE.md, sample recordings and historical migrations remain intact.

| Requirement group | Status | Evidence / remaining boundary |
|---|---|---|
| Repository/tree/history/data-path audit | Implemented and tested | Baseline8f8ea63; legacy active/unused paths recorded in SECURITY_REVIEW/ARCHITECTURE; baseline build/type passed, lint20errors |
| Canonical modular firmware, serial/cloud/replay | Implemented but not physically verified | All three pinned builds; root sketch prevents accidental flashing |
| 500Hz periodic ADC1, separate network task | Implemented but not physically verified | esp_timer task notification; no catch-up ADC;24h host timing model; real jitter/ADC/Wi-Fi pending |
| Bounded buffers/retries/diagnostics/TLS | Implemented but not physically verified | Eight queued chunks+retained transport; explicit drops, CA verification, NTP/backoff; real TLS heap/watchdog pending |
| Lead-off/voltage/module characterization | Implemented but not physically verified | Raw flags, ADC calibration helper, measured LUT/gain conversion; exact off-body acceptance procedure; actual instruments required |
| Secure device provisioning/session ownership | Implemented and tested | Once-only secret, SHA256 digest, revocation, owner JWT, SQL FK/RLS tests; hosted configuration pending |
| Versioned packets/idempotency/continuity | Implemented and tested | Shared validation, actual transaction tests; immutable retries and explicit invalid windows |
| Durable rolling DSP/ML jobs | Implemented and tested | Atomic window queue, leases/retries, two-second stride/ten-secondML; scheduler must be configured externally |
| Supabase Realtime/recovery | Implemented but blocked by external configuration | Publication+owner policies+browser reconnect/polling; hosted gateway/Realtime not exercised |
| Butterworth/QRS/RR/BPM/quality | Implemented and tested | Synthetic/inverted/noisy/irregular/chunk cases, MITBIH103/105 comparison, all five PTBXL; no clinical validation |
| Exact canonical Pan–Tompkins/searchback/T-wave stage | Not implemented | Deliberately named inspired detector; empirically benchmarked simpler algorithm, limitations explicit |
| General-purpose display/baseline filters | Partially implemented | QRS bandpass suppresses baseline for measurement; raw display preserves morphology. No separately validated diagnostic/ST filter or optional50Hz notch; existing tests do not justify adding a morphology-altering stage |
| Shared77-score model client | Implemented and tested | Raw input only, strict response/argmax validation, timeouts and no forced-normal logic; real provider availability is external |
| Model provenance/training evaluation | Implemented investigation; externally blocked | Architecture/normalization verified;88/77mismatch, training units/splits/metrics/rights unresolved. No invented classification metrics |
| Hardware ML | Blocked by unresolved external provenance | Even measured amplitude calibration does not establish model training units; fail closed |
| Two frontend modes/recordings/replay | Implemented and tested | Preserved five examples/uploads, raw/filtered canvas, Rmarkers/RR, explicit replay, mobile/desktop mocked browser checks |
| Live-device browser-to-hosted-stack acceptance | Not verified | Actual firmware compiled, handlers/SQL/browser independently tested; full deployed Supabase/physical device test still required |
| Dashboard/reports/source separation/CSV | Implemented and tested | Valid hardware-only bounded personal summaries; separate replay/upload history and source/window/quality exports |
| Voice removal | Implemented and tested | No live speech/provider/UI path; historical audio table/types retained without destructive migration |
| Emergency automation/email/SMS | Explicitly deferred | HTTP410 tombstones, no provider code; contacts and direct calls preserved. Admin must retire old deployments |
| CI/preflight/deployment docs | Implemented and locally tested components | Workflow checks build/lint/types/Deno/SQL/firmware/scanning; hosted CI execution depends on PR |
| Independent review | Implemented | Embedded, DSP/model, security, backend/tests, frontend reviewers; confirmed critical/high legacy defects removed |

## Important limitations

- Firmware mode2 is explicitly synthetic; the development replay client supplies actual PTB-XL packets through the same ingestion endpoint. Arbitrary recorded files are not loaded into MCU flash.
- Host timing/buffer tests model policy, not real ESP32 acquisition. Firmware serializer/FreeRTOS fault-injection coverage is incomplete. Physical pin behavior, module SDN, ADC nonlinear calibration and safe electrical isolation require bench acceptance.
- Cumulative missed/overflow counter changes invalidate affected windows; later contiguous windows can recover when totals stabilize. A reboot requires a fresh session; indefinite retry of permanent4xx needs operator intervention. There is no flash-backed offline queue.
- Results use overlapping10-second windows; personal statistics are bounded window summaries, not independent beat counts or complete daily population averages. Detector warm-up/whole-window initialization differs from canonical streaming Pan–Tompkins.
- Missing chunks remain visibly incomplete; there is no automatic late-packet abandonment or long-term retention service. Operator-controlled retention is documented.
- Published hosted model may be unavailable or change without a versioned API.77scores are experimental sigmoid outputs; single-lead findings cannot reliably diagnose all77classes.
- Browser mock tests, handler mockHTTP tests and actual SQL tests are separate. Full hosted gateway/Realtime replay acceptance remains pending. No hardware or production secrets were available.

## Pull request

Suggested title: **Implement real-time ECG acquisition, DSP and secure streaming; remove voice and defer alerts**.

Review the additive monitoring migration and server-secret boundaries first, then firmware/toolchain and protocol, DSP benchmark evidence, frontend state/source isolation, and deployment scheduling. Apply only to isolated development infrastructure initially. Do not merge/deploy automatically. See QUICKSTART.md and SUPABASE_DEPLOYMENT.md for exact setup order.
