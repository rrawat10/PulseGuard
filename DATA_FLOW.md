# PulseGuard data flow

## Live device

```mermaid
flowchart LR
  ADC[AD8232 → ESP32 ADC1] --> Acquire[Periodic acquisition task]
  Acquire --> Buffer[Bounded immutable chunks]
  Buffer --> HTTPS[Certificate-verified HTTPS]
  HTTPS --> Ingest[ingest-ecg: device authentication]
  Ingest --> DB[Transactional pg_chunks + pg_jobs]
  DB --> Worker[process-ecg: leased durable work]
  Worker --> DSP[Shared quality / QRS / RR / BPM]
  Worker --> Gate[Calibration / continuity / model-unit gate]
  Gate --> Model[Shared hosted-model client]
  DSP --> Results[pg_results: exact originating window]
  Model --> Results
  DB --> UI[Owner-scoped Realtime + recovery polling]
  Results --> UI
```

1. A signed-in account registers a device using `device-management`. Store the returned secret privately in the ignored firmware configuration. Start a source-labelled session and configure its ID in the device.
2. Acquisition produces approximately one second of 500 Hz samples per packet. Preserve raw counts, per-sample validity/lead flags, first sample index, sequence, timestamps, calibration version and diagnostics. Missed deadlines are represented as loss; readings are never repeated to fill time.
3. Network transport retries the same packet identity after transient failure. The acquisition task continues within bounded retention capacity. Overflow is counted and produces an explicit acquisition gap.
4. `ingest-ecg` bounds and validates the request, verifies the device-specific secret and calls transactional ingestion. Device and account identifiers are bound to the registered session. An acknowledgment means persistence, not successful inference.
5. PostgreSQL uniquely stores packet sequence and creates a durable job for each complete rolling group of ten chunks at a two-chunk stride. Duplicate packets do not create duplicate windows. Missing or discontinuous windows are unavailable rather than zero-padded.
6. The authenticated worker claims one bounded job with a lease. It reconstructs only that session/window, checks quality, and runs shared DSP. Hardware counts remain physically uncalibrated until the session has an explicitly verified bench LUT/gain conversion. Model inference is independently gated; model failure does not block ingestion or waveform delivery.
7. Lease-token-protected completion writes `pg_results`. Retries and terminal states are durable. Worker scheduling is required even when the website is closed.
8. The signed-in browser subscribes to owner-scoped changes and recovers missed updates by querying persisted rows. Results carry their session/window identity; old or unrelated predictions must not appear as current measurements. Time axes derive from acquisition metadata, with missing data displayed as gaps.

## Uploaded recording and dataset example

The existing ECG Analysis mode reads a selected PTB-XL example or CSV/TXT upload, validates exactly 5,000 finite samples at 500 Hz, and sends the recording through authenticated `analyze-ecg`. Shared DSP and model response validation preserve reproducibility. The hosted service applies its own mean removal and global normalization; QRS filters are not silently applied to the ML branch. Existing `ecg_readings` and `disease_predictions` retain the uploaded recording and actual model scores.

Dataset examples are regression/demonstration data. Their reference annotations are distinct from model output. They do not validate hardware acquisition or all 77 diagnostic labels. Replay is explicitly labelled, uses the same versioned ingestion interface, and cannot send notifications.

## Reports and retention

Source-aware results distinguish hardware, replay and uploads. Export actual sample rate, source, timestamps, quality and model metadata where available. Display no invented current BPM or calibrated signal-quality percentage. Raw data retention must be planned: continuous 500 Hz storage grows rapidly and a free-tier deployment is not an unlimited archive. See [deployment](docs/SUPABASE_DEPLOYMENT.md) and [testing](docs/TESTING.md).

## Removed paths

The old browser pulse simulator, weak socket authentication, arbitrary-history concatenation and placeholder ESP32 command transport are retired. The former notification functions cannot send external messages in the checked-in implementation. Emergency contacts remain manually callable, including the existing 112 button; contacts are not automatically notified. For urgently needed help, contact emergency services directly rather than waiting for a model result.
