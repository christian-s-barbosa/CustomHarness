const http = require('http');
const https = require('https');
const fs = require('fs');
const path = require('path');

const ROOT = __dirname;

function getArg(flag) {
  const idx = process.argv.indexOf(flag);
  return idx !== -1 && process.argv[idx + 1] ? process.argv[idx + 1] : null;
}

const projectArg = getArg('--project') || process.env.ENGSTUDIO_PROJECT || null;
const dataDirArg = getArg('--data-dir') || process.env.ENGSTUDIO_DATA_DIR || null;

let PROJECT_ROOT = ROOT;
if (dataDirArg) {
  PROJECT_ROOT = path.resolve(dataDirArg);
} else if (projectArg) {
  if (!/^[a-z0-9._-]+$/i.test(projectArg) || projectArg.includes('..')) {
    console.error(`Nome de projeto inválido: ${projectArg}`);
    process.exit(1);
  }
  PROJECT_ROOT = path.resolve(ROOT, '..', projectArg, 'doc', 'eng-studio');
}

const DATA_DIR = path.join(PROJECT_ROOT, 'data');
const SCREENS_DIR = path.join(PROJECT_ROOT, 'screens');
const STAGES_FILE = path.join(PROJECT_ROOT, 'stages.json');
const CHAT_FILE = path.join(DATA_DIR, 'chat.json');
const INBOX_SIGNAL_FILE = path.join(DATA_DIR, '.inbox-signal.json');
const CLI_STATE_FILE = path.join(DATA_DIR, '.cli-state.json');

const PORT = Number(getArg('--port')) || Number(process.env.PORT) || 3737;

const MIME_TYPES = {
  '.html': 'text/html; charset=utf-8',
  '.css': 'text/css; charset=utf-8',
  '.js': 'application/javascript; charset=utf-8',
  '.json': 'application/json; charset=utf-8',
  '.svg': 'image/svg+xml',
  '.png': 'image/png',
  '.ico': 'image/x-icon',
};

const sseClients = new Set();
const recentWrites = new Map();

function broadcast(event, payload) {
  const data = `event: ${event}\ndata: ${JSON.stringify(payload)}\n\n`;
  for (const res of sseClients) {
    try {
      res.write(data);
    } catch {
      sseClients.delete(res);
    }
  }
}

function sendJson(res, status, obj) {
  const body = JSON.stringify(obj, null, 2);
  res.writeHead(status, {
    'Content-Type': 'application/json; charset=utf-8',
    'Cache-Control': 'no-store',
  });
  res.end(body);
}

function readBody(req) {
  return new Promise((resolve, reject) => {
    const chunks = [];
    let size = 0;
    req.on('data', (chunk) => {
      size += chunk.length;
      if (size > 5 * 1024 * 1024) {
        reject(new Error('Payload too large'));
        req.destroy();
        return;
      }
      chunks.push(chunk);
    });
    req.on('end', () => resolve(Buffer.concat(chunks).toString('utf8')));
    req.on('error', reject);
  });
}

function safeStageId(id) {
  return /^[a-z0-9-]+$/i.test(id) ? id : null;
}

function readJsonFile(filePath, fallback = null) {
  try {
    return JSON.parse(fs.readFileSync(filePath, 'utf8'));
  } catch {
    return fallback;
  }
}

function writeJsonAtomic(filePath, data, clientId) {
  fs.mkdirSync(path.dirname(filePath), { recursive: true });
  const normalized = path.resolve(filePath).toLowerCase();
  if (clientId) {
    recentWrites.set(normalized, { clientId, at: Date.now() });
  }
  const tmpPath = `${filePath}.tmp`;
  fs.writeFileSync(tmpPath, JSON.stringify(data, null, 2) + '\n', 'utf8');
  fs.renameSync(tmpPath, filePath);
}

function getCliState() {
  const st = readJsonFile(CLI_STATE_FILE, { status: 'idle' });
  if (st.updatedAt && Date.now() - Date.parse(st.updatedAt) > 10 * 60 * 1000) {
    return { status: 'idle' };
  }
  return st;
}

