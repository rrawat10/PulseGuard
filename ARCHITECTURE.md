# PulseGuard architecture

PulseGuard is a single-lead ECG research prototype using React/TypeScript/Vite, Supabase Auth/Postgres/Edge Functions/Realtime, an ESP32-WROOM-32 and AD8232, and the existing hosted 77-output ECG model. It is not clinically validated. The current scope includes acquisition, reproducible signal processing, recording analysis and owner-scoped monitoring. Contacts are not automatically notified; direct call links remain available.

## Acquisition

The canonical implementation is in `firmware/PulseGuard`. ADC1 GPIO36 acquires AD8232 output, while GPIO34/GPIO35 preserve lead-off state. Periodic timing and a dedicated acquisition task are separated from network transport. Preallocated bounded chunks preserve sample indices, monotonic timing, lead state, missed deadlines and dropped data. HTTPS transport validates certificates and retries an immutable packet. Buffer capacity is finite: prolonged outages cause explicitly reported loss, not unbounded retention.

USB or an independent power bank is the initial supply. Physical sampling rate, jitter, electrical safety, ADC calibration and module gain remain pending off-body bench acceptance tests. Raw ADC counts cannot establish ECG millivolts. No person should be connected to an unverified DIY circuit.

## Authentication and storage

Account JWTs authorize device registration and session operations through `device-management`. A device receives a random secret once; only its hash is retained in `pg_device_secrets`, inaccessible to browser roles. Revocation stops further device ingestion. Never place service-role credentials in the browser or firmware.

| Table | Responsibility |
|---|---|
| `pg_devices` | Device ownership, display name and revocation |
| `pg_device_secrets` | Privileged hashed device authentication |
| `pg_sessions` | One source-aware acquisition session and lifecycle |
| `pg_chunks` | Immutable versioned packets, session sequence and raw samples |
| `pg_jobs` | Durable rolling ten-chunk analysis work at a two-chunk stride and lease state |
| `pg_results` | Exact-window measurements, quality, peaks and model outcome |

Browser access uses owner-scoped RLS. Trusted device chunks, jobs and results are written by validated server paths. Historical uploaded ECGs remain in `ecg_readings` and `disease_predictions`; their ownership and attribution are preserved. Historical unused structures are retained without destructive cleanup.

## Ingestion and processing

`ingest-ecg` validates payload bounds and the packet protocol, authenticates the device-specific secret, and invokes transactional database ingestion. Packet identity is session plus sequence; identical retries acknowledge existing data while conflicting retries are rejected. Session/source/continuity rules prevent arbitrary history concatenation. Every complete ten-chunk window on a two-chunk stride creates an idempotent analysis job. Replay ML runs only when the first chunk sequence is divisible by ten; other jobs update measurements independently. Slow model calls never run in the ingestion request.

`process-ecg` requires the server-only `ECG_WORKER_SECRET`. It claims bounded durable work with a 120-second lease, assembles exactly 5,000 contiguous samples from the same session, and stores a result only with the current lease token. A failed job retries after 30 seconds; four failed attempts reach terminal failure. A scheduler must invoke the worker regularly so crashed requests can recover. See deployment instructions for the exact scheduling and throughput requirements.

Shared `_shared/dsp.ts` computes quality, R peaks, RR intervals and genuine BPM. Measurement filtering and model input are separate branches. Raw samples remain available. `_shared/model.ts` is the canonical inference client: validate a complete window, send raw user-declared mV samples once for experimental exploration, retain actual scores and expose uncertainty. Never force a normal result.

Hardware ADC counts block model inference while calibration and model training units are unresolved. Replay millivolt exploration requires explicit `ECG_REPLAY_MODEL_ENABLED=true`; that switch is research consent, not evidence of clinical validity. Existing authenticated upload analysis through `analyze-ecg` remains available.

## Frontend

Live Device uses registered sessions, chunked rolling visualization and persisted exact-window results. ECG Analysis retains all five PTB-XL examples and CSV/TXT uploads. Owner-filtered Realtime updates are supplemented by recovery/polling. Display cadence is bounded; full-resolution samples remain available for analysis. Invalid or stale measurements are unavailable, and replay/upload sources remain distinguishable from hardware history.

No voice provider, speech playback, email provider, SMS provider, notification worker or emergency automation is part of this architecture. Legacy endpoints return HTTP 410. Existing deployments need a separate administrator cleanup step; see [security review](docs/SECURITY_REVIEW.md).

## Verification boundaries

See [implementation status](docs/IMPLEMENTATION_STATUS.md), [testing](docs/TESTING.md), [signal processing](docs/SIGNAL_PROCESSING.md), and [model evaluation](docs/MODEL_EVALUATION.md) for measured results and limitations. Target acquisition and latency values are not hardware measurements. Software compilation and simulated tests cannot certify electrical safety or clinical performance.
