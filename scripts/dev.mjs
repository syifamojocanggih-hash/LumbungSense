import { spawn } from 'node:child_process';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const rootDir = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const children = [];
let shuttingDown = false;

function stopAll(code = 0) {
  if (shuttingDown) return;
  shuttingDown = true;
  for (const child of children) {
    if (!child.killed) {
      child.kill('SIGTERM');
    }
  }
  setTimeout(() => process.exit(code), 150);
}

function startProcess(label, args) {
  const child = spawn(process.execPath, args, {
    cwd: rootDir,
    stdio: 'inherit',
  });

  child.on('exit', (code, signal) => {
    if (!shuttingDown) {
      console.log(`[LumbungSense] ${label} berhenti (code=${code ?? signal}).`);
      stopAll(code ?? 0);
    }
  });

  children.push(child);
  return child;
}

startProcess('Backend API', ['backend/server.js']);
startProcess('Frontend Vite', ['node_modules/vite/bin/vite.js']);

process.on('SIGINT', () => stopAll(0));
process.on('SIGTERM', () => stopAll(0));
