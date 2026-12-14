export interface Packet {
  protocol_version: 1;
  device_id: string;
  session_id: string;
  sequence: number;
  first_sample_index: number;
  sample_count: 500;
  sample_rate: 500;
  first_timestamp_us: number;
  timestamps_us: number[];
  raw_samples: number[];
  lead_off: number[];
  units: 'adc_counts' | 'mV';
  calibration_version: string;
  source: 'hardware' | 'replay';
  diagnostics: { missed_deadlines: number; buffer_overflows: number };
}
const uuid = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
export function validatePacket(value: unknown): Packet {
  if (!value || typeof value !== 'object') throw new Error('Invalid packet');
  const p = value as Packet;
  const uint = (n: number) => Number.isSafeInteger(n) && n >= 0;
  if (
    p.protocol_version !== 1 || !uuid.test(p.device_id) ||
    !uuid.test(p.session_id) ||
    !uint(p.sequence) || !uint(p.first_sample_index) ||
    p.first_sample_index % 500 !== 0 ||
    p.sequence !== p.first_sample_index / 500 || p.sample_count !== 500 ||
    p.sample_rate !== 500 ||
    !['hardware', 'replay'].includes(p.source) ||
    !['adc_counts', 'mV'].includes(p.units) ||
    (p.source === 'hardware' && p.units !== 'adc_counts') ||
    typeof p.calibration_version !== 'string' ||
    p.calibration_version.length > 80 ||
    !p.calibration_version || !uint(p.first_timestamp_us)
  ) throw new Error('Invalid protocol metadata');
  for (const key of ['raw_samples', 'timestamps_us', 'lead_off'] as const) {
    if (!Array.isArray(p[key]) || p[key].length !== 500) {
      throw new Error('Expected 500 samples');
    }
  }
  if (
    !p.raw_samples.every((n) =>
      typeof n === 'number' && Number.isFinite(n) &&
      (p.units === 'adc_counts' ? uint(n) && n <= 4095 : Math.abs(n) <= 100)
    )
  ) throw new Error('Invalid samples');
  if (!p.lead_off.every((n) => uint(n) && n <= 3)) {
    throw new Error('Invalid lead-off');
  }
  if (
    p.timestamps_us[0] !== p.first_timestamp_us ||
    !p.timestamps_us.every((n, i) =>
      uint(n) && (!i || n > p.timestamps_us[i - 1])
    )
  ) throw new Error('Invalid timing');
  if (
    !p.diagnostics || !uint(p.diagnostics.missed_deadlines) ||
    !uint(p.diagnostics.buffer_overflows)
  ) throw new Error('Invalid diagnostics');
  return p;
}
export function assemble(packets: Packet[]) {
  if (packets.length !== 10) throw new Error('Incomplete window');
  const ordered = [...packets].sort((a, b) => a.sequence - b.sequence);
  ordered.forEach((p, i) => {
    validatePacket(p);
    if (
      p.session_id !== ordered[0].session_id ||
      p.device_id !== ordered[0].device_id ||
      p.source !== ordered[0].source || p.units !== ordered[0].units ||
      p.calibration_version !== ordered[0].calibration_version ||
      p.sequence !== ordered[0].sequence + i ||
      p.first_sample_index !== ordered[0].first_sample_index + i * 500 ||
      p.lead_off.some(Boolean) ||
      p.diagnostics.missed_deadlines !==
        ordered[0].diagnostics.missed_deadlines ||
      p.diagnostics.buffer_overflows !==
        ordered[0].diagnostics.buffer_overflows ||
      p.timestamps_us.some((t, j) =>
        j && Math.abs(t - p.timestamps_us[j - 1] - 2000) > 500
      ) ||
      (i &&
        Math.abs(
            p.first_timestamp_us - ordered[i - 1].timestamps_us[499] - 2000,
          ) > 500)
    ) throw new Error('Discontinuous or invalid acquisition');
  });
  return { signal: ordered.flatMap((p) => p.raw_samples), packet: ordered[0] };
}
