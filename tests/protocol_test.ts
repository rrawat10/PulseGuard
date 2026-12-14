import {
  assemble,
  type Packet,
  validatePacket,
} from '../supabase/functions/_shared/protocol.ts';
function packet(sequence = 0): Packet {
  return {
    protocol_version: 1,
    device_id: '00000000-0000-0000-0000-000000000001',
    session_id: '00000000-0000-0000-0000-000000000002',
    sequence,
    first_sample_index: sequence * 500,
    sample_count: 500,
    sample_rate: 500,
    first_timestamp_us: sequence * 1000000,
    timestamps_us: Array.from(
      { length: 500 },
      (_, i) => (sequence * 500 + i) * 2000,
    ),
    raw_samples: Array(500).fill(2048),
    lead_off: Array(500).fill(0),
    units: 'adc_counts',
    source: 'hardware',
    calibration_version: 'unverified',
    diagnostics: { missed_deadlines: 0, buffer_overflows: 0 },
  };
}
function reject(fn: () => unknown) {
  try {
    fn();
  } catch {
    return;
  }
  throw new Error('Expected rejection');
}
Deno.test('valid protocol and 5000 sample out-of-order assembly', () => {
  validatePacket(packet());
  if (
    assemble(Array.from({ length: 10 }, (_, i) => packet(9 - i))).signal
      .length !== 5000
  ) throw new Error('size');
});
Deno.test('reject malformed metadata, nonfinite samples, units and bounds', () => {
  for (
    const patch of [
      { protocol_version: 2 },
      { sample_rate: 250 },
      { first_sample_index: 1 },
      { device_id: 'x' },
      { units: 'mV' },
      { sequence: -1 },
      { sample_count: 499 },
    ]
  ) reject(() => validatePacket({ ...packet(), ...patch }));
  const p = packet();
  p.raw_samples[0] = NaN;
  reject(() => validatePacket(p));
  p.raw_samples[0] = 4096;
  reject(() => validatePacket(p));
});
Deno.test('missing, duplicate and cross-session packets cannot form window', () => {
  const p = Array.from({ length: 10 }, (_, i) => packet(i));
  reject(() => assemble(p.slice(1)));
  p[9] = packet(8);
  reject(() => assemble(p));
  p[9] = packet(9);
  p[9].session_id = '00000000-0000-0000-0000-000000000003';
  reject(() => assemble(p));
});
Deno.test('lead-off, timing gap, overflow and missed deadlines invalidate assembly', () => {
  for (const kind of ['lead', 'time', 'overflow', 'missed']) {
    const p = Array.from({ length: 10 }, (_, i) => packet(i));
    if (kind === 'lead') p[2].lead_off[1] = 1;
    if (kind === 'time') p[2].timestamps_us[3] += 900;
    if (kind === 'overflow') p[2].diagnostics.buffer_overflows = 1;
    if (kind === 'missed') p[2].diagnostics.missed_deadlines = 1;
    reject(() => assemble(p));
  }
});
Deno.test('fully contiguous acquisition recovers after stable historical loss counters', () => {
  const p = Array.from({ length: 10 }, (_, i) => packet(i + 20));
  p.forEach((chunk) => {
    chunk.diagnostics.missed_deadlines = 3;
    chunk.diagnostics.buffer_overflows = 2;
  });
  if (assemble(p).signal.length !== 5000) {
    throw Error('Old counters blocked recovered data');
  }
  p[5].diagnostics.missed_deadlines++;
  reject(() => assemble(p));
});
