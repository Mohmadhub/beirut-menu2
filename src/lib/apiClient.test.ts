import test from 'node:test';
import assert from 'node:assert/strict';
import { safeReadJson } from './apiClient';

test('safeReadJson parses valid JSON responses cleanly', async () => {
  const res = new Response(JSON.stringify({ ok: true, count: 3 }), {
    status: 200,
    headers: { 'Content-Type': 'application/json' },
  });
  const data = await safeReadJson<{ ok: boolean; count: number }>(res);
  assert.deepEqual(data, { ok: true, count: 3 });
});

test('safeReadJson throws readable error instead of SyntaxError when Vercel returns HTML/text 404', async () => {
  const htmlRes = new Response('The page could not be found', {
    status: 404,
    headers: { 'Content-Type': 'text/plain' },
  });
  await assert.rejects(() => safeReadJson(htmlRes), /HTTP 404/);

  const docRes = new Response('<!doctype html><html><body>404</body></html>', {
    status: 200,
    headers: { 'Content-Type': 'text/html' },
  });
  await assert.rejects(() => safeReadJson(docRes), /استجابة غير صالحة من الخادم/);
});
