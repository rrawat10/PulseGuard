import { convertHardware } from '../_shared/calibration.ts';
import { admin, endpoint, json } from '../_shared/http.ts';
import { assemble, type Packet } from '../_shared/protocol.ts';
import { analyze } from '../_shared/dsp.ts';
import { infer } from '../_shared/model.ts';
endpoint(async (req) => {
  const key = Deno.env.get('ECG_WORKER_SECRET');
  if (!key || req.headers.get('Authorization') !== `Bearer ${key}`) {
    return json({ error: 'Unauthorized' }, 401);
  }
  const db = admin();
  const { data: jobs, error } = await db.rpc('pg_claim');
  if (error) throw error;
  const job = jobs?.[0];
  if (!job) return json({ processed: 0 });
  try {
    const { data: chunks, error: chunkError } = await db.from('pg_chunks')
      .select('packet').eq('session_id', job.session_id).gte(
        'sequence',
        job.window_index,
      ).lte('sequence', job.window_index + 9).order('sequence');
    if (chunkError) throw chunkError;
    let result;
    let retryModel = false;
    try {
      const { signal, packet } = assemble(
        (chunks ?? []).map((c) => c.packet as Packet),
      );
      const { data: session } = await db.from('pg_sessions').select(
        'calibration',
      ).eq('id', job.session_id).single();
      let physical = signal,
        calibrated = packet.units === 'mV' && packet.source === 'replay';
      if (packet.source === 'hardware' && session?.calibration) {
        try {
          physical = convertHardware(signal, session.calibration);
          calibrated = true;
        } catch { /* Fail closed on extrapolation or invalid calibration. */ }
      }
      const measurement = analyze(physical, 500, {
        calibrated,
        units: calibrated ? 'mV' : packet.units,
      });
      if (
        packet.source === 'hardware' &&
        signal.filter((v) => v <= 0 || v >= 4095).length > signal.length * .01
      ) {
        measurement.valid = false;
        measurement.bpm = null;
        measurement.quality = 'unavailable';
        measurement.reasons.push('clipping');
      }
      let model: unknown = {
        status: calibrated
          ? (measurement.valid ? 'not_scheduled' : 'low_quality')
          : 'not_calibrated',
      };
      if (
        measurement.valid && calibrated && packet.source === 'replay' &&
        job.window_index % 10 === 0
      ) {
        // Physical training input units have not been established. Replay exploration is explicit.
        if (Deno.env.get('ECG_REPLAY_MODEL_ENABLED') === 'true') {
          try {
            model = {
              status: 'valid',
              ...await infer(signal),
              version: 'M0hit18/my-ecg-model-77',
            };
          } catch {
            model = {
              status: 'unavailable',
              reason: 'Model service unavailable; bounded retry',
            };
            retryModel = true;
          }
        } else {model = {
            status: 'inconclusive',
            reason:
              'Replay model exploration disabled; training units unresolved',
          };}
      }
      if (packet.source === 'hardware') {
        model = {
          status: 'not_calibrated',
          reason:
            'Model training units remain unverified, even after bench amplitude calibration',
        };
      }
      result = { measurement, model };
    } catch (e) {
      if (
        e instanceof Error &&
        /Discontinuous|Incomplete|Invalid|Expected/.test(e.message)
      ) {
        result = {
          measurement: {
            valid: false,
            bpm: null,
            rPeaks: [],
            rr: [],
            quality: 'unavailable',
            reasons: ['sampling_gap_or_invalid_acquisition'],
          },
          model: { status: 'low_quality' },
        };
      } else throw e;
    }
    const { data: committed, error: finishError } = await db.rpc('pg_finish', {
      j: job.id,
      t: job.lease_token,
      result,
      err: retryModel ? 'Model service unavailable' : null,
    });
    if (finishError || !committed) throw new Error('Lease lost');
    return json({ processed: 1 });
  } catch {
    const { error: retryError } = await db.rpc('pg_finish', {
      j: job.id,
      t: job.lease_token,
      result: null,
      err: 'Processing failed; retry scheduled',
    });
    return json({ processed: 0, retry: !retryError }, 502);
  }
});
