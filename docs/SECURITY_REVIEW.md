# Security review and removed integrations

## Baseline findings

Review of commit `8f8ea6323abb33fdc9835cc0890d8ffda23d2d7e` found that the doctor-email function accepted caller-supplied user identifiers with service-role access and read reports/alerts without owner checks. The placeholder ESP32 communication function had similar authorization defects. Legacy socket functions accepted arbitrary strings as identity and the pulse socket fabricated measurements. The device prediction endpoint used a shared secret, trusted a JSON device identifier, assembled unrelated history, and replaced uncertain results with fabricated normal predictions. The old SMS insert did not match its database schema and its delivery claim confused provider acceptance with delivery.

The revised scope defers external notification automation entirely. `send-doctor-email`, `send-emergency-sms`, `ecg-prediction`, `ecg-stream`, `pulse-stream`, and `esp32-communication` now return HTTP 410 with no provider or database side effects. Legacy browser socket hooks are inert. Contact management and direct call links remain; contacts are not automatically notified. There is no notification worker, provider, callback or emergency simulation path.

Speech functionality, playback, report generation, components and obsolete setup documentation have been removed, including the `sarvam-tts` implementation. No provider key is required. Existing unrelated language and accessibility behavior is preserved.

A bounded scan of tracked files for JWT, Hugging Face, Resend and Twilio SID patterns found no actual secret matches in the audited baseline; firmware values were placeholders. This scan does not establish that all historical commits are free of credentials. Rotate any previously shared credentials in the respective service and remove unused provider secrets. Do not rewrite Git history automatically.

## Disabling previously deployed legacy functions

No production project was modified in this task. Source changes alone cannot disable an already deployed function. An administrator must apply the following as a separate deployment step to the intended project:

1. Replace the six legacy endpoints with the checked-in HTTP 410 stubs, or delete them using Supabase Dashboard → Edge Functions. Replacing is useful for old clients because they receive a clear retirement response. For example, `supabase functions deploy send-emergency-sms --project-ref YOUR_PROJECT_REF` deploys the inert replacement. Repeat for `send-doctor-email`, `ecg-prediction`, `ecg-stream`, `pulse-stream`, and `esp32-communication`.
2. Delete the previously deployed `sarvam-tts` function in the dashboard; there is deliberately no remaining source implementation to deploy.
3. Remove unused provider credentials from project secrets and revoke them with their providers when no longer used by another application. Remove any old scheduled invocations of the retired functions.
4. Verify every retired notification endpoint responds HTTP 410 without delivery, and that the deleted speech endpoint is absent. Do not send test SMS or emails.

## Historical data compatibility

Previously applied migrations are retained unchanged. `audio_reports`, old doctor preferences, doctor details and emergency-alert records are historical data only; the current application does not use them to deliver notifications or generate speech. No rows or tables were deleted. Optional future cleanup requires a separate reviewed migration and an explicit retention/export decision. Generated database types retain historical structures so that schema history remains truthful; this does not reactivate their implementations.

## Review boundaries

The versioned ingestion/device/session/worker pipeline has separate authentication and database tests. Review its migration grants, owner-scoped RLS, service-only trusted writes, atomic packet/window uniqueness, bounded requests and lease handling before deployment. Hardware credentials must be revocable and device-specific, TLS must verify certificates, and physical input must remain gated by verified calibration. A source review and mock tests are not a penetration test or evidence of clinical validation.

Final review remediation: window validation now compares cumulative loss-counter changes rather than rejecting every nonzero lifetime total. Later contiguous windows recover only with stable counters and uninterrupted timestamps/indices; the new regression passed. Report queries retain persisted dataset/upload source metadata instead of treating new dataset examples as legacy uploads. The frontend clears selected-session telemetry on changes, separates exact ML and measurement windows, and hides stale values. No confirmed critical/high finding remained in the reviewed revised implementation; hosted deployment/hardware acceptance remain separate requirements.
