const fs = require('fs');
const path = require('path');

function getArg(flag) {
  const idx = process.argv.indexOf(flag);
  return idx !== -1 && process.argv[idx + 1] ? process.argv[idx + 1] : null;
}

const projectArg = getArg('--project') || process.env.ENGSTUDIO_PROJECT || null;
const dataDirArg = getArg('--data-dir') || process.env.ENGSTUDIO_DATA_DIR || null;

let PROJECT_ROOT = __dirname;
if (dataDirArg) {
  PROJECT_ROOT = path.resolve(dataDirArg);
} else if (projectArg) {
  if (!/^[a-z0-9._-]+$/i.test(projectArg) || projectArg.includes('..')) {
    console.error(`Nome de projeto inválido: ${projectArg}`);
    process.exit(1);
  }
  PROJECT_ROOT = path.resolve(__dirname, '..', projectArg, 'doc', 'eng-studio');
}

const DATA_DIR = path.join(PROJECT_ROOT, 'data');
const SIGNAL_FILE = path.join(DATA_DIR, '.inbox-signal.json');
const STATE_FILE = path.join(DATA_DIR, '.cli-state.json');

const positionalTimeout = process.argv.slice(2).find((a) => /^\d+$/.test(a));
const TIMEOUT_MS = Number(getArg('--timeout') || positionalTimeout) || 8 * 60 * 1000; // default 8 min

function readJson(p) {
  try {
    return JSON.parse(fs.readFileSync(p, 'utf8'));
  } catch {
    return null;
  }
}

function writeState(status, detail = '') {
  try {
    fs.mkdirSync(DATA_DIR, { recursive: true });
    const tmp = STATE_FILE + '.tmp';
    fs.writeFileSync(
      tmp,
      JSON.stringify({ status, detail, updatedAt: new Date().toISOString() }, null, 2) + '\n',
      'utf8'
    );
    fs.renameSync(tmp, STATE_FILE);
  } catch {}
}

const initialSignal = readJson(SIGNAL_FILE);
const initialId = initialSignal ? initialSignal.id : null;

writeState('listening', 'CLI ouvindo mensagens do navegador');

let finished = false;
function finish(code, payload) {
  if (finished) return;
  finished = true;
  clearInterval(pollTimer);
  clearInterval(heartbeatTimer);
  clearTimeout(timeoutTimer);
  if (payload) {
    writeState('thinking', 'CLI processando sua mensagem...');
    console.log(JSON.stringify(payload, null, 2));
  } else {
    writeState('idle', 'Aguardando reconexão');
  }
  process.exit(code);
}

const pollTimer = setInterval(() => {
  const sig = readJson(SIGNAL_FILE);
  if (sig && sig.id && sig.id !== initialId) {
    finish(0, sig);
  }
}, 350);

const heartbeatTimer = setInterval(() => {
  writeState('listening', 'CLI ouvindo mensagens do navegador');
}, 15000);

const timeoutTimer = setTimeout(() => {
  console.log(JSON.stringify({ timeout: true }));
  finish(0, null);
}, TIMEOUT_MS);

process.on('SIGINT', () => finish(0, null));
process.on('SIGTERM', () => finish(0, null));
