// Own the direct Node server process: avoids Windows shell/npm descendants
// keeping Playwright's webServer teardown and inherited output handles alive.
import { spawn } from 'node:child_process';
import { resolve } from 'node:path';
import { setTimeout as delay } from 'node:timers/promises';

const root = process.cwd();
const next = resolve(root, 'node_modules/next/dist/bin/next');
const playwright = resolve(root, 'node_modules/@playwright/test/cli.js');
const env = { ...process.env, PUBLIC_DEMO_MODE: '1', AI_PROVIDER: 'demo-ai', GROQ_API_KEY: '', UPSTASH_REDIS_REST_URL: '', UPSTASH_REDIS_REST_TOKEN: '', KV_REST_API_URL: '', KV_REST_API_TOKEN: '', REQUIRE_SHARED_STORE: '0', TICKER_E2E_EXTERNAL_SERVER: '1' };
const launch = (file, args, cwd = root) => spawn(process.execPath, [file, ...args], { cwd, env, stdio: 'inherit', windowsHide: true });
const completed = child => new Promise((resolve, reject) => { child.once('error', reject); child.once('exit', code => resolve(code ?? 1)); });
let server;
try {
  try { await fetch('http://127.0.0.1:3102', { signal: AbortSignal.timeout(500) }); throw new Error('Port 3102 is already serving; stop that server before running isolated tests.'); }
  catch (error) { if (error.message.startsWith('Port 3102')) throw error; }
  const build = await completed(launch(next, ['build'], resolve(root, 'apps/web')));
  if (build !== 0) throw new Error(`Production build failed (${build}).`);
  server = launch(next, ['start', '--hostname', '127.0.0.1', '--port', '3102'], resolve(root, 'apps/web'));
  let ready = false;
  for (let attempt = 0; attempt < 120; attempt++) {
    if (server.exitCode !== null) throw new Error('Isolated test server exited before readiness.');
    try { const response = await fetch('http://127.0.0.1:3102/api/health', { signal: AbortSignal.timeout(1000) }); if (response.ok) { ready = true; break; } } catch {}
    await delay(500);
  }
  if (!ready) throw new Error('Isolated test server did not become ready.');
  process.exitCode = await completed(launch(playwright, ['test']));
} catch (error) { console.error(error.message); process.exitCode = 1; }
finally {
  if (server && server.exitCode === null) {
    const stopped = completed(server);
    server.kill('SIGTERM');
    if (!await Promise.race([stopped.then(() => true), delay(5000).then(() => false)])) { server.kill('SIGKILL'); await stopped; }
  }
}