function signalInbox(eventPayload) {
  writeJsonAtomic(INBOX_SIGNAL_FILE, {
    ...eventPayload,
    id: 'sig-' + Date.now(),
    at: new Date().toISOString(),
  });
}

function isLocalHostname(hostname) {
  const h = String(hostname || '').toLowerCase();
  return h === '127.0.0.1' || h === 'localhost' || h === '::1' || h === '[::1]';
}

function isAllowedOrigin(origin) {
  if (!origin) return true;
  try {
    const parsed = new URL(origin);
    if (parsed.protocol !== 'http:') return false;
    const port = parsed.port || '80';
    return isLocalHostname(parsed.hostname) && Number(port) === PORT;
  } catch {
    return false;
  }
}

function isAllowedHost(hostHeader) {
  if (!hostHeader) return false;
  const host = String(hostHeader).toLowerCase();
  return host === `127.0.0.1:${PORT}` || host === `localhost:${PORT}` || host === `[::1]:${PORT}`;
}

function probeUrl(targetUrl) {
  return new Promise((resolve) => {
    try {
      const parsed = new URL(targetUrl);
      if (parsed.protocol !== 'http:' && parsed.protocol !== 'https:') {
        return resolve({ ok: false, error: 'Protocolo inválido' });
      }
      if (!isLocalHostname(parsed.hostname)) {
        return resolve({ ok: false, error: 'Apenas hosts locais (localhost / 127.0.0.1 / ::1) são permitidos' });
      }
      const lib = parsed.protocol === 'https:' ? https : http;
      const req = lib.request(
        parsed,
        { method: 'GET', timeout: 1500 },
        (resp) => {
          resp.resume();
          resolve({ ok: resp.statusCode < 500, status: resp.statusCode });
        }
      );
      req.on('timeout', () => {
        req.destroy();
        resolve({ ok: false, error: 'Timeout ao conectar' });
      });
      req.on('error', (err) => {
        resolve({ ok: false, error: err.code || err.message });
      });
      req.end();
    } catch (err) {
      resolve({ ok: false, error: err.message });
    }
  });
}

function collectAllNotes() {
  const manifest = readJsonFile(STAGES_FILE, { stages: [] });
  const all = [];
  for (const stage of manifest.stages || []) {
    const dataPath = path.join(DATA_DIR, `${stage.id}.json`);
    const stageData = readJsonFile(dataPath, {});
    const notes = Array.isArray(stageData.notes) ? stageData.notes : [];
    for (const note of notes) {
      all.push({
        ...note,
        stageId: stage.id,
        stageTitle: stage.title,
        stagePage: stage.page,
      });
    }
  }
  return all.sort((a, b) => (b.createdAt || '').localeCompare(a.createdAt || ''));
}

function collectSummary() {
  const manifest = readJsonFile(STAGES_FILE, { stages: [] });
  const stats = {};
  for (const stage of manifest.stages || []) {
    const dataPath = path.join(DATA_DIR, `${stage.id}.json`);
    const d = readJsonFile(dataPath, {});
    const notes = Array.isArray(d.notes) ? d.notes : [];
    const openNotes = notes.filter((n) => n.status !== 'resolved').length;
    let count = 0;
    let countLabel = 'itens';
    if (Array.isArray(d.nodes)) {
      count = d.nodes.length;
      countLabel = stage.id === 'data-model' ? 'entidades' : stage.id === 'wireframes' ? 'telas' : 'nós';
    } else if (Array.isArray(d.items)) {
      count = d.items.length;
      countLabel = 'requisitos';
    } else if (Array.isArray(d.endpoints)) {
      count = d.endpoints.length;
      countLabel = 'endpoints';
    } else if (Array.isArray(d.tasks)) {
      count = d.tasks.length;
      countLabel = 'tarefas';
    }
    stats[stage.id] = {
      count,
      countLabel,
      edges: Array.isArray(d.edges) ? d.edges.length : 0,
      openNotes,
      totalNotes: notes.length,
      updatedAt: d.updatedAt || null,
    };
  }
  return {
    manifest,
    stats,
    notes: collectAllNotes(),
    cliState: getCliState(),
    activeProject: projectArg || manifest.projectName || 'default',
    projectDir: PROJECT_ROOT,
  };
}

