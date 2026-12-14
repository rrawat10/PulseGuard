import DeviceMonitoring from "@/components/DeviceMonitoring";
import ECGCanvas from "@/components/ECGCanvas";
import { analyze } from "../../supabase/functions/_shared/dsp";
import { useEffect, useMemo, useState } from "react";
import { Activity, HeartPulse, RefreshCw, Upload, Waves } from "lucide-react";
import Navigation from "@/components/Navigation";
import EmergencyHelp from "@/components/EmergencyHelp";
import { Button } from "@/components/ui/button";
import { useECGData } from "@/hooks/useECGData";
import { supabase } from "@/integrations/supabase/client";
import normalSampleUrl from "../../sample-data/ptbxl-00038-lead-I.csv?url";
import stSampleUrl from "../../sample-data/ptbxl-00160-lead-I.csv?url";
import bundleSampleUrl from "../../sample-data/ptbxl-00180-lead-I.csv?url";
import infarctionSampleUrl from "../../sample-data/ptbxl-00947-lead-I.csv?url";
import hypertrophySampleUrl from "../../sample-data/ptbxl-03785-lead-I.csv?url";

interface ExampleEcg { id: string; annotation: string; code: string; url: string }

const examples: ExampleEcg[] = [
  { id: "00038", annotation: "Normal ECG", code: "NORM", url: normalSampleUrl },
  { id: "00160", annotation: "Nonspecific ST changes", code: "NST_", url: stSampleUrl },
  { id: "00180", annotation: "Complete left bundle branch block", code: "CLBBB", url: bundleSampleUrl },
  { id: "00947", annotation: "Inferolateral myocardial infarction", code: "ILMI", url: infarctionSampleUrl },
  { id: "03785", annotation: "Left ventricular hypertrophy", code: "LVH", url: hypertrophySampleUrl },
];

function parseEcgFile(text: string): number[] {
  const lines = text.trim().split(/\r?\n/);
  let cells = lines.length === 1 ? lines[0].split(/[,;\t ]+/) : lines.map(line=>line.split(/[,;\t]/).at(-1)??'');
  const numeric = (cell:string) => cell.trim()!=='' && Number.isFinite(Number(cell));
  if(!numeric(cells[0]) && /^[a-zA-Z][a-zA-Z0-9 _().-]*$/.test(cells[0].trim()))cells=cells.slice(1);
  if(cells.length!==5000 || cells.some(cell=>!numeric(cell)))throw new Error('Expected exactly 5,000 finite numeric samples; blank or malformed rows are not allowed.');
  const values=cells.map(Number);
  return values;
}

