/** Causal, Pan–Tompkins-inspired energy detector. Not the canonical algorithm. */
export interface Options {
  leadOff?: boolean;
  missing?: boolean;
  calibrated?: boolean;
  units?: string;
}
export function analyze(signal: number[], fs = 500, options: Options = {}) {
  const reasons: string[] = [];
  if (!Number.isFinite(fs) || fs < 100 || fs > 2000) {
    throw new Error('Unsupported sample rate');
  }
  if (signal.length < fs * 2) reasons.push('insufficient_duration');
  if (signal.some((x) => !Number.isFinite(x))) reasons.push('invalid_samples');
  if (options.leadOff) reasons.push('lead_off');
  if (options.missing) reasons.push('sampling_gap');
  if (options.calibrated === false) reasons.push('uncalibrated');
  const n = signal.length,
    mean = signal.reduce((a, b) => a + b, 0) / Math.max(1, n);
  const range = signal.reduce((a, b) => Math.max(a, b), -Infinity) -
    signal.reduce((a, b) => Math.min(a, b), Infinity);
  if (!(range > 1e-8)) reasons.push('flatline');
  if (
    options.units === 'adc_counts' &&
    signal.filter((x) => x <= 0 || x >= 4095).length > n * .01
  ) reasons.push('clipping');
  // RBJ Butterworth biquads (Q=1/sqrt(2)), 5Hz highpass then18Hz lowpass.
  function biquad(x: number[], cutoff: number, highpass: boolean) {
    const w = 2 * Math.PI * cutoff / fs,
      c = Math.cos(w),
      alpha = Math.sin(w) / Math.SQRT2;
    const a0 = 1 + alpha, a1 = -2 * c / a0, a2 = (1 - alpha) / a0;
    const b0 = (highpass ? (1 + c) : (1 - c)) / 2 / a0,
      b1 = (highpass ? -(1 + c) : (1 - c)) / a0,
      b2 = b0;
    let x1 = 0, x2 = 0, y1 = 0, y2 = 0;
    return x.map((v) => {
      const y = b0 * v + b1 * x1 + b2 * x2 - a1 * y1 - a2 * y2;
      x2 = x1;
      x1 = v;
      y2 = y1;
      y1 = y;
      return y;
    });
  }
  const filtered = biquad(biquad(signal, 5, true), 18, false),
    energy = filtered.map((v, i) => (i ? v - filtered[i - 1] : 0) ** 2);
  let sum = 0;
  const width = Math.max(1, Math.round(.12 * fs));
  // Compute integrated energy independently to retain squared derivative values.
  const integrated: number[] = [];
  sum = 0;
  for (let i = 0; i < n; i++) {
    sum += energy[i];
    if (i >= width) sum -= energy[i - width];
    integrated.push(sum / width);
  }
  const sorted = [...integrated].sort((a, b) => a - b);
  let noise = sorted[Math.floor(n * .5)] || 0,
    peak = sorted[Math.floor(n * .98)] || 0;
  const rPeaks: number[] = [];
  const refractory = Math.round(.25 * fs);
  for (let i = 1; i < n - 1; i++) {
    if (
      integrated[i] < integrated[i - 1] || integrated[i] <= integrated[i + 1]
    ) continue;
    const value = integrated[i], threshold = noise + .25 * (peak - noise);
    if (value <= threshold) {
      noise = .125 * value + .875 * noise;
      continue;
    }
    let r = Math.max(0, i - width), amplitude = -1;
    for (let j = Math.max(0, i - width); j <= i; j++) {
      const a = Math.abs(signal[j] - mean);
      if (a > amplitude) {
        amplitude = a;
        r = j;
      }
    }
    if (!rPeaks.length || r - rPeaks[rPeaks.length - 1] >= refractory) {
      rPeaks.push(r);
      peak = .125 * value + .875 * peak;
    }
  }
  const rr = rPeaks.slice(1).map((p, i) => (p - rPeaks[i]) / fs).filter((t) =>
    t >= .25 && t <= 3
  );
  if (rr.length < 2) reasons.push('insufficient_reliable_beats');
  let drift = 0;
  for (let i = 0; i + fs < n; i += fs) {
    const segment = signal.slice(i, i + fs);
    const m = segment.reduce((a, b) => a + b, 0) / segment.length;
    drift = Math.max(drift, Math.abs(m - mean));
  }
  let roughness = 0;
  for (let i = 1; i < n; i++) roughness += (signal[i] - signal[i - 1]) ** 2;
  if (range > 0 && Math.sqrt(roughness / Math.max(1, n - 1)) / range > .2) {
    reasons.push('excessive_noise');
  }
  if (range > 0 && drift / range > .4) reasons.push('baseline_drift');
  const median = [...rr].sort((a, b) => a - b)[Math.floor(rr.length / 2)];
  const valid = reasons.length === 0;
  return {
    bpm: valid ? 60 / median : null,
    rPeaks,
    rr,
    timestamps: rPeaks.map((p) => p / fs),
    valid,
    quality: valid ? 'usable' : 'unavailable',
    reasons,
    filtered,
  };
}
/** Rolling context avoids boundary transients. Emits peaks only once after 250ms lookahead. */
export class StreamingDetector {
  private samples: number[] = [];
  private start = 0;
  private emitted = -1;
  private next = 0;
  constructor(private fs = 500) {}
  push(values: number[], firstIndex = this.next) {
    if (firstIndex !== this.next) {
      this.samples = [];
      this.start = firstIndex;
      this.emitted = firstIndex - 1;
    }
    this.samples.push(...values);
    this.next = firstIndex + values.length;
    const result = analyze(this.samples, this.fs);
    const rPeaks = result.rPeaks.map((p) => p + this.start).filter((p) =>
      p > this.emitted && p < this.next - this.fs * .25
    );
    if (rPeaks.length) this.emitted = rPeaks[rPeaks.length - 1];
    const discard = Math.max(0, this.samples.length - this.fs * 12);
    this.samples = this.samples.slice(discard);
    this.start += discard;
    return { ...result, rPeaks };
  }
}
