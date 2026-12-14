import {analyze} from '../supabase/functions/_shared/dsp.ts';
for await(const f of Deno.readDir('sample-data'))if(f.name.endsWith('.csv')){
 const text=await Deno.readTextFile('sample-data/'+f.name);const signal=text.trim().split(/\r?\n/).map(line=>Number(line.split(',').at(-1))).filter(Number.isFinite);
 const r=analyze(signal);console.log(JSON.stringify({file:f.name,count:signal.length,bpm:r.bpm,peaks:r.rPeaks.length,quality:r.quality,reasons:r.reasons}));
}
