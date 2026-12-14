import { admin, body, endpoint, hash, json } from '../_shared/http.ts';
import { validatePacket } from '../_shared/protocol.ts';
endpoint(async (req) => {
  const secret = req.headers.get('X-Device-Secret');
  if (!secret || secret.length > 200) {
    return json({ error: 'Unauthorized' }, 401);
  }
  const packet = validatePacket(await body(req, 40000));
  const db = admin();
  const { data } = await db.from('pg_device_secrets').select('secret_hash').eq(
    'device_id',
    packet.device_id,
  ).single();
  // Fixed length SHA-256 digests; compare without early per-character exit.
  const digest = await hash(secret);
  let mismatch = data?.secret_hash?.length === 64 ? 0 : 1;
  for (let i = 0; i < 64; i++) {
    mismatch |= digest.charCodeAt(i) ^ (data?.secret_hash?.charCodeAt(i) ?? 0);
  }
  if (mismatch) return json({ error: 'Unauthorized' }, 401);
  const { data: ack, error } = await db.rpc('pg_ingest', { p: packet });
  if (error) {
    return json({ error: 'Session, continuity, rate or retry conflict' }, 409);
  }
  return json(ack, 202);
});
