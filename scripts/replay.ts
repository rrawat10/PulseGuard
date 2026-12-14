/** Development-only recorded replay; never sends notifications. */
import {
  type Packet,
  validatePacket,
} from '../supabase/functions/_shared/protocol.ts';
const url = Deno.env.get('PG_DEV_FUNCTIONS_URL') ??
  'http://127.0.0.1:54321/functions/v1';
if (!['localhost', '127.0.0.1'].includes(new URL(url).hostname)) {
  throw new Error(
    'Replay client accepts isolated localhost development infrastructure only',
  );
}
const device_id = Deno.env.get('PG_DEVICE_ID')!,
  session_id = Deno.env.get('PG_SESSION_ID')!,
  secret = Deno.env.get('PG_DEVICE_SECRET')!;
if (!device_id || !session_id || !secret) {
  throw new Error(
    'Provision a replay device/session and set PG_DEVICE_ID, PG_SESSION_ID, PG_DEVICE_SECRET',
  );
}
const text = await Deno.readTextFile(
  Deno.args[0] ?? 'sample-data/ptbxl-00038-lead-I.csv',
);
const lines = text.trim().split(/\r?\n/);
if (/sample|voltage|time/i.test(lines[0])) lines.shift();
const raw = lines.map((l) => Number(l.split(',').at(-1)));
if (raw.length !== 5000 || raw.some((x) => !Number.isFinite(x))) {
  throw Error('Expected 5000 mV samples');
}
console.log(
  'RECORDED DEVELOPMENT REPLAY; explicit replay source; no personal hardware history',
);
for (let sequence = 0; sequence < 10; sequence++) {
  const first_sample_index = sequence * 500,
    first_timestamp_us = first_sample_index * 2000;
  const p: Packet = {
    protocol_version: 1,
    device_id,
    session_id,
    sequence,
    first_sample_index,
    sample_count: 500,
    sample_rate: 500,
    first_timestamp_us,
    timestamps_us: Array.from(
      { length: 500 },
      (_, i) => first_timestamp_us + i * 2000,
    ),
    raw_samples: raw.slice(first_sample_index, first_sample_index + 500),
    lead_off: Array(500).fill(0),
    units: 'mV',
    calibration_version: 'unverified',
    source: 'replay',
    diagnostics: { missed_deadlines: 0, buffer_overflows: 0 },
  };
  validatePacket(p);
  let accepted = false;
  for (let attempt = 0; attempt < 4; attempt++) {
    const response = await fetch(`${url}/ingest-ecg`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        'X-Device-Secret': secret,
      },
      body: JSON.stringify(p),
    });
    await response.body?.cancel();
    if (response.ok) {
      accepted = true;
      break;
    }
    if (response.status >= 400 && response.status < 500) {
      throw Error(`Ingest rejected ${response.status}`);
    }
    await new Promise((r) => setTimeout(r, 1000 * 2 ** attempt));
  }
  if (!accepted) throw Error('Retry budget exhausted');
  console.log(`Persisted packet ${sequence}`);
  await new Promise((r) => setTimeout(r, 1000));
}
