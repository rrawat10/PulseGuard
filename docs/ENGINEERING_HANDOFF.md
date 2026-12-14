# Engineering handoff

The revised implementation removes voice and external notifications while concentrating on secure ECG acquisition, measured signal processing and source-aware frontend monitoring. Start at [QUICKSTART](../QUICKSTART.md); see [requirement status](IMPLEMENTATION_STATUS.md) and [file-by-file inventory](FILE_CHANGES.md).

## Architecture and database

ESP32 periodic acquisition → bounded FreeRTOS queue → certificate-verified HTTPS → authenticated ingest → immutable session chunks + transactional rolling-window jobs → leased worker → shared calibration/DSP and separately gated model → owner-readable results → authenticated Realtime with recovery polling → canvas/dashboard/reports. Uploaded/dataset recording analysis preserves the existing authenticated route and shares DSP/model code. Replay is explicit and source-separated. [Architecture](../ARCHITECTURE.md), [data flow](../DATA_FLOW.md), [protocol](PROTOCOL.md).

One additive migration creates pg_devices, service-only pg_device_secrets, pg_sessions, pg_chunks, service-only pg_jobs and pg_results. Composite foreign keys bind owner/device/session; uniqueness binds session/sequence and session/window; locks prevent duplicate ingestion/queue creation; worker leases and bounded retries recover failures. Model failures persist real measurement results before retrying. Explicit grants and RLS restrict browser reads and prohibit direct trusted writes; a trigger verifies prediction/reading ownership. Indexes support owner history, exact-session windows and pending jobs. Historical audio/alert tables are preserved without active functionality. The latest isolated PostgreSQL15.8 migration/assertion run passed, including rolling-stride, partial-result retry/upsert and revoked-device checks.

## Firmware and DSP

PlatformIO6.1.18 / espressif32 6.9.0 / Arduino ESP32 2.0.17, classic esp32dev. Windows: `py -m platformio run -d firmware -e esp32-cloud`, then `py -m platformio run -d firmware -e esp32-cloud --target upload --upload-port COM5`. All three modes compiled; [firmware setup](FIRMWARE_SETUP.md) documents exact commands, memory and API choices. esp_timer only notifies a task; acquisition never waits for HTTPS. Eight queued chunks plus one retained in-flight packet bound retention. Host models are not physical timing measurements.

DSP uses causal Butterworth biquads, derivative energy, adaptive thresholds, refractory timing and polarity-independent raw localization; RR-based BPM is never clamped into a normal range. Categorical quality rejects identifiable faults. It is explicitly Pan–Tompkins-inspired, with no searchback/explicit T-wave stage. Independent MIT-BIH103/105 F1=.99880/.97617 versus a simple comparator=.99143/.96309 under ±150ms matching. Two records do not establish clinical performance. [Signal processing and complete metrics](SIGNAL_PROCESSING.md), [benchmark JSON](DSP_BENCHMARK.json).

## Model and security

Serving source verifies500Hz/5000/LeadI filenames,77sigmoid outputs and server-side mean/global normalization. The88class-count discrepancy, training-unit provenance, actual held-out splits/metrics and complete licensing rights remain unresolved. Hardware inference is blocked. A real-model smoke check returned77scores in31.5seconds on one public PTB-XL sample; it establishes availability only. [Model evidence/evaluation scripts](MODEL_EVALUATION.md).

Reviewers found and removed cross-account legacy email/device paths, weak socket identity, forced-normal logic and fabricated pulse streams. Trusted writes are server-only; device credentials are revocable hashes; no service-role key is shipped to browser/firmware. Final review fixed cumulative-loss recovery and retained exact dataset/upload report provenance. No confirmed critical/high finding remained in the reviewed revised code. [Security review](SECURITY_REVIEW.md), [backend review](BACKEND_REVIEW.md), [frontend review](FRONTEND_REVIEW.md).

## Validation and deployment

Final checkpoints:29Deno tests; frontend types/build pass; ESLint0errors/8inherited Fast Refresh warnings; all historical plus new SQL migrations and assertions pass; all three firmware targets compile; 24-hour timing/buffer models pass; real Chromium desktop/mobile mocked scenarios exercise analysis/replay/received data/stale/lead-off. See [actual commands/results and mock boundaries](TESTING.md). Hosted Supabase gateway/Realtime is not established by separate handler mocks, SQL and browser tests.

Deploy only to isolated development initially, in this order: migrations → server secrets → current functions and retirement of old deployments → Realtime publication verification → required durable worker schedule → frontend environment/auth redirects/build → account/device/session provisioning → firmware credentials/CA/build/flash → off-body acceptance and localhost replay. [Exact deployment commands/schedule/retention/free-tier implications](SUPABASE_DEPLOYMENT.md). No production deployment, paid infrastructure, real SMS or email was performed. Contacts retain direct calls and are not automatically notified.

Physical pending work: verified simulator/source and electrical isolation, module SDN/filter/gain verification, multi-point ADC LUT and uncertainty, lead-off behavior, true500Hz/jitter/deadline measurements under slow networking, watchdog/TLS heap peaks, long outages and power measurement. [Off-body bench procedure](HARDWARE_SETUP.md). Do not attach a person to the unverified circuit. A power bank alone does not establish safety.
