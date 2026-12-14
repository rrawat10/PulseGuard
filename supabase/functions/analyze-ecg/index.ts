import { admin, body, endpoint, identity, json } from '../_shared/http.ts';
import { infer } from '../_shared/model.ts';
import { analyze } from '../_shared/dsp.ts';
endpoint(async (req) => {
  const user = await identity(req);
  const b = await body(req, 250000);
  const signal = b.signal;
  if (
    !Array.isArray(signal) || signal.length !== 5000 ||
    signal.some((v) =>
      typeof v !== 'number' || !Number.isFinite(v) || Math.abs(v) > 100
    )
  ) return json({ error: 'Expected 5,000 finite Lead I samples in mV' }, 400);
  if (b.units !== 'mV') {
    return json({ error: 'Confirm physical units in mV' }, 400);
  }
  const source = b.source === 'dataset' ? 'dataset' : 'upload';
  const measurement = analyze(signal, 500, { calibrated: true, units: 'mV' });
  if (!measurement.valid) {
    return json({
      measurement,
      model_status: 'low_quality',
      error: 'Signal quality prevents analysis',
    }, 422);
  }
  let result;
  try {
    result = await infer(signal);
  } catch {
    return json({
      measurement,
      model_status: 'unavailable',
      error: 'Model unavailable',
    }, 502);
  }
  const db = admin();
  const timestamp = new Date().toISOString();
  const { data: reading, error } = await db.from('ecg_readings').insert({
    user_id: user.id,
    reading_data: {
      raw: signal,
      timestamp,
      source,
      units: 'mV',
      measurement,
      model_version: 'M0hit18/my-ecg-model-77',
      provenance: source === 'dataset'
        ? 'PTB-XL Lead I; 12-lead reference annotations'
        : 'user supplied units',
    },
    sample_rate: 500,
    duration_seconds: 10,
  }).select('id').single();
  if (error || !reading) throw new Error('Could not save recording');
  const { error: saveError } = await db.from('disease_predictions').insert({
    user_id: user.id,
    ecg_reading_id: reading.id,
    prediction_result: {
      predictions: [result.prediction],
      scores: result.scores,
      semantics: 'uncalibrated sigmoid scores',
    },
    confidence_score: result.prediction.probability,
    predicted_conditions: [result.prediction.disease_name],
  });
  if (saveError) {
    await db.from('ecg_readings').delete().eq('id', reading.id);
    throw new Error('Could not save model result');
  }
  return json({
    ...result,
    measurement,
    reading_id: reading.id,
    model_status: 'valid',
  });
});
