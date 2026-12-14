import {spawnSync} from 'node:child_process';
import {existsSync,readdirSync,readFileSync} from 'node:fs';
let failed=false;
for(const [name,args] of [['node',['--version']],['npm',['--version']],['deno',['--version']],['supabase',['--version']],['pio',['--version']]]){const r=spawnSync(name,args,{encoding:'utf8',shell:process.platform==='win32'});const ok=r.status===0;console.log(`${ok?'OK':'MISSING'} ${name}`);if(!ok)failed=true;}
for(const path of ['.env.local','firmware/PulseGuard/secrets.h']){console.log(`${existsSync(path)?'PRESENT':'MISSING'} ${path} (values hidden)`);if(!existsSync(path))failed=true;}
console.log(`${readdirSync('supabase/migrations').length} migration files present; application status requires isolated db validation`);
if(!existsSync('supabase/migrations/20261214000000_monitoring.sql'))failed=true;
const local=existsSync('.env.local')?readFileSync('.env.local','utf8'):'';
for(const key of ['VITE_SUPABASE_URL','VITE_SUPABASE_PUBLISHABLE_KEY']){const match=local.match(new RegExp(`^${key}=(.+)$`,'m'));const ok=!!match&&!/YOUR_|your_/.test(match[1]);console.log(`${ok?'PRESENT':'MISSING'} ${key} (value hidden)`);if(!ok)failed=true;}
const firmware=existsSync('firmware/PulseGuard/secrets.h')?readFileSync('firmware/PulseGuard/secrets.h','utf8'):'';
for(const key of ['PG_WIFI_SSID','PG_INGEST_URL','PG_DEVICE_ID','PG_SESSION_ID','PG_DEVICE_SECRET','PG_ROOT_CA']){const match=firmware.match(new RegExp(`#define\\s+${key}\\s+\"([^\"]*)\"`));const ok=!!match&&!!match[1]&&!/YOUR_|REGISTERED_|STARTED_/.test(match[1]);console.log(`${ok?'CONFIGURED':'MISSING'} ${key} (value hidden)`);if(!ok)failed=true;}
console.log('Server secret names required: SUPABASE_URL, SUPABASE_SERVICE_ROLE_KEY, ECG_WORKER_SECRET. Verify with Supabase dashboard; no secret values read.');
console.log('No production requests, migrations, provider calls or deployment performed.');process.exitCode=failed?1:0;
