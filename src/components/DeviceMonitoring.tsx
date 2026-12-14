import {
  convertHardware,
  validateCalibration,
} from '../../supabase/functions/_shared/calibration';
import { analyze } from '../../supabase/functions/_shared/dsp';
import { useCallback, useEffect, useMemo, useState } from 'react';
import {
  monitoring,
  type MonitoringResult,
} from '@/integrations/supabase/monitoring';
import { supabase } from '@/integrations/supabase/client';
import { useAuth } from '@/hooks/useAuth';
import { Button } from './ui/button';
import ECGCanvas, { type PlotSample } from './ECGCanvas';
import type { Packet } from '../../supabase/functions/_shared/protocol';
interface Device {
  id: string;
  name: string;
  revoked: boolean;
}
interface Session {
  id: string;
  source: string;
  state: string;
  calibration_version: string;
  calibration?: unknown;
}
export default function DeviceMonitoring(
  { setup = false }: { setup?: boolean },
) {
  const [latestModel, setLatestModel] = useState<MonitoringResult | null>(null);
  const [calibrationText, setCalibrationText] = useState(''),
    [attested, setAttested] = useState(false),
    [view, setView] = useState('raw');
  const { user } = useAuth();
  const [devices, setDevices] = useState<Device[]>([]),
    [device, setDevice] = useState(''),
    [session, setSession] = useState<Session | null>(null),
    [samples, setSamples] = useState<PlotSample[]>([]),
    [packet, setPacket] = useState<Packet | null>(null),
    [result, setResult] = useState<MonitoringResult | null>(null),
    [error, setError] = useState(''),
    [secret, setSecret] = useState(''),
    [name, setName] = useState('ESP32'),
    [source, setSource] = useState('hardware'),
    [updated, setUpdated] = useState(0),
    [now, setNow] = useState(Date.now()),
    [busy, setBusy] = useState(false),
    [missing, setMissing] = useState(0);
  const load = useCallback(async () => {
    if (!user) return;
    const { data, error } = await monitoring.from('pg_devices').select('*').eq(
      'user_id',
      user.id,
    ).order('created_at');
    if (error) {
      setError('Device service unavailable. Apply development migrations.');
    } else setDevices(data ?? []);
  }, [user]);
  useEffect(() => {
    void load();
  }, [load]);
  useEffect(() => {
    setSession(null);
    setSamples([]);
    setResult(null);
    setPacket(null);
    setUpdated(0);
    if (!device || !user) return;
    let active = true;
    const refresh = async () => {
      const { data } = await monitoring.from('pg_sessions').select('*').eq(
        'device_id',
        device,
      ).eq('user_id', user.id).eq('state', 'active').maybeSingle();
      if (active) setSession(data);
    };
    void refresh();
    const t = setInterval(refresh, 5000);
    return () => {
      active = false;
      clearInterval(t);
    };
  }, [device, user]);
  useEffect(() => {
    const t = setInterval(() => setNow(Date.now()), 1000);
    return () => clearInterval(t);
  }, []);
  const sid = session?.id;
  useEffect(() => {
    setSamples([]);
    setPacket(null);
    setResult(null);
    setLatestModel(null);
    setUpdated(0);
    setMissing(0);
    if (!sid || !user) return;
    let active = true;
    let running = false;
    const refresh = async () => {
      if (running) return;
      running = true;
      try {
        const { data, error } = await monitoring.from('pg_chunks').select('*')
          .eq('user_id', user.id).eq('session_id', sid).order('sequence', {
            ascending: false,
          }).limit(10);
        if (!active) return;
        if (error) {
          setError('Signal recovery failed');
          return;
        }
        const rows = (data ?? []).reverse();
        const list: PlotSample[] = [];
        let prev = -1, gaps = 0, previousTime: number | null = null;
        for (const row of rows) {
          const p = row.packet as Packet;
          if (prev >= 0 && p.first_sample_index !== prev + 1) {
            list.push({ index: prev + 1, value: null });
            gaps += p.first_sample_index - prev - 1;
          }
          p.raw_samples.forEach((v, i) =>
            list.push({
              index: p.first_sample_index + i,
              value: p.lead_off[i] ||
                  (i &&
                    Math.abs(
                        p.timestamps_us[i] - p.timestamps_us[i - 1] - 2000,
                      ) > 500) ||
                  (!i && previousTime !== null &&
                    Math.abs(p.timestamps_us[0] - previousTime - 2000) > 500)
                ? null
                : v,
            })
          );
          prev = p.first_sample_index + 499;
          previousTime = p.timestamps_us[499];
        }
        setSamples(list);
        setMissing(gaps);
        const last = rows.at(-1);
        if (!last) {
          setPacket(null);
          setUpdated(0);
        }
        if (last) {
          setPacket(last.packet as Packet);
          setUpdated(new Date(last.created_at).getTime());
        }
        const r = await monitoring.from('pg_results').select('*').eq(
          'user_id',
          user.id,
        ).eq('session_id', sid).order('first_sample_index', {
          ascending: false,
        }).limit(6);
        if (active) {
          setResult(r.data?.[0] ?? null);
          setLatestModel(
            r.data?.find((row) => row.model.status !== 'not_scheduled') ?? null,
          );
        }
      } finally {
        running = false;
      }
    };
    void refresh();
    const t = setInterval(refresh, 3000);
    const channel = monitoring.channel(`monitor-${sid}`).on(
      'postgres_changes',
      {
        event: 'INSERT',
        schema: 'public',
        table: 'pg_chunks',
        filter: `session_id=eq.${sid}`,
      },
      () => void refresh(),
    ).on('postgres_changes', {
      event: '*',
      schema: 'public',
      table: 'pg_results',
      filter: `session_id=eq.${sid}`,
    }, () => void refresh()).subscribe((status) => {
      if (status === 'SUBSCRIBED') void refresh();
    });
    return () => {
      active = false;
      clearInterval(t);
      void monitoring.removeChannel(channel);
    };
  }, [sid, user]);
  const action = async (action: string) => {
    setBusy(true);
    setError('');
    try {
      let calibration;
      if (action === 'start' && calibrationText.trim()) {
        if (!attested) {
          throw new Error('Attest completed off-body bench calibration first');
        }
        calibration = validateCalibration(JSON.parse(calibrationText));
      }
      const { data, error } = await supabase.functions.invoke(
        'device-management',
        { body: { action, name, device_id: device, source, calibration } },
      );
      if (error || data?.error) {
        throw new Error(data?.error || 'Device request failed');
      }
      if (data.secret) {
        setSecret(data.secret);
        setDevice(data.device.id);
      }
      if (data.session) setSession(data.session);
      if (action === 'stop' || action === 'revoke') {
        setSession(null);
        setSamples([]);
        setPacket(null);
        setResult(null);
      }
      await load();
    } catch (e) {
      setError(e instanceof Error ? e.message : 'Request failed');
    } finally {
      setBusy(false);
    }
  };
  const display = useMemo(() => {
    if (view === 'raw') {
      return {
        samples,
        units: packet?.units ?? 'adc_counts (uncalibrated)',
        error: '',
      };
    }
    try {
      if (samples.some((s) => s.value === null)) {
        throw new Error('Filtered view unavailable across gaps');
      }
      const physical = packet?.units === 'adc_counts'
        ? convertHardware(samples.map((s) => s.value!), session?.calibration)
        : samples.map((s) => s.value!);
      const filtered =
        analyze(physical, 500, { units: 'mV', calibrated: true }).filtered;
      return {
        samples: samples.map((s, i) => ({ ...s, value: filtered[i] })),
        units: 'mV (QRS filtered)',
        error: '',
      };
    } catch {
      return {
        samples: [],
        units: 'mV',
        error:
          'Verified calibration and contiguous samples required for filtered view',
      };
    }
  }, [samples, packet, session, view]);
  const modelCurrent = latestModel &&
    now - new Date(latestModel.created_at).getTime() < 30000;
  const stale = !sid || !updated || now - updated > 5000,
    m = result?.measurement,
    current = !stale && result &&
      now - new Date(result.created_at).getTime() < 30000;
  return (
    <section className='soft-panel my-6 p-6'>
      <p className='eyebrow'>{setup ? 'Device setup' : 'Live Device'}</p>
      <h2 className='mt-1 text-xl font-semibold'>ESP32 monitoring</h2>
      <p className='my-3 text-sm text-slate-500'>
        Research prototype. Off-body bench testing until electrical safety and
        calibration are verified. Contacts are not automatically notified.
      </p>
      {setup && (
        <div className='my-4 flex flex-wrap gap-3'>
          <input
            aria-label='Device name'
            className='rounded border p-2'
            value={name}
            onChange={(e) => setName(e.target.value)}
          />
          <Button disabled={busy} onClick={() => void action('register')}>
            Register device
          </Button>
        </div>
      )}
      {secret && (
        <div role='status' className='my-3 break-all rounded bg-blue-50 p-3'>
          <p>Copy device secret into ignored firmware secrets.h. Shown once.</p>
          <code>{secret}</code>
          <Button
            variant='outline'
            onClick={() =>
              setSecret('')}
          >
            Dismiss
          </Button>
        </div>
      )}
      <details className='my-3'>
        <summary>Advanced off-body bench calibration</summary>
        <p className='my-2 text-sm'>
          Leave blank for unverified raw ADC acquisition. Use measured
          ADC/output-voltage knots and measured module gain/offset. Set firmware
          PG_CALIBRATION_VERSION to this version. Hardware model inference stays
          blocked until training units are verified.
        </p>
        <textarea
          aria-label='Bench calibration JSON'
          className='w-full rounded border p-2 font-mono text-xs'
          rows={5}
          value={calibrationText}
          onChange={(e) => setCalibrationText(e.target.value)}
          placeholder={'{"version":"bench-1","bench_verified":true,"adc_knots":[[100,100],[2000,1600],[4000,3000]],"module_gain":100,"output_offset_mv":1500}'}
        />
        <label className='flex items-start gap-2 text-sm'>
          <input
            type='checkbox'
            checked={attested}
            onChange={(e) => setAttested(e.target.checked)}
          />I verified these values using an off-body bench source and measuring
          equipment; example values are not calibration.
        </label>
      </details>
      <div className='my-4 flex flex-wrap gap-3'>
        <select
          aria-label='Registered device'
          value={device}
          onChange={(e) => setDevice(e.target.value)}
          className='max-w-full rounded border p-2'
        >
          <option value=''>Select device</option>
          {devices.map((d) => (
            <option key={d.id} value={d.id} disabled={d.revoked}>
              {d.name}
              {d.revoked ? ' (revoked)' : ''}
            </option>
          ))}
        </select>
        <select
          aria-label='Session source'
          value={source}
          onChange={(e) => setSource(e.target.value)}
          className='rounded border p-2'
        >
          <option value='hardware'>Hardware</option>
          <option value='replay'>Dataset replay</option>
        </select>
        <Button
          disabled={!device || busy || !!sid}
          onClick={() => void action('start')}
        >
          Start session
        </Button>
        <Button
          variant='outline'
          disabled={!sid || busy}
          onClick={() => void action('stop')}
        >
          Stop
        </Button>
        {setup && (
          <Button
            variant='destructive'
            disabled={!device || busy}
            onClick={() => void action('revoke')}
          >
            Revoke device
          </Button>
        )}
      </div>
      {error && <p role='alert' className='text-red-600'>{error}</p>}
      {session && (
        <p className='break-all text-sm'>
          Session: {sid} · {session.source} · Calibration:{' '}
          {session.calibration_version}
        </p>
      )}
      <div className='my-4 grid gap-3 sm:grid-cols-3'>
        <p>
          Connection: {stale ? 'Disconnected / stale' : 'Receiving'}
          <br />Lead-off: {packet
            ? packet.lead_off.some(Boolean)
              ? 'Disconnected'
              : 'No lead-off detected'
            : 'Unavailable'}
        </p>
        <p>
          Heart rate:{' '}
          {current && m?.valid ? `${m.bpm?.toFixed(1)} BPM` : 'Unavailable'}
          <br />Quality:{' '}
          {current ? m?.quality ?? 'Unavailable' : 'Unavailable / stale'}{' '}
          {current ? m?.reasons.join(', ') : ''}
        </p>
        <p>
          Visible missing samples: {missing}
          <br />Missed deadlines: {packet?.diagnostics.missed_deadlines ?? '—'}
          <br />Buffer overflows: {packet?.diagnostics.buffer_overflows ?? '—'}
        </p>
      </div>
      <label className='my-3 block text-sm'>
        Waveform view{' '}
        <select
          aria-label='Waveform view'
          value={view}
          onChange={(e) => setView(e.target.value)}
          className='rounded border p-2'
        >
          <option value='raw'>Raw acquisition</option>
          <option value='filtered'>Physical mV · QRS filtered</option>
        </select>
      </label>
      {display.error && <p role='status'>{display.error}</p>}
      <ECGCanvas
          animate={!stale}
        samples={display.samples}
        units={display.units}
        peaks={result
          ? result.measurement.rPeaks.map((p) => p + result.first_sample_index)
          : []}
      />
      <p className='mt-3 text-sm'>
        RR: {current && m?.valid
          ? m.rr.map((r) =>
            r.toFixed(3)
          ).join(', ')
          : 'Unavailable'} s
      </p>
      <p className='mt-3 text-sm'>
        Measurement window {result?.first_sample_index ?? '—'} · Model window
        {' '}
        {latestModel?.first_sample_index ?? '—'}: {current && modelCurrent
          ? latestModel?.model.status ?? 'Waiting'
          : 'Unavailable'}{' '}
        {current && modelCurrent && latestModel?.model.prediction
          ? `${latestModel.model.prediction.disease_name} · sigmoid score ${
            latestModel.model.prediction.probability.toFixed(3)
          }`
          : ''}
      </p>
    </section>
  );
}
