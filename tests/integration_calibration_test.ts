import {
  convertHardware,
  validateCalibration,
} from '../supabase/functions/_shared/calibration.ts';
import { analyze } from '../supabase/functions/_shared/dsp.ts';
const c = {
  version: 'bench-1',
  bench_verified: true as const,
  adc_knots: [[100, 200], [1000, 1000], [2000, 2000]] as [number, number][],
  module_gain: 100,
  output_offset_mv: 1000,
};
const reject = (f: () => unknown) => {
  try {
    f();
  } catch {
    return;
  }
  throw new Error('Expected rejection');
};
Deno.test('piecewise ADC mapping and measured module gain preserves physical units', () => {
  const v = convertHardware([100, 550, 1000, 1500, 2000], c);
  if (JSON.stringify(v) !== JSON.stringify([-8, -4, 0, 5, 10])) {
    throw new Error(JSON.stringify(v));
  }
});
Deno.test('calibration refuses extrapolation, missing verification and unordered knots', () => {
  reject(() => convertHardware([99], c));
  reject(() => convertHardware([2001], c));
  reject(() => validateCalibration({ ...c, bench_verified: false }));
  reject(() =>
    validateCalibration({
      ...c,
      adc_knots: [[100, 200], [100, 300], [1000, 900]],
    })
  );
});
Deno.test('uncalibrated hardware and lead-off never yield current BPM', () => {
  const s = Array.from({ length: 5000 }, (_, i) => Math.sin(i / 100));
  for (
    const opts of [{ calibrated: false, units: 'adc_counts' }, {
      leadOff: true,
    }]
  ) {
    const r = analyze(s, 500, opts);
    if (r.valid || r.bpm !== null) throw new Error('Invalid quality accepted');
  }
});