const server = http.createServer(async (req, res) => {
  if (!isAllowedHost(req.headers.host)) {
    return sendJson(res, 403, { error: 'Host não permitido' });
  }
  if (req.headers.origin && !isAllowedOrigin(req.headers.origin)) {
    return sendJson(res, 403, { error: 'Origem não permitida' });
  }

  let url;
  let pathname;
  try {
    url = new URL(req.url, `http://${req.headers.host}`);
    pathname = decodeURIComponent(url.pathname);
  } catch {
    return sendJson(res, 400, { error: 'URL inválida' });
  }

  // Bloqueia CSRF/no-cors em mutações (exige Content-Type JSON + X-Client-Id + Origin local)
  if (req.method === 'POST' || req.method === 'PUT' || req.method === 'PATCH' || req.method === 'DELETE') {
    const ct = String(req.headers['content-type'] || '').toLowerCase();
    const cid = String(req.headers['x-client-id'] || '').trim();
    if (!ct.startsWith('application/json') || !cid) {
      return sendJson(res, 403, { error: 'Mutação exige Content-Type: application/json e X-Client-Id' });
    }
  }

  // SSE Live Reload endpoint
  if (req.method === 'GET' && pathname === '/api/events') {
    res.writeHead(200, {
      'Content-Type': 'text/event-stream; charset=utf-8',
      'Cache-Control': 'no-cache, no-transform',
      Connection: 'keep-alive',
    });
    res.write(
      `event: connected\ndata: ${JSON.stringify({ ok: true, cliState: getCliState(), time: new Date().toISOString() })}\n\n`
    );
    sseClients.add(res);
    req.on('close', () => sseClients.delete(res));
    return;
  }

  // API: Probe a local URL for Wireframes Live Preview
  if (req.method === 'GET' && pathname === '/api/probe') {
    const target = url.searchParams.get('url') || '';
    const resolved = target.startsWith('/') ? `http://127.0.0.1:${PORT}${target}` : target;
    const result = await probeUrl(resolved);
    return sendJson(res, 200, { url: resolved, ...result });
  }

  // API: Live Chat with CLI
  if (pathname === '/api/chat') {
    if (req.method === 'GET') {
      const chat = readJsonFile(CHAT_FILE, { messages: [] });
      return sendJson(res, 200, { messages: chat.messages || [], cliState: getCliState() });
    }
    if (req.method === 'POST') {
      try {
        const body = JSON.parse(await readBody(req));
        const text = String(body.text || '').trim();
        if (!text) return sendJson(res, 400, { error: 'Mensagem vazia' });
        const chat = readJsonFile(CHAT_FILE, { messages: [] });
        chat.messages = Array.isArray(chat.messages) ? chat.messages : [];
        const msg = {
          id: 'msg-' + Date.now(),
          author: body.author === 'cli' ? 'cli' : 'user',
          stageId: body.stageId || 'dashboard',
          text,
          createdAt: new Date().toISOString(),
        };
        chat.messages.push(msg);
        const clientId = req.headers['x-client-id'] || 'browser';
        writeJsonAtomic(CHAT_FILE, chat, clientId);
        broadcast('chat-changed', { source: 'browser', clientId, message: msg });
        if (msg.author === 'user') {
          signalInbox({ kind: 'chat', stageId: msg.stageId, text: msg.text, messageId: msg.id });
        }
        return sendJson(res, 200, { ok: true, message: msg });
      } catch (err) {
        return sendJson(res, 400, { error: err.message });
      }
    }
  }

  // API: Summary for Dashboard
  if (req.method === 'GET' && pathname === '/api/summary') {
    return sendJson(res, 200, collectSummary());
  }

  // API: Stages manifest
  if (pathname === '/api/stages') {
    if (req.method === 'GET') {
      const data = readJsonFile(STAGES_FILE);
      if (!data) return sendJson(res, 404, { error: 'stages.json not found' });
      return sendJson(res, 200, data);
    }
    if (req.method === 'PUT') {
      try {
        const body = JSON.parse(await readBody(req));
        body.updatedAt = new Date().toISOString();
        const clientId = req.headers['x-client-id'] || 'browser';
        writeJsonAtomic(STAGES_FILE, body, clientId);
        broadcast('stages-changed', { source: 'browser', clientId, updatedAt: body.updatedAt });
        return sendJson(res, 200, { ok: true, updatedAt: body.updatedAt });
      } catch (err) {
        return sendJson(res, 400, { error: err.message });
      }
    }
  }

  // API: Stage data CRUD
  const dataMatch = pathname.match(/^\/api\/data\/([a-z0-9-]+)$/i);
  if (dataMatch) {
    const stageId = safeStageId(dataMatch[1]);
    if (!stageId) return sendJson(res, 400, { error: 'Invalid stage id' });
    const filePath = path.join(DATA_DIR, `${stageId}.json`);

    if (req.method === 'GET') {
      const data = readJsonFile(filePath);
      if (!data) return sendJson(res, 404, { error: 'Stage data not found' });
      return sendJson(res, 200, data);
    }

    if (req.method === 'PUT') {
      try {
        const prev = readJsonFile(filePath, {});
        const prevOpenUserNoteIds = new Set(
          (prev.notes || [])
            .filter((n) => n.author === 'user' && n.status !== 'resolved')
            .map((n) => n.id)
        );

        const body = JSON.parse(await readBody(req));
        body.updatedAt = new Date().toISOString();
        const clientId = req.headers['x-client-id'] || 'browser';
        writeJsonAtomic(filePath, body, clientId);
        broadcast('data-changed', {
          stageId,
          source: 'browser',
          clientId,
          updatedAt: body.updatedAt,
        });

        // If user just added a new open note, automatically wake up the CLI listener!
        const newUserNotes = (body.notes || []).filter(
          (n) => n.author === 'user' && n.status !== 'resolved' && !prevOpenUserNoteIds.has(n.id)
        );
        if (newUserNotes.length > 0) {
          const latest = newUserNotes[0];
          signalInbox({
            kind: 'note',
            stageId,
            target: latest.target || '',
            text: latest.text || '',
            noteId: latest.id,
          });
        }

        return sendJson(res, 200, { ok: true, updatedAt: body.updatedAt });
      } catch (err) {
        return sendJson(res, 400, { error: err.message });
      }
    }
  }

  // API: All pending notes across stages
  if (req.method === 'GET' && pathname === '/api/notes') {
    return sendJson(res, 200, { notes: collectAllNotes() });
  }

  // Project custom HTML screens (/screens/<file>)
  if (req.method === 'GET' && pathname.startsWith('/screens/')) {
    const relScreen = pathname.slice('/screens/'.length);
    const fullScreen = path.resolve(SCREENS_DIR, relScreen);
    const screensPrefix = path.resolve(SCREENS_DIR) + path.sep;
    if (!fullScreen.startsWith(screensPrefix)) {
      res.writeHead(403);
      return res.end('Forbidden');
    }
    return fs.stat(fullScreen, (err, stat) => {
      if (err || !stat.isFile()) {
        res.writeHead(404, { 'Content-Type': 'text/plain; charset=utf-8' });
        return res.end('Screen not found');
      }
      const ext = path.extname(fullScreen).toLowerCase();
      res.writeHead(200, {
        'Content-Type': MIME_TYPES[ext] || 'application/octet-stream',
        'Cache-Control': 'no-store',
      });
      fs.createReadStream(fullScreen).pipe(res);
    });
  }

  // Static files (allowlist estrita: index.html, /assets/*, /pages/*)
  const relPath = pathname === '/' ? 'index.html' : pathname.replace(/^\/+/, '');
  const isAllowedStatic =
    relPath === 'index.html' ||
    relPath.startsWith('assets/') ||
    relPath.startsWith('pages/');
  if (!isAllowedStatic) {
    res.writeHead(404, { 'Content-Type': 'text/plain; charset=utf-8' });
    return res.end('Not found');
  }
  const fullPath = path.resolve(ROOT, relPath);
  const rootPrefix = path.resolve(ROOT) + path.sep;
  if (!fullPath.startsWith(rootPrefix)) {
    res.writeHead(403);
    return res.end('Forbidden');
  }

  fs.stat(fullPath, (err, stat) => {
    if (err || !stat.isFile()) {
      res.writeHead(404, { 'Content-Type': 'text/plain; charset=utf-8' });
      return res.end('Not found');
    }
    const ext = path.extname(fullPath).toLowerCase();
    res.writeHead(200, {
      'Content-Type': MIME_TYPES[ext] || 'application/octet-stream',
      'Cache-Control': 'no-store',
    });
    fs.createReadStream(fullPath).pipe(res);
  });
});

