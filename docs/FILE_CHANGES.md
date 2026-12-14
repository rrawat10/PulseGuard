# File-by-file change inventory

This inventory covers the revised implementation against baseline `8f8ea63`. Historical migrations, NOTICE.md and five sample recordings are preserved. Review supporting documents for validation boundaries.

| Change | File | Purpose |
|---|---|---|
| M | `.env.example` | Development configuration, dependency lock, documentation or obsolete sketch retirement |
| A | `.github/workflows/validate.yml` | Reproducible software, database, browser and firmware CI |
| M | `.gitignore` | Development configuration, dependency lock, documentation or obsolete sketch retirement |
| M | `ARCHITECTURE.md` | Development configuration, dependency lock, documentation or obsolete sketch retirement |
| M | `DATA_FLOW.md` | Development configuration, dependency lock, documentation or obsolete sketch retirement |
| D | `GET_SARVAM_API_KEY.md` | Remove obsolete voice, unsafe legacy test, or unused report implementation |
| D | `IMPLEMENTATION_SUMMARY.md` | Remove obsolete voice, unsafe legacy test, or unused report implementation |
| A | `QUICKSTART.md` | Development configuration, dependency lock, documentation or obsolete sketch retirement |
| D | `QUICK_START_SARVAM.md` | Remove obsolete voice, unsafe legacy test, or unused report implementation |
| M | `README.md` | Development configuration, dependency lock, documentation or obsolete sketch retirement |
| D | `SARVAM_AI_SETUP.md` | Remove obsolete voice, unsafe legacy test, or unused report implementation |
| D | `debug-hf-response.html` | Remove obsolete voice, unsafe legacy test, or unused report implementation |
| A | `deno.json` | Development configuration, dependency lock, documentation or obsolete sketch retirement |
| A | `deno.lock` | Development configuration, dependency lock, documentation or obsolete sketch retirement |
| A | `docs/BACKEND_REVIEW.md` | Engineering evidence, acceptance boundaries and deployment guidance |
| A | `docs/DSP_BENCHMARK.json` | Engineering evidence, acceptance boundaries and deployment guidance |
| A | `docs/EMERGENCY_NOTIFICATIONS.md` | Engineering evidence, acceptance boundaries and deployment guidance |
| A | `docs/FIRMWARE_SETUP.md` | Engineering evidence, acceptance boundaries and deployment guidance |
| A | `docs/FRONTEND_REVIEW.md` | Engineering evidence, acceptance boundaries and deployment guidance |
| A | `docs/HARDWARE_SETUP.md` | Engineering evidence, acceptance boundaries and deployment guidance |
| A | `docs/IMPLEMENTATION_STATUS.md` | Engineering evidence, acceptance boundaries and deployment guidance |
| A | `docs/MODEL_EVALUATION.md` | Engineering evidence, acceptance boundaries and deployment guidance |
| A | `docs/PROTOCOL.md` | Engineering evidence, acceptance boundaries and deployment guidance |
| A | `docs/SECURITY_REVIEW.md` | Engineering evidence, acceptance boundaries and deployment guidance |
| A | `docs/SIGNAL_PROCESSING.md` | Engineering evidence, acceptance boundaries and deployment guidance |
| A | `docs/SUPABASE_DEPLOYMENT.md` | Engineering evidence, acceptance boundaries and deployment guidance |
| A | `docs/TESTING.md` | Engineering evidence, acceptance boundaries and deployment guidance |
| M | `esp32_ecg_supabase.ino` | Development configuration, dependency lock, documentation or obsolete sketch retirement |
| A | `firmware/.gitignore` | Canonical pinned embedded acquisition, transport, calibration or host validation |
| A | `firmware/PulseGuard/PulseGuard.ino` | Canonical pinned embedded acquisition, transport, calibration or host validation |
| A | `firmware/PulseGuard/acquisition.cpp` | Canonical pinned embedded acquisition, transport, calibration or host validation |
| A | `firmware/PulseGuard/acquisition.h` | Canonical pinned embedded acquisition, transport, calibration or host validation |
| A | `firmware/PulseGuard/calibration.h` | Canonical pinned embedded acquisition, transport, calibration or host validation |
| A | `firmware/PulseGuard/config.h` | Canonical pinned embedded acquisition, transport, calibration or host validation |
| A | `firmware/PulseGuard/secrets.example.h` | Canonical pinned embedded acquisition, transport, calibration or host validation |
| A | `firmware/PulseGuard/test_mode.h` | Canonical pinned embedded acquisition, transport, calibration or host validation |
| A | `firmware/PulseGuard/timing.h` | Canonical pinned embedded acquisition, transport, calibration or host validation |
| A | `firmware/PulseGuard/transport.cpp` | Canonical pinned embedded acquisition, transport, calibration or host validation |
| A | `firmware/PulseGuard/transport.h` | Canonical pinned embedded acquisition, transport, calibration or host validation |
| A | `firmware/README.md` | Canonical pinned embedded acquisition, transport, calibration or host validation |
| A | `firmware/platformio.ini` | Canonical pinned embedded acquisition, transport, calibration or host validation |
| A | `firmware/tests/buffer_model.py` | Canonical pinned embedded acquisition, transport, calibration or host validation |
| A | `firmware/tests/timing.cpp` | Canonical pinned embedded acquisition, transport, calibration or host validation |
| M | `package.json` | Development configuration, dependency lock, documentation or obsolete sketch retirement |
| A | `scripts/benchmark-dsp.py` | Reproducible development, evaluation or preflight tooling |
| A | `scripts/benchmark-export.ts` | Reproducible development, evaluation or preflight tooling |
| A | `scripts/benchmark-requirements.txt` | Reproducible development, evaluation or preflight tooling |
| A | `scripts/benchmark-samples.ts` | Reproducible development, evaluation or preflight tooling |
| A | `scripts/browser-review.mjs` | Reproducible development, evaluation or preflight tooling |
| A | `scripts/check-model.ts` | Reproducible development, evaluation or preflight tooling |
| A | `scripts/evaluate-labels.ts` | Reproducible development, evaluation or preflight tooling |
| A | `scripts/preflight.mjs` | Reproducible development, evaluation or preflight tooling |
| A | `scripts/replay.ts` | Reproducible development, evaluation or preflight tooling |
| A | `scripts/secret-scan.mjs` | Reproducible development, evaluation or preflight tooling |
| A | `scripts/test-database.sh` | Reproducible development, evaluation or preflight tooling |
| A | `src/components/DeviceMonitoring.tsx` | Source-aware monitoring UI, recorded analysis or authenticated data access |
| A | `src/components/ECGCanvas.tsx` | Source-aware monitoring UI, recorded analysis or authenticated data access |
| M | `src/components/EmergencyContactsCard.tsx` | Source-aware monitoring UI, recorded analysis or authenticated data access |
| D | `src/components/LanguageVoiceGuide.tsx` | Remove obsolete voice, unsafe legacy test, or unused report implementation |
| D | `src/components/SarvamVoiceInfo.tsx` | Remove obsolete voice, unsafe legacy test, or unused report implementation |
| M | `src/components/ui/command.tsx` | Source-aware monitoring UI, recorded analysis or authenticated data access |
| M | `src/components/ui/textarea.tsx` | Source-aware monitoring UI, recorded analysis or authenticated data access |
| M | `src/hooks/useECGData.tsx` | Source-aware monitoring UI, recorded analysis or authenticated data access |
| M | `src/hooks/useECGWebSocket.tsx` | Source-aware monitoring UI, recorded analysis or authenticated data access |
| M | `src/hooks/useHealthData.tsx` | Source-aware monitoring UI, recorded analysis or authenticated data access |
| M | `src/hooks/usePulseWebSocket.tsx` | Source-aware monitoring UI, recorded analysis or authenticated data access |
| A | `src/integrations/supabase/monitoring.ts` | Source-aware monitoring UI, recorded analysis or authenticated data access |
| M | `src/pages/Dashboard.tsx` | Source-aware monitoring UI, recorded analysis or authenticated data access |
| M | `src/pages/LivePulse.tsx` | Source-aware monitoring UI, recorded analysis or authenticated data access |
| M | `src/pages/Reports.tsx` | Source-aware monitoring UI, recorded analysis or authenticated data access |
| M | `src/pages/Settings.tsx` | Source-aware monitoring UI, recorded analysis or authenticated data access |
| D | `src/utils/audioReportDataAggregator.ts` | Remove obsolete voice, unsafe legacy test, or unused report implementation |
| D | `src/utils/audioReportGenerator.ts` | Remove obsolete voice, unsafe legacy test, or unused report implementation |
| D | `src/utils/reportGenerator.ts` | Remove obsolete voice, unsafe legacy test, or unused report implementation |
| D | `src/utils/ttsEngine.ts` | Remove obsolete voice, unsafe legacy test, or unused report implementation |
| M | `supabase/ENV_SETUP.md` | Development configuration, dependency lock, documentation or obsolete sketch retirement |
| M | `supabase/config.toml` | Development configuration, dependency lock, documentation or obsolete sketch retirement |
| A | `supabase/functions/_shared/calibration.ts` | Shared validated protocol, calibration, DSP, model or HTTP implementation |
| A | `supabase/functions/_shared/dsp.ts` | Shared validated protocol, calibration, DSP, model or HTTP implementation |
| A | `supabase/functions/_shared/http.ts` | Shared validated protocol, calibration, DSP, model or HTTP implementation |
| A | `supabase/functions/_shared/model.ts` | Shared validated protocol, calibration, DSP, model or HTTP implementation |
| A | `supabase/functions/_shared/protocol.ts` | Shared validated protocol, calibration, DSP, model or HTTP implementation |
| M | `supabase/functions/analyze-ecg/index.ts` | Secure active ECG path or inert retirement of legacy endpoint |
| A | `supabase/functions/device-management/index.ts` | Secure active ECG path or inert retirement of legacy endpoint |
| M | `supabase/functions/ecg-prediction/index.ts` | Secure active ECG path or inert retirement of legacy endpoint |
| M | `supabase/functions/ecg-stream/index.ts` | Secure active ECG path or inert retirement of legacy endpoint |
| M | `supabase/functions/esp32-communication/index.ts` | Secure active ECG path or inert retirement of legacy endpoint |
| A | `supabase/functions/ingest-ecg/index.ts` | Secure active ECG path or inert retirement of legacy endpoint |
| A | `supabase/functions/process-ecg/index.ts` | Secure active ECG path or inert retirement of legacy endpoint |
| M | `supabase/functions/pulse-stream/index.ts` | Secure active ECG path or inert retirement of legacy endpoint |
| D | `supabase/functions/sarvam-tts/index.ts` | Remove obsolete voice, unsafe legacy test, or unused report implementation |
| M | `supabase/functions/send-doctor-email/index.ts` | Secure active ECG path or inert retirement of legacy endpoint |
| M | `supabase/functions/send-emergency-sms/index.ts` | Secure active ECG path or inert retirement of legacy endpoint |
| A | `supabase/migrations/20261214000000_monitoring.sql` | Additive owner-scoped telemetry, immutable packets and leased durable jobs |
| M | `tailwind.config.ts` | Development configuration, dependency lock, documentation or obsolete sketch retirement |
| D | `test-ecg-api.js` | Remove obsolete voice, unsafe legacy test, or unused report implementation |
| D | `test_abnormal_ecg.py` | Remove obsolete voice, unsafe legacy test, or unused report implementation |
| A | `tests/calibration_test.ts` | Deterministic regression/security/integration validation |
| A | `tests/database_test.sql` | Deterministic regression/security/integration validation |
| A | `tests/dsp_test.ts` | Deterministic regression/security/integration validation |
| A | `tests/integration_calibration_test.ts` | Deterministic regression/security/integration validation |
| A | `tests/integration_test.ts` | Deterministic regression/security/integration validation |
| A | `tests/model_test.ts` | Deterministic regression/security/integration validation |
| A | `tests/protocol_test.ts` | Deterministic regression/security/integration validation |
| A | `tests/retired-endpoints.test.mjs` | Deterministic regression/security/integration validation |
| M | `vite.config.ts` | Development configuration, dependency lock, documentation or obsolete sketch retirement |

`docs/FILE_CHANGES.md` is this generated inventory; `docs/ENGINEERING_HANDOFF.md` links the final evidence, migration summary and setup sequence. Browser captures and temporary dependency/build caches are ignored; no secrets or binary toolchains are included.
