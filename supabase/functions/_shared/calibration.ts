/** Off-body multi-point characterization. No ideal 3.3V/full-scale assumption. */
export interface Calibration {
  version: string;
  bench_verified: true;
  adc_knots: [number, number][];
  module_gain: number;
  output_offset_mv: number;
}
export function validateCalibration(c: unknown): Calibration {
  const x = c as Calibration;
  if (
    !x || x.bench_verified !== true || typeof x.version !== 'string' ||
    !/^[A-Za-z0-9_-]{1,80}$/.test(x.version) || x.version === 'unverified' ||
    !Number.isFinite(x.module_gain) || x.module_gain <= 0 ||
    x.module_gain > 10000 || !Number.isFinite(x.output_offset_mv) ||
    x.output_offset_mv < 0 || x.output_offset_mv > 3600 ||
    !Array.isArray(x.adc_knots) || x.adc_knots.length < 3 ||
    x.adc_knots.length > 32
  ) throw new Error('Invalid bench calibration');
  x.adc_knots.forEach((p, i) => {
    if (
      !Array.isArray(p) || p.length !== 2 || !Number.isInteger(p[0]) ||
      p[0] < 0 || p[0] > 4095 || !Number.isFinite(p[1]) || p[1] < 0 ||
      p[1] > 3600 ||
      (i && (p[0] <= x.adc_knots[i - 1][0] || p[1] <= x.adc_knots[i - 1][1]))
    ) throw new Error('Invalid calibration knots');
  });
  return x;
}
export function convertHardware(raw: number[], value: unknown): number[] {
  const c = validateCalibration(value);
  return raw.map((v) => {
    const hi = c.adc_knots.findIndex((k) => k[0] >= v);
    if (hi < 0 || v < c.adc_knots[0][0]) {
      throw new Error('ADC outside calibrated range');
    }
    if (hi === 0) {
      return (c.adc_knots[0][1] - c.output_offset_mv) / c.module_gain;
    }
    const [a, b] = [c.adc_knots[hi - 1], c.adc_knots[hi]];
    const output = a[1] + (v - a[0]) / (b[0] - a[0]) * (b[1] - a[1]);
    return (output - c.output_offset_mv) / c.module_gain;
  });
}
