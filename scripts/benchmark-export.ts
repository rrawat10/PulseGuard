import {analyze} from '../supabase/functions/_shared/dsp.ts';
const input=JSON.parse(await Deno.readTextFile(Deno.args[0]));
console.log(JSON.stringify(analyze(input.signal,input.fs)));
