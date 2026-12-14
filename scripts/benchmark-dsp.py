"""Predeclared: records100/101 tuning excluded,103/105 evaluation; ±150ms one-to-one."""
import sys,json,subprocess,pathlib,csv
# Optional isolated dependencies in Cloud; normal installed packages also work.
sys.path.insert(0,'/tmp/pg-wfdb')
import wfdb,numpy as np
out=pathlib.Path('work/benchmark');out.mkdir(parents=True,exist_ok=True)
results=[]
for record in ['103','105']:
 r=wfdb.rdrecord(record,pn_dir='mitdb');a=wfdb.rdann(record,'atr',pn_dir='mitdb')
 signal=r.p_signal[:,0]; fs=r.fs
 # beat annotation symbols, excludes rhythm markers and signal comments
 beats=set('NLRBAaJSVrFejnE/fQ')
 truth=np.array([s for s,t in zip(a.sample,a.symbol) if t in beats])
 path=out/(record+'.json');path.write_text(json.dumps({'signal':signal.tolist(),'fs':fs}))
 result=json.loads(subprocess.check_output(['npx','--yes','deno','run','--allow-read','scripts/benchmark-export.ts',str(path)],env=__import__('os').environ))
 # Simplest comparator: absolute centered peaks, global20% maximum threshold,250ms refractory
 from scipy.signal import find_peaks
 baseline=find_peaks(abs(signal-np.median(signal)),height=np.max(abs(signal-np.median(signal)))*.2,distance=int(fs*.25))[0]
 for method,pred in [('inspired',result['rPeaks']),('simple',baseline)]:
  used=set();errors=[];tp=0
  for p in pred:
   candidates=[(abs(int(t)-int(p)),i) for i,t in enumerate(truth) if i not in used and abs(t-p)<=fs*.15]
   if candidates:
    distance,i=min(candidates);used.add(i);tp+=1;errors.append(distance/fs*1000)
  fp=len(pred)-tp;fn=len(truth)-tp
  hr=60/np.median(np.diff(pred)/fs) if len(pred)>1 else None
  reference=60/np.median(np.diff(truth)/fs)
  results.append(dict(record=record,method=method,tp=tp,fp=fp,fn=fn,sensitivity=tp/(tp+fn),ppv=tp/(tp+fp),f1=2*tp/(2*tp+fp+fn),localization_mae_ms=float(np.mean(errors)),bpm_absolute_error=abs(hr-reference)))
(out/'results.json').write_text(json.dumps(results,indent=2)); print(json.dumps(results,indent=2))
