import { infer } from '../supabase/functions/_shared/model.ts';
if (!Deno.args.includes('--real')) {
  throw new Error(
    'Pass --real for an optional public hosted-model smoke check (no database writes)',
  );
}
const text = await Deno.readTextFile('sample-data/ptbxl-00038-lead-I.csv');
const signal = text.trim().split(/\r?\n/).slice(1).map((line) =>
  Number(line.split(',').at(-1))
);
const started = performance.now();
const result = await infer(signal);
console.log(JSON.stringify({
  elapsed_ms: Math.round(performance.now() - started),
  score_count: result.scores.length,
  prediction: result.prediction,
  semantics: 'uncalibrated sigmoid score, no diagnosis',
}));
