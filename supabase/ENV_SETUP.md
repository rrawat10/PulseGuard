# Backend environment

Use a separate development Supabase project. Never put the service-role credential in browser or firmware configuration. The local frontend requires `VITE_SUPABASE_URL` and `VITE_SUPABASE_PUBLISHABLE_KEY`. Supabase supplies backend `SUPABASE_URL`, `SUPABASE_ANON_KEY`, and `SUPABASE_SERVICE_ROLE_KEY`.

`HF_SPACE_URL` optionally overrides the hosted ECG model endpoint. `HF_TOKEN` is optional for a model deployment requiring authentication; keep it server-side. See [deployment instructions](../docs/SUPABASE_DEPLOYMENT.md) for ECG processing worker configuration and secrets.

The application requires no speech or notification provider credentials. The old provider implementations have been removed; email and SMS endpoints return HTTP 410. Existing deployed functions must separately be replaced or deleted as described in [the security review](../docs/SECURITY_REVIEW.md). Source deletion alone does not disable a deployed function.
