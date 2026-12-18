import { spawn } from 'node:child_process';
import net from 'node:net';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const ROOT_DIR = path.resolve(__dirname, '..');
const API_PORT = Number(process.env.PORT || 3010);

function isPortOpen(port, host = '127.0.0.1', timeoutMs = 400) {
  return new Promise((resolve) => {
    const socket = new net.Socket();
    let settled = false;
    const done = (result) => {
      if (settled) return;
      settled = true;
      socket.destroy();
      resolve(result);
    };
    socket.setTimeout(timeoutMs);
    socket.once('connect', () => done(true));
    socket.once('timeout', () => done(false));
    socket.once('error', () => done(false));
    socket.connect(port, host);
  });
}

async function waitForPort(port, maxWaitMs = 4000) {
  const start = Date.now();
  while (Date.now() - start < maxWaitMs) {
    if (await isPortOpen(port)) return true;
    await new Promise((r) => setTimeout(r, 150));
  }
  return false;
}

async function main() {
  let backendProc = null;
  let viteProc = null;
  let shuttingDown = false;

  const cleanup = (exitCode = 0) => {
    if (shuttingDown) return;
    shuttingDown = true;
    if (viteProc && !viteProc.killed) viteProc.kill();
    if (backendProc && !backendProc.killed) backendProc.kill();
    process.exit(exitCode);
  };

  process.on('SIGINT', () => cleanup(0));
  process.on('SIGTERM', () => cleanup(0));

  const backendAlreadyUp = await isPortOpen(API_PORT);
  if (backendAlreadyUp) {
    console.log(`[LumbungSense] Backend API sudah aktif di http://localhost:${API_PORT}`);
  } else {
    backendProc = spawn(process.execPath, [path.join(ROOT_DIR, 'backend/server.js')], {
      cwd: ROOT_DIR,
      stdio: 'inherit',
      env: process.env,
    });

    backendProc.on('exit', (code) => {
      if (!shuttingDown && code !== 0) {
        console.error(`[LumbungSense] Backend API berhenti (kode ${code}).`);
        cleanup(code ?? 1);
      }
    });

    await waitForPort(API_PORT);
  }

  const viteBin = path.join(ROOT_DIR, 'node_modules/vite/bin/vite.js');
  viteProc = spawn(process.execPath, [viteBin, ...process.argv.slice(2)], {
    cwd: ROOT_DIR,
    stdio: 'inherit',
    env: process.env,
  });

  viteProc.on('exit', (code) => cleanup(code ?? 0));
}

main().catch((err) => {
  console.error('[LumbungSense] Gagal menjalankan dev server:', err);
  process.exit(1);
});