// Watch files for external edits (e.g., from the CLI / agent)
const debounceTimers = new Map();

function handleFileChange(baseDir, filename) {
  if (!filename || filename.endsWith('.tmp')) return;
  const fullPath = path.resolve(baseDir, filename);
  const normalized = fullPath.toLowerCase();

  const recent = recentWrites.get(normalized);
  if (recent && Date.now() - recent.at < 450) {
    return;
  }

  clearTimeout(debounceTimers.get(normalized));
  debounceTimers.set(
    normalized,
    setTimeout(() => {
      debounceTimers.delete(normalized);
      if (normalized === path.resolve(CLI_STATE_FILE).toLowerCase()) {
        broadcast('cli-state', getCliState());
        return;
      }
      if (normalized === path.resolve(CHAT_FILE).toLowerCase()) {
        broadcast('chat-changed', { source: 'external', time: new Date().toISOString() });
        return;
      }
      if (normalized === path.resolve(STAGES_FILE).toLowerCase()) {
        broadcast('stages-changed', { source: 'external', time: new Date().toISOString() });
        return;
      }
      if (normalized.startsWith(path.resolve(DATA_DIR).toLowerCase()) && filename.endsWith('.json')) {
        if (filename.startsWith('.')) return;
        const stageId = path.basename(filename, '.json');
        broadcast('data-changed', { stageId, source: 'external', time: new Date().toISOString() });
        return;
      }
      if (/\.(html|css|js)$/i.test(filename)) {
        broadcast('reload', { file: filename, source: 'external' });
      }
    }, 120)
  );
}

function setupWatchers() {
  const dirs = Array.from(
    new Set([
      ROOT,
      path.join(ROOT, 'pages'),
      path.join(ROOT, 'assets'),
      PROJECT_ROOT,
      DATA_DIR,
      SCREENS_DIR,
    ])
  );
  for (const dir of dirs) {
    if (!fs.existsSync(dir)) fs.mkdirSync(dir, { recursive: true });
    try {
      fs.watch(dir, (eventType, filename) => handleFileChange(dir, filename));
    } catch (err) {
      console.warn(`Watcher warning for ${dir}:`, err.message);
    }
  }
}

setInterval(() => {
  for (const res of sseClients) {
    try {
      res.write(': ping\n\n');
    } catch {
      sseClients.delete(res);
    }
  }
}, 25000);

setupWatchers();

server.listen(PORT, '127.0.0.1', () => {
  console.log(`EngStudio rodando em http://localhost:${PORT}`);
  console.log(`Projeto ativo: ${projectArg || '(padrão)'} -> ${PROJECT_ROOT}`);
  console.log(`Live Chat + Notes + SSE ativos em ${DATA_DIR}`);
});
