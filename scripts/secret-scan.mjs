import {execFileSync} from 'node:child_process';
import {readFileSync} from 'node:fs';
let failures=0;const patterns=[/\bAKIA[0-9A-Z]{16}\b/,/\bhf_[A-Za-z0-9]{25,}\b/,/\bre_[A-Za-z0-9]{25,}\b/,/-----BEGIN (?:RSA |EC |OPENSSH )?PRIVATE KEY-----/];
for(const file of execFileSync('git',['ls-files','-z'],{encoding:'utf8'}).split('\0').filter(Boolean)){let text;try{text=readFileSync(file,'utf8');}catch{continue;}if(patterns.some(p=>p.test(text))){console.error(`Possible secret in ${file} (value hidden)`);failures++;}}
if(failures)process.exitCode=1;else console.log('Tracked-source bounded secret pattern scan passed. Does not inspect history.');
