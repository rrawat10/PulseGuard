import { validateCalibration } from '../_shared/calibration.ts';
import {
  admin,
  body,
  endpoint,
  hash,
  identity,
  json,
} from '../_shared/http.ts';
endpoint(async (req) => {
  const user = await identity(req);
  const b = await body(req, 4000);
  const db = admin();
  if (b.action === 'register') {
    if (typeof b.name !== 'string' || !b.name.trim() || b.name.length > 80) {
      return json({ error: 'Device name required' }, 400);
    }
    const { count } = await db.from('pg_devices').select('id', {
      count: 'exact',
      head: true,
    }).eq('user_id', user.id);
    if ((count ?? 0) >= 10) return json({ error: 'Device limit' }, 429);
    const secret = crypto.randomUUID() + crypto.randomUUID();
    const { data, error } = await db.from('pg_devices').insert({
      user_id: user.id,
      name: b.name.trim(),
    }).select().single();
    if (error) throw error;
    const { error: secretError } = await db.from('pg_device_secrets').insert({
      device_id: data.id,
      secret_hash: await hash(secret),
    });
    if (secretError) {
      await db.from('pg_devices').delete().eq('id', data.id);
      throw secretError;
    }
    return json({ device: data, secret });
  }
  const { data: device } = await db.from('pg_devices').select('*').eq(
    'id',
    b.device_id,
  ).eq('user_id', user.id).single();
  if (!device) return json({ error: 'Device not found' }, 404);
  if (b.action === 'revoke') {
    const { error } = await db.from('pg_devices').update({ revoked: true }).eq(
      'id',
      device.id,
    );
    if (error) throw error;
    await db.from('pg_sessions').update({
      state: 'stopped',
      stopped_at: new Date().toISOString(),
    }).eq('device_id', device.id).eq('state', 'active');
    return json({ revoked: true });
  }
  if (b.action === 'start' && !device.revoked) {
    if (!['hardware', 'replay'].includes(b.source)) {
      return json({ error: 'Choose source' }, 400);
    }
    const calibration = b.source === 'hardware' && b.calibration
      ? validateCalibration(b.calibration)
      : null;
    const { data, error } = await db.from('pg_sessions').insert({
      device_id: device.id,
      user_id: user.id,
      source: b.source,
      calibration_version: calibration?.version ?? 'unverified',
      calibration,
    }).select().single();
    if (error) {
      return json(
        { error: 'Stop existing session before starting another' },
        409,
      );
    }
    return json({ session: data });
  }
  if (b.action === 'stop') {
    const { error } = await db.from('pg_sessions').update({
      state: 'stopped',
      stopped_at: new Date().toISOString(),
    }).eq('device_id', device.id).eq('user_id', user.id).eq('state', 'active');
    if (error) throw error;
    return json({ stopped: true });
  }
  return json({ error: 'Unsupported action' }, 400);
});
