import {mkdirSync} from 'node:fs';
mkdirSync('tests/browser',{recursive:true});
const { chromium } = await import(process.env.PLAYWRIGHT_MODULE || 'playwright');
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {analyze} from '../supabase/functions/_shared/dsp.ts';
const recording=readFileSync(new URL('../sample-data/ptbxl-00038-lead-I.csv',import.meta.url),'utf8').trim().split(/\r?\n/).slice(1).map(line=>Number(line.split(',').at(-1)));
const measurement=analyze(recording,500,{units:'mV',calibrated:true});assert.equal(measurement.valid,true);
const browser=await chromium.launch({executablePath:process.env.CHROMIUM_PATH||'/usr/bin/chromium',headless:true,args:['--no-sandbox']});
for(const viewport of [{width:1440,height:1000},{width:390,height:844}]){
 const page=await browser.newPage({viewport});let scenario='empty';const errors=[];page.on('pageerror',e=>errors.push(e.message));
 const user={id:'11111111-1111-4111-8111-111111111111',aud:'authenticated',role:'authenticated',email:'fixture@example.test',app_metadata:{},user_metadata:{},created_at:new Date().toISOString()};
 await page.addInitScript(({user})=>localStorage.setItem('sb-127-auth-token',JSON.stringify({access_token:'fixture.jwt.token',refresh_token:'fixture',expires_at:Math.floor(Date.now()/1000)+3600,token_type:'bearer',user})),{user});
 await page.route('http://127.0.0.1:54321/**',async route=>{
 const url=route.request().url(),stamp=new Date(Date.now()-(scenario==='stale'?60000:0)).toISOString();
 const packet={protocol_version:1,device_id:'22222222-2222-4222-8222-222222222222',session_id:'33333333-3333-4333-8333-333333333333',sequence:9,first_sample_index:4500,sample_count:500,sample_rate:500,first_timestamp_us:9000000,timestamps_us:Array.from({length:500},(_,i)=>9000000+i*2000),raw_samples:recording.slice(4500),lead_off:Array(500).fill(scenario==='lead-off'?1:0),units:'mV',source:'replay',calibration_version:'unverified',diagnostics:{missed_deadlines:0,buffer_overflows:0}};
 const data=url.includes('/auth/v1/user')?user:url.includes('analyze-ecg')&&scenario==='success'?{prediction:{disease_name:'Normal ECG',probability:.8,class_id:0}}:url.includes('pg_devices')?[{id:packet.device_id,name:'Bench ESP32',revoked:false}]:url.includes('pg_sessions')?(scenario==='empty'||scenario==='success'?null:{id:packet.session_id,device_id:packet.device_id,source:'replay',state:'active',calibration_version:'unverified'}):url.includes('pg_chunks')&&scenario!=='empty'?[{packet,sequence:9,created_at:stamp}]:url.includes('pg_results')&&scenario!=='empty'?[{id:'result',session_id:packet.session_id,source:'replay',first_sample_index:0,measurement:scenario==='lead-off'?{...measurement,valid:false,bpm:null,quality:'unavailable',reasons:['lead_off']}:measurement,model:{status:'valid',prediction:{disease_name:'Normal ECG',probability:.8}},created_at:stamp}]:[];
 await route.fulfill({status:200,contentType:'application/json',body:JSON.stringify(data)});
 });
 await page.goto('http://127.0.0.1:3000/live-pulse');
 await page.getByRole('tab',{name:'ECG Analysis'}).waitFor();
 await page.getByText('No ECG selected').count();
 await page.getByRole('tab',{name:'Live Device',exact:true}).click();
 await page.getByText('Disconnected / stale',{exact:false}).waitFor();
 await page.getByLabel('Registered device').selectOption('22222222-2222-4222-8222-222222222222');
 await page.screenshot({path:`tests/browser/empty-device-${viewport.width}.png`,fullPage:true});
 await page.waitForTimeout(1500);assert.equal(await page.evaluate(()=>document.documentElement.scrollWidth>innerWidth),false,'mobile overflow');
 await page.getByRole('tab',{name:'ECG Analysis'}).click();
 await page.getByRole('button',{name:'Analyze sample'}).first().click();
 await page.getByRole('alert').waitFor();
 await page.screenshot({path:`tests/browser/model-error-${viewport.width}.png`,fullPage:true});
 console.log(`PASS ${viewport.width}px: authenticated analysis, empty/disconnected device, selected device, model error, no horizontal overflow`);
 scenario='success';await page.getByRole('button',{name:'Analyze sample'}).first().click();await page.getByRole('button',{name:'Replay recording'}).click();await page.getByText('RECORDED REPLAY',{exact:false}).waitFor();await page.getByRole('button',{name:'Pause',exact:true}).click();
 for(const next of ['received','stale','lead-off']){scenario=next;await page.getByRole('tab',{name:'Live Device',exact:true}).click();await page.getByLabel('Registered device').selectOption('22222222-2222-4222-8222-222222222222');await page.waitForTimeout(5500);if(next==='received')await page.getByText('Connection: Receiving',{exact:false}).waitFor();if(next==='stale')await page.getByText('Disconnected / stale',{exact:false}).waitFor();if(next==='lead-off')await page.getByText('Lead-off: Disconnected',{exact:false}).waitFor();await page.screenshot({path:`tests/browser/${next}-${viewport.width}.png`,fullPage:true});await page.getByRole('tab',{name:'ECG Analysis'}).click();}
 assert.deepEqual(errors,[]);console.log(`PASS ${viewport.width}px: successful sample/replay, received fixture, stale, lead-off; no page errors`);
 await page.close();
}
await browser.close();
