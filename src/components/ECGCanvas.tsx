import { useEffect, useRef } from 'react';
export interface PlotSample {
  index: number;
  value: number | null;
}
export default function ECGCanvas(
  { samples: received, units = 'mV', peaks = [], animate = false }: {
    samples: PlotSample[];
    units?: string;
    peaks?: number[];
    animate?: boolean;
  },
) {
  const cursor = useRef<number | null>(null);
  const ref = useRef<HTMLCanvasElement>(null);
  useEffect(() => {
    const c = ref.current;
    if (!c) return;
    let frame = 0, lastFrame = 0;
    let previousTime = performance.now();
    const newest = received.at(-1)?.index ?? 0;
    if (!animate) cursor.current = newest;
    else if (cursor.current === null || cursor.current > newest || cursor.current < (received[0]?.index ?? 0)) cursor.current = Math.max(received[0]?.index ?? 0, newest - 500);
    const draw = () => {
      const now = performance.now();
      if (animate) cursor.current = Math.min(newest, (cursor.current ?? newest) + (now - previousTime) * .5);
      previousTime = now;
      const end = Math.floor(cursor.current ?? newest);
      const samples = received.filter(s => s.index <= end && (!animate || s.index > end - 5000));
      const w = c.clientWidth, d = devicePixelRatio || 1;
      c.width = w * d;
      c.height = 280 * d;
      const ctx = c.getContext('2d');
      if (!ctx) return;
      ctx.scale(d, d);
      ctx.fillStyle = '#f8fbff';
      ctx.fillRect(0, 0, w, 280);
      ctx.strokeStyle = '#dceaf8';
      for (let x = 45; x < w; x += 50) {
        ctx.beginPath();
        ctx.moveTo(x, 20);
        ctx.lineTo(x, 240);
        ctx.stroke();
      }
      for (let y = 30; y < 240; y += 40) {
        ctx.beginPath();
        ctx.moveTo(45, y);
        ctx.lineTo(w, y);
        ctx.stroke();
      }
      ctx.fillStyle = '#526981';
      ctx.font = '11px sans-serif';
      ctx.fillText(units, 3, 13);
      ctx.fillText('Time (s)', w - 60, 275);
      const valid = samples.filter((s) => s.value !== null);
      if (!valid.length) {
        ctx.fillText('No ECG selected', 60, 120);
        return;
      }
      const lo = Math.min(...valid.map((s) => s.value!)),
        hi = Math.max(...valid.map((s) => s.value!)),
        first = animate ? Math.max(0, end - 4999) : samples[0].index,
        last = animate ? first + 4999 : samples.at(-1)!.index;
      const x = (i: number) =>
          45 + (i - first) / Math.max(1, last - first) * (w - 60),
        y = (v: number) => 230 - (v - lo) / Math.max(hi - lo, 1e-6) * 200;
      ctx.fillText(hi.toFixed(2), 1, 30);
      ctx.fillText(lo.toFixed(2), 1, 230);
      for (let i = 0; i <= 5; i++) {
        ctx.fillText(
          ((first + (last - first) * i / 5) / 500).toFixed(1),
          45 + (w - 70) * i / 5,
          260,
        );
      }
      // Min/max per pixel retains narrow peaks. Null and index gaps break the path.
      ctx.strokeStyle = '#2671c8';
      let previous: PlotSample | null = null;
      for (let i = 0; i < samples.length;) {
        const s = samples[i];
        if (s.value === null) {
          previous = null;
          i++;
          continue;
        }
        let j = i + 1, min = s.value, max = s.value;
        const px = Math.floor(x(s.index));
        while (
          j < samples.length && samples[j].value !== null &&
          samples[j].index === samples[j - 1].index + 1 &&
          Math.floor(x(samples[j].index)) === px
        ) {
          min = Math.min(min, samples[j].value!);
          max = Math.max(max, samples[j].value!);
          j++;
        }
        ctx.beginPath();
        ctx.moveTo(px, y(min));
        ctx.lineTo(px, y(max));
        ctx.stroke();
        if (previous && s.index === previous.index + 1) {
          ctx.beginPath();
          ctx.moveTo(x(previous.index), y(previous.value!));
          ctx.lineTo(px, y(s.value));
          ctx.stroke();
        }
        previous = samples[j - 1];
        i = j;
      }
      ctx.fillStyle = '#dc3156';
      for (const p of peaks) {
        const s = samples.find((s) => s.index === p);
        if (s?.value != null) {
          ctx.beginPath();
          ctx.arc(x(p), y(s.value), 3, 0, Math.PI * 2);
          ctx.fill();
        }
      }
    };
    draw();
    const tick = (time: number) => {
      if (time - lastFrame >= 1000 / 30) { draw(); lastFrame = time; }
      frame = requestAnimationFrame(tick);
    };
    if (animate) frame = requestAnimationFrame(tick);
    const observer = new ResizeObserver(draw);
    observer.observe(c);
    return () => { observer.disconnect(); cancelAnimationFrame(frame); };
  }, [received, units, peaks, animate]);
  return (
    <canvas
      ref={ref}
      role='img'
      aria-label={`ECG in ${units}, experimental R peaks in red`}
      className='h-[280px] w-full'
    />
  );
}
