import { infer } from '../supabase/functions/_shared/model.ts';
Deno.test('reject incomplete model input before fetch', async () => {
  try {
    await infer([1, 2]);
    throw new Error('accepted');
  } catch (e) {
    if (!(e instanceof Error) || !e.message.includes('5000')) throw e;
  }
});
Deno.test('preserve raw input and all sigmoid scores; reject malformed outputs', async () => {
  const original = fetch;
  const samples = Array.from({ length: 5000 }, (_, i) => Math.sin(i * .02));
  const scores = Array(77).fill(.01);
  scores[13] = .62;
  const valid = { class_id: 13, confidence: .62, predictions: scores };
  let result: unknown = valid;
  let sent: number[] = [];
  globalThis.fetch = async (_input, init) => {
    sent = JSON.parse(String(init?.body)).signal;
    return new Response(JSON.stringify(result), { status: 200 });
  };
  try {
    const value = await infer(samples);
    if (
      value.scores.length !== 77 || value.prediction.probability !== .62 ||
      JSON.stringify(sent) !== JSON.stringify(samples)
    ) throw Error('preprocessing or score changed');
    for (
      const invalid of [
        { ...valid, confidence: undefined },
        { ...valid, confidence: '0.62' },
        { ...valid, class_id: 0 },
        { ...valid, predictions: scores.slice(1) },
        { ...valid, predictions: scores.map((s, i) => i === 5 ? 2 : s) },
      ]
    ) {
      result = invalid;
      let rejected = false;
      try {
        await infer(samples);
      } catch {
        rejected = true;
      }
      if (!rejected) throw Error('accepted invalid response');
    }
  } finally {
    globalThis.fetch = original;
  }
});
