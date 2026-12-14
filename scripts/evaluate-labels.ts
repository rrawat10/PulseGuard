/** Offline external evaluation requires an independently reviewed diagnostic mapping. */
interface Row {
  id: string;
  patient_id: string;
  scores: number[];
  truth: number[];
}
const file = Deno.args[0];
if (!file) {
  throw Error('Provide a reviewed manifest JSON; see MODEL_EVALUATION.md');
}
const manifest = JSON.parse(await Deno.readTextFile(file));
if (
  !manifest.mapping_revision || !manifest.dataset || !manifest.model_revision ||
  !manifest.independence_statement
) {
  throw Error(
    'Dataset, model, mapping revisions and independence statement required',
  );
}
const threshold = manifest.threshold;
if (typeof threshold !== 'number' || threshold <= 0 || threshold >= 1) {
  throw Error('Prespecify a threshold in (0,1)');
}
const rows: Row[] = manifest.rows;
if (!Array.isArray(rows) || !rows.length) throw Error('No rows');
const seen = new Set<string>();
const counts = Array.from({ length: 77 }, () => ({ tp: 0, fp: 0, fn: 0 }));
for (const row of rows) {
  if (
    !row.id || !row.patient_id || seen.has(row.id) ||
    !Array.isArray(row.scores) || row.scores.length !== 77 ||
    row.scores.some((s) => !Number.isFinite(s) || s < 0 || s > 1) ||
    !Array.isArray(row.truth) || row.truth.some((c) =>
      !Number.isInteger(c) || c < 0 || c >= 77
    )
  ) throw Error('Malformed or duplicate evaluation row');
  seen.add(row.id);
  for (let c = 0; c < 77; c++) {
    const predicted = row.scores[c] >= threshold,
      actual = row.truth.includes(c);
    if (predicted && actual) counts[c].tp++;
    else if (predicted) counts[c].fp++;
    else if (actual) counts[c].fn++;
  }
}
const metrics = counts.map((v, class_id) => ({
  ...v,
  class_id,
  sensitivity: v.tp + v.fn ? v.tp / (v.tp + v.fn) : null,
  ppv: v.tp + v.fp ? v.tp / (v.tp + v.fp) : null,
  f1: 2 * v.tp + v.fp + v.fn ? 2 * v.tp / (2 * v.tp + v.fp + v.fn) : null,
}));
const total = counts.reduce(
  (a, b) => ({ tp: a.tp + b.tp, fp: a.fp + b.fp, fn: a.fn + b.fn }),
  { tp: 0, fp: 0, fn: 0 },
);
console.log(JSON.stringify(
  {
    dataset: manifest.dataset,
    mapping_revision: manifest.mapping_revision,
    model_revision: manifest.model_revision,
    independence_statement: manifest.independence_statement,
    threshold,
    records: rows.length,
    patients: new Set(rows.map((r) => r.patient_id)).size,
    micro_f1: 2 * total.tp + total.fp + total.fn
      ? 2 * total.tp / (2 * total.tp + total.fp + total.fn)
      : null,
    classes: metrics,
  },
  null,
  2,
));
