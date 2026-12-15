import { watch } from 'node:fs';
import { execFile } from 'node:child_process';
import { promisify } from 'node:util';
import path from 'node:path';

const execFileAsync = promisify(execFile);
const ROOT_DIR = process.cwd();
const DEBOUNCE_MS = 4000;
const AUTO_PUSH = process.argv.includes('--push');

const IGNORED_PREFIXES = ['.git', 'node_modules', 'dist', '.vite'];

let timer = null;
let isCommitting = false;
let pendingWhileBusy = false;

function isIgnored(filePath) {
  if (!filePath) return true;
  const normalized = filePath.replace(/\\/g, '/');
  return IGNORED_PREFIXES.some(
    (prefix) => normalized === prefix || normalized.startsWith(`${prefix}/`)
  );
}

async function git(args) {
  const { stdout } = await execFileAsync('git', args, { cwd: ROOT_DIR });
  return stdout.trim();
}

async function commitChanges() {
  if (isCommitting) {
    pendingWhileBusy = true;
    return;
  }

  isCommitting = true;
  try {
    const status = await git(['status', '--porcelain']);
    if (!status) {
      return;
    }

    const changedFiles = status
      .split(/\r?\n/)
      .filter(Boolean)
      .map((line) => path.basename(line.slice(3).trim()));

    const summary =
      changedFiles.length <= 3
        ? changedFiles.join(', ')
        : `${changedFiles.slice(0, 3).join(', ')} +${changedFiles.length - 3} lainnya`;

    await git(['add', '-A']);
    const message = `chore: auto-commit (${summary})`;
    await git(['commit', '-m', message]);

    const timestamp = new Date().toLocaleTimeString('id-ID', { hour12: false });
    console.log(`[${timestamp}] Committed: ${message}`);

    if (AUTO_PUSH) {
      await git(['push']);
      console.log(`[${timestamp}] Pushed ke remote.`);
    }
  } catch (error) {
    console.error('[auto-commit] Gagal:', error.message);
  } finally {
    isCommitting = false;
    if (pendingWhileBusy) {
      pendingWhileBusy = false;
      scheduleCommit();
    }
  }
}

function scheduleCommit() {
  if (timer) clearTimeout(timer);
  timer = setTimeout(() => {
    timer = null;
    commitChanges();
  }, DEBOUNCE_MS);
}

console.log(
  `[auto-commit] Memantau perubahan di ${ROOT_DIR} (debounce ${DEBOUNCE_MS / 1000}s${AUTO_PUSH ? ', auto-push aktif' : ''})...`
);

watch(ROOT_DIR, { recursive: true }, (_eventType, filename) => {
  if (isIgnored(filename)) return;
  scheduleCommit();
});