export default function LivePulse() {
  const [mode,setMode]=useState("analysis");
  const [recording,setRecording]=useState<number[]>([]);
  const [playing,setPlaying]=useState(false);
  const [position,setPosition]=useState(5000);
  const [filtered,setFiltered]=useState(false);
  const [unitsConfirmed,setUnitsConfirmed]=useState(false);
  const measurement=useMemo(()=>recording.length?analyze(recording,500,{units:"mV",calibrated:true}):null,[recording]);
  useEffect(()=>{if(!playing)return;const t=setInterval(()=>setPosition(p=>{if(p>=5000){setPlaying(false);return 5000;}return Math.min(p+25,5000);}),50);return()=>clearInterval(t);},[playing]);
  const { isLoading, refresh } = useECGData();
  const lastUpdate = recording.length ? "Selected recording · 10 seconds at 500 Hz" : "No recording selected";
  const [file, setFile] = useState<File | null>(null);
  const [analyzing, setAnalyzing] = useState(false);
  const [analysisError, setAnalysisError] = useState("");
  const [latestResult, setLatestResult] = useState<{ disease_name: string; probability: number } | null>(null);
  const [latestExample, setLatestExample] = useState<ExampleEcg | null>(null);

  const analyzeEcg = async (example?: ExampleEcg) => {
    if (!file && !example) return;
    setAnalyzing(true);
    setAnalysisError("");
    setLatestResult(null);
    setLatestExample(null);
    try {
      if (!example && file && file.size > 250_000) throw new Error("Choose a CSV or TXT file smaller than 250 KB.");
      const sampleResponse = example ? await fetch(example.url) : null;
      if (sampleResponse && !sampleResponse.ok) throw new Error("This ECG sample could not be loaded.");
      const signal = parseEcgFile(sampleResponse ? await sampleResponse.text() : await file!.text());
      setRecording(signal);setPosition(5000);setPlaying(false);
      if(!example&&!unitsConfirmed)throw new Error("Confirm the recording amplitude is in mV before model analysis.");
      const { data, error } = await supabase.functions.invoke("analyze-ecg", { body: { signal,units:"mV",source:example?"dataset":"upload" } });
      if (error) throw new Error("The analysis service could not process this ECG. Please try again.");
      if (!data?.prediction) throw new Error("The analysis service returned no result.");
      setLatestResult(data.prediction);
      setLatestExample(example || null);
      await refresh();
    } catch (error) {
      setAnalysisError(error instanceof Error ? error.message : "Could not analyze this ECG.");
    } finally {
      setAnalyzing(false);
    }
  };

  return (
    <div className="min-h-screen bg-background">
      <Navigation />
      <main className="page-container">
        <div className="mb-8 flex flex-wrap items-end justify-between gap-4">
          <div><p className="eyebrow">ECG monitoring</p><h1 className="page-title mt-2">Live pulse</h1><p className="page-subtitle">Your waveform and latest measurements in one focused view.</p></div>
          <div className="flex flex-wrap gap-3"><Button asChild variant="outline" className="h-11 rounded-xl border-rose-200 bg-white text-rose-700 hover:bg-rose-50"><a href="#emergency-help">Emergency help</a></Button><Button variant="outline" onClick={refresh} disabled={isLoading} className="h-11 rounded-xl border-blue-200 bg-white"><RefreshCw className={`mr-2 h-4 w-4 ${isLoading ? "animate-spin" : ""}`} />Refresh</Button></div>
        </div>

        <div role="tablist" aria-label="Monitoring mode" className="flex gap-3"><Button role="tab" aria-selected={mode==="device"} variant={mode==="device"?"default":"outline"} onClick={()=>setMode("device")}>Live Device</Button><Button role="tab" aria-selected={mode==="analysis"} variant={mode==="analysis"?"default":"outline"} onClick={()=>setMode("analysis")}>ECG Analysis</Button></div>
        {mode==="device"?<DeviceMonitoring/>:<div>
        <div className="grid gap-4 md:grid-cols-3">
          <div className="soft-panel p-6"><div className="mb-5 flex h-11 w-11 items-center justify-center rounded-xl bg-blue-50 text-primary"><HeartPulse className="h-6 w-6" /></div><p className="text-sm text-slate-500">Heart rate</p><p className="mt-1 text-4xl font-semibold tracking-tight text-slate-900">{measurement?.valid ? measurement.bpm?.toFixed(1) : "—"}<span className="ml-2 text-sm font-medium text-slate-500">{measurement?.valid ? "BPM" : ""}</span></p><p className="mt-3 text-xs text-slate-500">Selected recording · experimental measurement</p></div>
          <div className="soft-panel p-6"><div className="mb-5 flex h-11 w-11 items-center justify-center rounded-xl bg-blue-50 text-primary"><Activity className="h-6 w-6" /></div><p className="text-sm text-slate-500">Signal status</p><p className="mt-1 text-xl font-semibold text-slate-900">{recording.length ? "ECG available" : "No ECG recorded"}</p><p className="mt-3 text-xs text-slate-500">{recording.length ? `${recording.length.toLocaleString()} samples displayed` : "Waiting for ECG readings"}</p></div>
          <div className="soft-panel p-6"><div className="mb-5 flex h-11 w-11 items-center justify-center rounded-xl bg-blue-50 text-primary"><Waves className="h-6 w-6" /></div><p className="text-sm text-slate-500">Last ECG update</p><p className="mt-1 text-base font-semibold text-slate-900">{lastUpdate}</p><p className="mt-3 text-xs text-slate-500">Recording context; no live device inference</p></div>
        </div>

        <section className="soft-panel mt-6 p-6">
          <div className="flex flex-wrap items-start justify-between gap-4">
            <div><p className="eyebrow">Prediction</p><h2 className="mt-1 text-xl font-semibold">Analyze an ECG</h2><p className="mt-2 max-w-2xl text-sm leading-6 text-slate-500">Upload a Lead I CSV or TXT file with 5,000 samples recorded at 500 Hz (10 seconds), or choose an example below.</p></div>
            <div className="flex h-11 w-11 items-center justify-center rounded-xl bg-blue-50 text-primary"><Upload className="h-5 w-5" /></div>
          </div>
          <label className="my-3 block text-sm"><input type="checkbox" checked={unitsConfirmed} onChange={e=>setUnitsConfirmed(e.target.checked)}/> Uploaded samples are Lead I in mV, 500 Hz</label>
          <div className="mt-5 flex flex-wrap items-center gap-3">
            <input aria-label="ECG file" type="file" accept=".csv,.txt,text/csv,text/plain" onChange={(event) => { setFile(event.target.files?.[0] || null); setAnalysisError(""); setLatestResult(null); setRecording([]); setUnitsConfirmed(false); }} className="block max-w-full text-sm text-slate-600 file:mr-4 file:rounded-lg file:border-0 file:bg-blue-50 file:px-4 file:py-2.5 file:font-semibold file:text-primary hover:file:bg-blue-100" />
            <Button onClick={() => { void analyzeEcg(); }} disabled={!file || analyzing} className="rounded-xl">{analyzing ? "Analyzing..." : "Analyze ECG"}</Button>
          </div>
          <div className="mt-7 border-t border-blue-100 pt-6">
            <div className="flex flex-wrap items-end justify-between gap-3"><div><p className="eyebrow">Example recordings</p><h3 className="mt-1 text-base font-semibold text-slate-900">Compare a reference annotation with the model</h3></div><a href="https://physionet.org/content/ptb-xl/1.0.3/" target="_blank" rel="noreferrer" className="text-xs font-medium text-primary hover:underline">PTB-XL source</a></div>
            <div className="mt-4 grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
              {examples.map((example) => <div key={example.id} className="rounded-xl border border-blue-100 bg-slate-50/60 p-4"><p className="text-xs font-semibold uppercase tracking-wide text-primary">Record {example.id} · Lead I</p><p className="mt-2 text-sm font-semibold text-slate-900">{example.annotation}</p><p className="mt-1 text-xs text-slate-500">PTB-XL label: {example.code}</p><div className="mt-4 flex items-center gap-4"><Button size="sm" variant="outline" onClick={() => { void analyzeEcg(example); }} disabled={analyzing} className="rounded-lg border-blue-200 bg-white">Analyze sample</Button><a href={example.url} download={`ptbxl-${example.id}-lead-I.csv`} className="text-xs font-medium text-primary hover:underline">Download</a></div></div>)}
            </div>
            <p className="mt-4 text-xs leading-5 text-slate-500">Reference annotations were made from the full 12-lead recordings. This model receives Lead I only, so its result can differ from the reference.</p>
          </div>
          {analysisError && <p role="alert" className="mt-4 text-sm font-medium text-red-600">{analysisError}</p>}
          {latestResult && <div className="mt-5 grid gap-3 sm:grid-cols-2">{latestExample && <div className="rounded-xl border border-blue-100 bg-white p-4"><p className="text-xs font-semibold uppercase tracking-wide text-slate-500">PTB-XL reference · {latestExample.code}</p><p className="mt-1 text-lg font-semibold text-slate-900">{latestExample.annotation}</p></div>}<div className="rounded-xl border border-blue-100 bg-blue-50/60 p-4"><p className="text-xs font-semibold uppercase tracking-wide text-primary">Model result</p><p className="mt-1 text-lg font-semibold text-slate-900">{latestResult.disease_name}</p><p className="mt-1 text-sm font-semibold text-primary">Score: {(latestResult.probability * 100).toFixed(1)}%</p></div></div>}
          <p className="mt-4 text-xs text-slate-500">The score is a model output, not the chance that the result is correct. This analysis is not a medical diagnosis.</p>
        </section>

        <section className="soft-panel mt-6 p-6"><h2 className="text-xl font-semibold">Recording waveform</h2><p className="my-3 text-sm">{measurement?.valid?`${measurement.bpm?.toFixed(1)} BPM`:'BPM unavailable'} · {measurement?.quality??'No recording selected'} · {measurement?.reasons.join(', ')}</p><div className="my-3 flex flex-wrap gap-3"><Button disabled={!recording.length} onClick={()=>{setPosition(0);setPlaying(true);}}>Replay recording</Button><Button variant="outline" disabled={!playing} onClick={()=>setPlaying(false)}>Pause</Button><label><input type="checkbox" checked={filtered} onChange={e=>setFiltered(e.target.checked)}/> QRS-filtered research view</label></div><ECGCanvas samples={(filtered?measurement?.filtered??[]:recording).slice(Math.max(0,position-5000),position).map((value,i)=>({index:Math.max(0,position-5000)+i,value}))} peaks={measurement?.rPeaks??[]} units="mV"/><p className="my-2 text-sm">RR: {measurement?.valid?measurement.rr.map(r=>r.toFixed(3)).join(', '):'Unavailable'} s · {playing?'RECORDED REPLAY':'Recorded analysis'} · QRS filter is causal and alters morphology; model receives raw samples.</p></section>
        </div>}
        <div className="mt-6"><EmergencyHelp /></div>
      </main>
    </div>
  );
}
