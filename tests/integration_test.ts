// Actual Edge handlers + SDK over mocked HTTP; SQL transaction/RLS tested separately.
import { analyze } from '../supabase/functions/_shared/dsp.ts';
Deno.test('actual device registration → replay ingestion → worker DSP/model persistence', async () => {
  const handlers: ((r: Request) => Promise<Response>)[] = [];
  const serve = Deno.serve, originalFetch = globalThis.fetch;
  const uid = '00000000-0000-0000-0000-000000000001',
    device = '00000000-0000-0000-0000-000000000003',
    session = '00000000-0000-0000-0000-000000000004';
  let storedSecret = '', result: unknown;
  const chunks: { packet: unknown }[] = [];
  const envs = {
    SUPABASE_URL: 'http://isolated.invalid',
    SUPABASE_SERVICE_ROLE_KEY: 'isolated-key',
    ECG_WORKER_SECRET: 'worker-test',
    ECG_REPLAY_MODEL_ENABLED: 'true',
    HF_SPACE_URL: 'http://model.invalid/predict',
  };
  const old = Object.fromEntries(
    Object.keys(envs).map((k) => [k, Deno.env.get(k)]),
  );
  for (const [k, v] of Object.entries(envs)) Deno.env.set(k, v);
  const response = (v: unknown, status = 200) =>
    new Response(JSON.stringify(v), {
      status,
      headers: { 'Content-Type': 'application/json' },
    });
  try {
    Deno.serve = ((handler: unknown) => {
      handlers.push(handler as (r: Request) => Promise<Response>);
      return {} as Deno.HttpServer;
    }) as typeof Deno.serve;
    await import('../supabase/functions/device-management/index.ts');
    await import('../supabase/functions/ingest-ecg/index.ts');
    await import('../supabase/functions/process-ecg/index.ts');
    globalThis.fetch = async (input, init) => {
      const req = new Request(input, init), u = new URL(req.url);
      const b = req.method === 'POST' ? await req.json() : {};
      if (u.hostname === 'model.invalid') {
        const scores = Array(77).fill(.01);
        scores[0] = .8;
        return response({ class_id: 0, confidence: .8, predictions: scores });
      }
      if (u.pathname === '/auth/v1/user') {
        return req.headers.get('Authorization') === 'Bearer user-test'
          ? response({ id: uid })
          : response({ error: 'bad auth' }, 401);
      }
      if (u.pathname.endsWith('/pg_device_secrets')) {
        if (req.method === 'POST') {
          storedSecret = b.secret_hash;
          return response(null, 201);
        }
        return response({ secret_hash: storedSecret });
      }
      if (u.pathname.endsWith('/pg_devices')) {
        if (req.method === 'HEAD') {
          return new Response(null, { headers: { 'Content-Range': '*/0' } });
        }
        return response({
          id: device,
          user_id: uid,
          name: 'test',
          revoked: false,
        });
      }
      if (u.pathname.endsWith('/pg_sessions')) {
        return response({
          id: session,
          device_id: device,
          user_id: uid,
          source: 'replay',
        });
      }
      if (u.pathname.endsWith('/rpc/pg_ingest')) {
        const previous = chunks.find((c) =>
          (c.packet as { sequence: number }).sequence === b.p.sequence
        );
        if (previous) {
          return JSON.stringify(previous.packet) === JSON.stringify(b.p)
            ? response({ accepted: true, duplicate: true })
            : response({ error: 'conflict' }, 409);
        }
        chunks.push({ packet: b.p });
        return response({ accepted: true, duplicate: false });
      }
      if (u.pathname.endsWith('/rpc/pg_claim')) {
        return response(
          chunks.length === 10
            ? [{
              id: device,
              session_id: session,
              window_index: 0,
              lease_token: session,
            }]
            : [],
        );
      }
      if (u.pathname.endsWith('/pg_chunks')) return response(chunks);
      if (u.pathname.endsWith('/rpc/pg_finish')) {
        result = b.result;
        return response(true);
      }
      throw new Error('Unexpected HTTP ' + req.url);
    };
    const call = (
      i: number,
      b: unknown,
      headers: Record<string, string> = {},
    ) =>
      handlers[i](
        new Request('http://edge.invalid', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json', ...headers },
          body: JSON.stringify(b),
        }),
      );
    if ((await call(0, { action: 'register', name: 'test' })).status !== 401) {
      throw new Error('Missing JWT accepted');
    }
    const registered =
      await (await call(0, { action: 'register', name: 'test' }, {
        Authorization: 'Bearer user-test',
      })).json();
    if (!registered.secret) throw new Error('No secret');
    const started = await (await call(0, {
      action: 'start',
      device_id: device,
      source: 'replay',
    }, { Authorization: 'Bearer user-test' })).json();
    if (started.session.id !== session) throw new Error('Session');
    const text = await Deno.readTextFile('sample-data/ptbxl-00038-lead-I.csv');
    const signal = text.trim().split(/\r?\n/).slice(1).map((l) =>
      Number(l.split(',').at(-1))
    );
    if (signal.length !== 5000 || !analyze(signal).valid) {
      throw new Error('Fixture');
    }
    for (let seq = 9; seq >= 0; seq--) {
      const p = {
        protocol_version: 1,
        device_id: device,
        session_id: session,
        sequence: seq,
        first_sample_index: seq * 500,
        sample_count: 500,
        sample_rate: 500,
        first_timestamp_us: seq * 1e6,
        timestamps_us: Array.from(
          { length: 500 },
          (_, i) => (seq * 500 + i) * 2000,
        ),
        raw_samples: signal.slice(seq * 500, seq * 500 + 500),
        lead_off: Array(500).fill(0),
        units: 'mV',
        source: 'replay',
        calibration_version: 'unverified',
        diagnostics: { missed_deadlines: 0, buffer_overflows: 0 },
      };
      if ((await call(1, p, { 'X-Device-Secret': 'wrong' })).status !== 401) {
        throw new Error('Bad secret accepted');
      }
      if (
        (await call(1, p, { 'X-Device-Secret': registered.secret })).status !==
          202
      ) throw new Error('Ingestion');
      if (
        (await call(1, p, { 'X-Device-Secret': registered.secret })).status !==
          202
      ) throw new Error('Retry');
    }
    if ((await call(2, {}, { Authorization: 'Bearer wrong' })).status !== 401) {
      throw new Error('Bad worker accepted');
    }
    const processed =
      await (await call(2, {}, { Authorization: 'Bearer worker-test' })).json();
    const r = result as {
      measurement: { valid: boolean; bpm: number };
      model: { status: string; scores: number[] };
    };
    if (
      processed.processed !== 1 || !r.measurement.valid || !r.measurement.bpm ||
      r.model.status !== 'valid' || r.model.scores.length !== 77 ||
      chunks.length !== 10
    ) throw new Error('Pipeline ' + JSON.stringify({ processed, result }));
  } finally {
    Deno.serve = serve;
    globalThis.fetch = originalFetch;
    for (const [k, v] of Object.entries(old)) {
      if (v === undefined) Deno.env.delete(k);
      else Deno.env.set(k, v);
    }
  }
});
