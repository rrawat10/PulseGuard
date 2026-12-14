import { CLASS_LABELS } from '../analyze-ecg/labels.ts';
export async function infer(signal: number[]) {
  if (signal.length !== 5000 || signal.some((x) => !Number.isFinite(x))) {
    throw new Error('Expected 5000 finite physical-unit samples');
  }
  const headers: Record<string, string> = {
    'Content-Type': 'application/json',
  };
  const token = Deno.env.get('HF_TOKEN');
  if (token) headers.Authorization = `Bearer ${token}`;
  const response = await fetch(
    Deno.env.get('HF_SPACE_URL') ||
      'https://M0hit18-my-ecg-model.hf.space/predict_ecg',
    {
      method: 'POST',
      headers,
      body: JSON.stringify({ signal }),
      signal: AbortSignal.timeout(60000),
    },
  );
  if (!response.ok) throw new Error(`Model unavailable (${response.status})`);
  const body = await response.json();
  const scores = body.predictions;
  if (
    !Array.isArray(scores) || scores.length !== 77 ||
    scores.some((x) =>
      typeof x !== 'number' || !Number.isFinite(x) || x < 0 || x > 1
    )
  ) throw new Error('Invalid model scores');
  const class_id = scores.indexOf(Math.max(...scores));
  if (
    body.class_id !== class_id || typeof body.confidence !== 'number' ||
    !Number.isFinite(body.confidence) ||
    Math.abs(body.confidence - scores[class_id]) > 1e-5
  ) throw new Error('Inconsistent model result');
  return {
    prediction: {
      class_id,
      disease_name: CLASS_LABELS[class_id],
      probability: scores[class_id],
    },
    scores,
  };
}
