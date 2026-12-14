# Isolated development deployment

No production database, deployment or provider has been changed by this implementation. Back up any target before deployment. Preserve historical migrations, including inactive audio structures; no destructive audio cleanup is included.

## Sequence

Install the Supabase CLI following https://supabase.com/docs/guides/local-development/cli/getting-started (Windows: Scoop install `supabase`, or npm dev CLI per official instructions). Docker is required for the complete local stack. Use a separate development project or `supabase start`.

```powershell
supabase login
supabase link --project-ref YOUR_DEVELOPMENT_REF
supabase db push
supabase secrets set ECG_WORKER_SECRET=YOUR_RANDOM_32_BYTE_OR_LONGER_SECRET
supabase functions deploy analyze-ecg
supabase functions deploy device-management
supabase functions deploy ingest-ecg
supabase functions deploy process-ecg
```

The hosted platform supplies SUPABASE_URL, SUPABASE_ANON_KEY and SUPABASE_SERVICE_ROLE_KEY. `ECG_WORKER_SECRET` authenticates the scheduled worker only. Optional `HF_SPACE_URL` selects a compatible model, `HF_TOKEN` authenticates a private model. `ECG_REPLAY_MODEL_ENABLED=true` opts development replay into experimental model calls; hardware model calls remain blocked because training amplitude provenance is unresolved. No SMS, email or voice credentials are needed.

Deploy the six 410 tombstones OR delete their previous remote deployments: ecg-prediction, ecg-stream, pulse-stream, esp32-communication, send-emergency-sms, send-doctor-email. Delete previously deployed sarvam-tts; removing a source directory alone does not disable a remote function. Follow SECURITY_REVIEW.md. Do not deploy an older branch afterward.

Use `supabase gen types typescript --linked` to regenerate base database types for the actual project. New telemetry uses a separate explicit typed client sharing the existing auth instance.

## Protocol and durability

[PROTOCOL.md](PROTOCOL.md) specifies packet fields. Device secrets are random 256+ bit strings shown once and stored as SHA-256 digests in a service-only table. Revocation is checked transactionally at ingestion. User identity is never accepted from a JSON owner field.

`pg_ingest` locks the session, compares retries by JSON value, inserts immutable chunks, and transactionally queues every complete rolling 10-chunk window at a two-chunk stride. `window_index` is the **first chunk sequence**, not an ordinal window number. Missing chunks leave windows unqueued; out-of-order completion queues affected windows. Every fifth rolling window (first sequence divisible by ten) is eligible for replay model inference. BPM updates every two seconds after the initial ten seconds. Results retain absolute first-sample indices; there is no cross-session concatenation.

Worker claims use `FOR UPDATE SKIP LOCKED`, random lease tokens, 120-second expiry, four attempts, 30-second retries and terminal failure. One HTTP call processes at most one job. Results are committed only by the current unexpired lease and keyed by job ID. Hugging Face inference never runs in the ingestion request. Invalid acquisition is persisted as unavailable, never padded.

## Worker scheduling (required)

Enable Supabase Cron/pg_cron, pg_net and Vault in the **development project**. Official docs: https://supabase.com/docs/guides/cron and https://supabase.com/docs/guides/database/extensions/pg_net . Store `ecg_worker_url` (full process-ecg URL) and `ecg_worker_secret` in Vault using the dashboard. Schedule this SQL only after reviewing its load:

```sql
select cron.schedule('pulseguard-worker','2 seconds',$$
  select net.http_post(
    url := (select decrypted_secret from vault.decrypted_secrets where name='ecg_worker_url'),
    headers := jsonb_build_object('Content-Type','application/json','Authorization',
      'Bearer ' || (select decrypted_secret from vault.decrypted_secrets where name='ecg_worker_secret')),
    body := '{}'::jsonb,
    timeout_milliseconds := 90000
  );
$$);
```

Check the actual installed pg_cron version supports seconds schedules. If unavailable, use an external development scheduler at equivalent cadence; do not assume a one-minute schedule keeps up. Inspect `cron.job_run_details`, pg_net responses and `pg_jobs` failed/expired leases. Never expose the worker secret in the browser. Stop with `select cron.unschedule('pulseguard-worker');`. Concurrency and provider slowness can exceed available capacity; measure before sustained use.

## Realtime, frontend and retention

Migration adds pg_devices/sessions/chunks/results to `supabase_realtime` when the publication exists, with owner SELECT policies and explicit privilege revocation. Ensure the publication exists and includes these tables in a new hosted project. Secrets/jobs are excluded. UI subscribes with the signed-in JWT and session filter, reloads on subscribe, and polls every three seconds for missed-update recovery. Hosted gateway and Realtime transport are not tested by the local SQL fixture.

Build Vercel with `npm run build`, `dist`; set only VITE_SUPABASE_URL and VITE_SUPABASE_PUBLISHABLE_KEY. Configure Auth site/redirect URLs for that deployment (the checked-in config defaults to localhost; explicitly configure intended hosted development URLs). Never deploy production as an unattended test.

Retain only short research sessions. Raw JSON costs roughly 10KB/s (about 0.86GB/day per device), before indexes, overlapping filtered results and backups. At 2-second worker cadence, one device can use ~129,600 ingestion+worker requests/day. Typical free quotas (verify current project pricing: https://supabase.com/pricing) include 500MB database, 5GB egress, 500,000 Edge invocations and 2 million Realtime messages/month. Continuous use rapidly exceeds them; no cost/throughput target is claimed. Stop the session and scheduler when finished. Retention cleanup is operator-controlled: export then delete old **stopped development sessions**; cascading FK cleanup removes their chunks/jobs/results. Do not delete research records without the owner's retention decision.
