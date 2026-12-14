import {
  analyze,
  StreamingDetector,
} from '../supabase/functions/_shared/dsp.ts';
function assert(v: unknown) {
  if (!v) throw new Error('Assertion failed');
}
for (const bpm of [40, 75, 150]) {
  for (const polarity of [1, -1]) {
    Deno.test(`synthetic ${bpm} polarity ${polarity}`, () => {
      const fs = 500;
      const x = Array.from({ length: 5000 }, (_, i) => {
        let y = .01 * Math.sin(i * .01);
        for (let p = 500; p < 4900; p += fs * 60 / bpm) {
          y += polarity * Math.exp(-(((i - p) / 8) ** 2));
        }
        return y;
      });
      const result = analyze(x);
      assert(result.valid);
      assert(Math.abs(result.bpm! - bpm) < 3);
    });
  }
}
Deno.test('quality gates', () => {
  assert(!analyze(Array(5000).fill(0)).valid);
  assert(!analyze(Array(5000).fill(1), 500, { leadOff: true }).valid);
  assert(!analyze(Array(5000).fill(1), 500, { missing: true }).valid);
});
Deno.test('stream emits unique absolute peaks', () => {
  const d = new StreamingDetector();
  const peaks: number[] = [];
  for (let k = 0; k < 12; k++) {
    const x = Array.from(
      { length: 500 },
      (_, j) => Math.exp(-(((j - 250) / 8) ** 2)),
    );
    peaks.push(...d.push(x, k * 500).rPeaks);
  }
  assert(new Set(peaks).size === peaks.length);
  assert(peaks.length >= 9);
});
Deno.test('deterministic noise and drift do not fabricate BPM for flatline', () => {
  const noise = Array.from(
    { length: 5000 },
    (_, i) => ((i * 104729) % 997) / 997 - .5,
  );
  if (analyze(noise).valid) throw new Error('noise accepted');
});
Deno.test('irregular inverted beat indices remain localized', () => {
  const positions = [500, 900, 1500, 2050, 2400, 3000, 3550, 4100, 4600];
  const x = Array.from(
    { length: 5000 },
    (_, i) =>
      positions.reduce(
        (s, p) => s - Math.exp(-(((i - p) / 8) ** 2)),
        .05 * Math.sin(i * .005),
      ),
  );
  const r = analyze(x);
  for (const p of positions) {
    if (!r.rPeaks.some((q) => Math.abs(q - p) < 40)) {
      throw new Error(`missed ${p}`);
    }
  }
});
