import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import vm from 'node:vm';
import test from 'node:test';

// The sandbox intentionally has no fetch, database client, provider SDK or credentials.
for (const endpoint of ['ecg-prediction', 'ecg-stream', 'pulse-stream', 'esp32-communication', 'send-doctor-email', 'send-emergency-sms']) {
  test(`${endpoint} is inert for every request method`, async () => {
    let handler;
    const source = await readFile(new URL(`../supabase/functions/${endpoint}/index.ts`, import.meta.url), 'utf8');
    vm.runInNewContext(source, { Deno: { serve: fn => { handler = fn; } }, Response, JSON });
    for (const method of ['GET', 'POST', 'DELETE', 'OPTIONS']) {
      const response = await handler(new Request('https://test.invalid', { method }));
      assert.equal(response.status, method === 'OPTIONS' ? 204 : 410);
    }
  });
}
