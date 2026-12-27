const path = require('node:path');
const fs = require('node:fs');
const { spawn, execFileSync } = require('node:child_process');
const { setTimeout: delay } = require('node:timers/promises');
const { startFixtureApi } = require('./isolated-api');
const { getGuardNodeOptions } = require('./isolated-network');

const root = path.resolve(__dirname, '..');
const apiPort = Number(process.env.ISOLATED_API_PORT) || 4319;
const appPort = Number(process.env.ISOLATED_APP_PORT) || 4318;
const apiUrl = `http://127.0.0.1:${apiPort}`;
const appUrl = `http://127.0.0.1:${appPort}`;
const guard = path.join(__dirname, 'isolated-network.js');
const env = {
  ...process.env,
  NEXT_PUBLIC_ISOLATED_PREVIEW: '1',
  ISOLATED_APP_URL: appUrl,
  ISOLATED_API_URL: apiUrl,
  NEXT_PUBLIC_API_URL: apiUrl,
  INTERNAL_API_URL: apiUrl,
  SERVER_PUBLIC_API_FALLBACK_URL: apiUrl,
  NEXT_TELEMETRY_DISABLED: '1',
  // Do not inherit unrelated preload modules or proxy settings into verification.
  NODE_OPTIONS: getGuardNodeOptions(guard),
  HTTP_PROXY: '', HTTPS_PROXY: '', ALL_PROXY: '',
  http_proxy: '', https_proxy: '', all_proxy: '',
  NO_PROXY: '127.0.0.1,localhost,::1',
};
Object.assign(process.env, env);
require('./isolated-network').installNetworkGuard();
const server = startFixtureApi({ port: apiPort });
const next = require.resolve('next/dist/bin/next');
const children = new Set();
let stopping = false;
function stop(code = 0) {
  if (stopping) return;
  stopping = true;
  for (const child of children) {
    if (child.exitCode !== null) continue;
    if (process.platform === 'win32') {
      try { execFileSync('taskkill', ['/PID', String(child.pid), '/T', '/F'], { windowsHide: true, stdio: 'ignore' }); } catch { child.kill(); }
    } else child.kill('SIGTERM');
  }
  server.close(() => process.exit(code));
  setTimeout(() => process.exit(code), 3000).unref();
}
for (const signal of ['SIGINT', 'SIGTERM']) process.on(signal, () => stop());
server.on('error', (error) => { console.error(error); stop(1); });
function run(args, entry = next) {
  return new Promise((resolve) => {
    const launcher = entry === next && args[0] === 'start' && env.PORTFOLIO_CLUSTER_LAUNCHER;
    const command = launcher ? [launcher, entry, ...args] : [entry, ...args];
    const child = spawn(process.execPath, command, { cwd: root, env, stdio: 'inherit', windowsHide: true });
    children.add(child);
    if (entry === next) {
      fs.mkdirSync(path.join(root, '.verification'), { recursive: true });
      fs.writeFileSync(path.join(root, '.verification', 'isolated-preview-processes.json'), JSON.stringify({ launcherPid: process.pid, nextPid: child.pid, appUrl, apiUrl, fixture: true }, null, 2));
    }
    child.on('error', (error) => { console.error(error); resolve(1); });
    child.on('exit', (code) => { children.delete(child); resolve(code ?? 1); });
  });
}
async function checkPreview() {
  const deadline = Date.now() + 60_000;
  while (!stopping && Date.now() < deadline) {
    const response = await fetch(appUrl, { signal: AbortSignal.timeout(5000), redirect: 'error' }).catch(() => null);
    if (response) {
      if (!response.ok || !(await response.text()).includes('[검증 데이터]')) {
        throw new Error(`격리 검증 화면을 확인할 수 없습니다. HTTP ${response.status}`);
      }
      return run([], path.join(__dirname, 'isolated-smoke.js'));
    }
    await delay(250);
  }
  throw new Error('격리 서버 시작 시간이 초과되었습니다.');
}
server.on('listening', async () => {
  console.log(`Isolated preview: http://127.0.0.1:${appPort}; fixture API: ${apiUrl}`);
  console.log('Synthetic credentials: fixture-admin / fixture-only-password. Stop: Ctrl+C (owned children only).');
  if (process.argv.includes('--build') || process.argv.includes('--build-only')) {
    const nativeTsc = path.join(path.dirname(require.resolve('@typescript/native/package.json')), 'bin', 'tsc');
    const typecheckCode = await run(['--noEmit'], nativeTsc);
    if (typecheckCode !== 0) { stop(typecheckCode); return; }
    const code = await run(['build', '--webpack']);
    if (code !== 0) { stop(code); return; }
    const compressed = await run([], path.join(__dirname, 'prepare-chunks.js'));
    if (compressed !== 0 || process.argv.includes('--build-only')) { stop(compressed); return; }
  }
  const mode = process.argv.includes('--start') || process.argv.includes('--build') ? 'start' : 'dev';
  const preview = run([mode, ...(mode === 'dev' ? ['--webpack'] : []), '--hostname', '127.0.0.1', '--port', String(appPort)]);
  if (!process.argv.includes('--check')) return stop(await preview);
  try {
    stop(await Promise.race([checkPreview(), preview.then(code => code || 1)]));
  } catch (error) {
    console.error(error);
    stop(1);
  }
});
