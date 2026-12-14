import {
  convertHardware,
  validateCalibration,
} from '../supabase/functions/_shared/calibration.ts';
const calibration = {
  version: 'bench-1',
  bench_verified: true as const,
  adc_knots: [[500, 500], [1500, 1500], [2500, 2500]] as [number, number][],
  module_gain: 100,
  output_offset_mv: 1500,
};
Deno.test('bench LUT converts ADC output to input-referred mV', () => {
  const r = convertHardware([1000, 1500, 2000], calibration);
  if (JSON.stringify(r) !== '[-5,0,5]') throw Error('units');
});
Deno.test('reject unverified gain and extrapolation', () => {
  for (
    const run of [
      () => validateCalibration({ ...calibration, bench_verified: false }),
      () => convertHardware([3000], calibration),
      () => validateCalibration({ ...calibration, module_gain: 0 }),
    ]
  ) {
    let rejected = false;
    try {
      run();
    } catch {
      rejected = true;
    }
    if (!rejected) throw Error('unsafe conversion');
  }
});
