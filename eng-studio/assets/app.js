(function () {
  const clientId = 'tab-' + Math.random().toString(36).slice(2, 10);

  const STATUS_LABELS = {
    draft: 'Rascunho',
    in_progress: 'Em progresso',
    review: 'Em revisão',
    approved: 'Aprovada',
  };

  function applySavedTheme() {
    const saved = localStorage.getItem('engstudio-theme') || 'dark';
    document.documentElement.setAttribute('data-theme', saved);
  }

  function toggleTheme() {
    const current = document.documentElement.getAttribute('data-theme') || 'dark';
    const next = current === 'dark' ? 'light' : 'dark';
    document.documentElement.setAttribute('data-theme', next);
    localStorage.setItem('engstudio-theme', next);
  }

  function escapeHtml(str) {
    return String(str ?? '')
      .replace(/&/g, '&amp;')
      .replace(/</g, '&lt;')
      .replace(/>/g, '&gt;')
      .replace(/"/g, '&quot;');
  }

  function toast(message) {
    let container = document.querySelector('.toast-container');
    if (!container) {
      container = document.createElement('div');
      container.className = 'toast-container';
      document.body.appendChild(container);
    }
    const el = document.createElement('div');
    el.className = 'toast';
    el.textContent = message;
    container.appendChild(el);
    setTimeout(() => {
      el.style.opacity = '0';
      setTimeout(() => el.remove(), 220);
    }, 3000);
  }

  async function fetchJson(url) {
    const res = await fetch(url, { cache: 'no-store' });
    if (!res.ok) throw new Error(`HTTP ${res.status}`);
    return res.json();
  }

  async function putJson(url, data) {
    const res = await fetch(url, {
      method: 'PUT',
      headers: {
        'Content-Type': 'application/json',
        'X-Client-Id': clientId,
      },
      body: JSON.stringify(data),
    });
    if (!res.ok) throw new Error(`HTTP ${res.status}`);
    return res.json();
  }

  async function loadStages() {
    return fetchJson('/api/stages');
  }

  async function saveStages(manifest) {
    return putJson('/api/stages', manifest);
  }

  async function loadStageData(stageId) {
    return fetchJson(`/api/data/${stageId}`);
  }

  async function saveStageData(stageId, data) {
    return putJson(`/api/data/${stageId}`, data);
  }

  async function loadSummary() {
    return fetchJson('/api/summary');
  }

  function renderSidebar(manifest, activeStageId) {
    const sidebar = document.getElementById('sidebar');
    if (!sidebar) return;

    const enabledStages = (manifest.stages || []).filter((s) => s.enabled);

    sidebar.innerHTML = `
      <div class="sidebar-brand">
        <div class="brand-logo">ES</div>
        <div class="brand-text">
          <div class="brand-title">${escapeHtml(manifest.projectName || 'EngStudio')}</div>
          <div class="brand-sub">Engenharia Visual ↔ CLI</div>
        </div>
      </div>
      <nav class="sidebar-nav">
        <div class="nav-section-label">Geral</div>
        <a class="nav-link ${activeStageId === 'dashboard' ? 'active' : ''}" href="/">
          <span>◈</span>
          <span>Dashboard & Módulos</span>
        </a>
        <div class="nav-section-label">Etapas Ativas (${enabledStages.length})</div>
        ${enabledStages
          .map(
            (s) => `
          <a class="nav-link ${activeStageId === s.id ? 'active' : ''}" href="${escapeHtml(s.page)}">
            <span class="nav-dot ${escapeHtml(s.status || 'draft')}"></span>
            <span>${escapeHtml(s.shortTitle || s.title)}</span>
            <span class="nav-badge ${s.mode === 'canvas' ? 'canvas-tag' : ''}">${
              s.mode === 'canvas' ? 'canvas' : 'lista'
            }</span>
          </a>
        `
          )
          .join('')}
      </nav>
      <div class="sidebar-footer">
        <div class="sync-pill">
          <span class="sync-dot" id="sync-dot"></span>
          <span id="sync-label">Live Sync</span>
        </div>
        <button class="btn sm icon-only" id="theme-toggle" title="Alternar tema claro/escuro">◐</button>
      </div>
    `;

    sidebar.querySelector('#theme-toggle')?.addEventListener('click', toggleTheme);
  }

  function mountNotesDrawer(stageId, getData, setDataAndSave) {
    let drawer = document.getElementById('notes-drawer');
    if (!drawer) {
      drawer = document.createElement('aside');
      drawer.id = 'notes-drawer';
      drawer.className = 'notes-drawer';
      document.body.appendChild(drawer);
    }

    function renderNotes() {
      const data = getData() || {};
      const notes = Array.isArray(data.notes) ? data.notes : [];
      const openCount = notes.filter((n) => n.status !== 'resolved').length;

      const btnBadge = document.getElementById('notes-count-badge');
      if (btnBadge) {
        btnBadge.textContent = String(openCount);
        btnBadge.style.display = openCount > 0 ? 'inline-flex' : 'none';
      }

      drawer.innerHTML = `
        <div class="notes-header">
          <div>
            <strong>Notas para a CLI</strong>
            <div style="font-size:11px;color:var(--text-muted)">Salvo em data/${escapeHtml(stageId)}.json</div>
          </div>
          <button class="btn sm" id="close-notes">Fechar</button>
        </div>
        <div class="notes-list">
          ${
            notes.length === 0
              ? '<div class="empty-state">Nenhuma anotação ainda.<br/>Deixe um pedido ou dúvida abaixo e depois peça na CLI para revisar!</div>'
              : notes
                  .map(
                    (n) => `
                <div class="note-item ${n.status === 'resolved' ? 'resolved' : ''} ${
                      n.author === 'cli' ? 'from-cli' : ''
                    }">
                  <div style="display:flex;justify-content:space-between;align-items:center;gap:6px">
                    <span class="badge ${n.author === 'cli' ? 'cyan' : 'amber'}">${
                      n.author === 'cli' ? 'CLI / Agente' : 'Você'
                    }</span>
                    ${n.target ? `<span class="badge mono">${escapeHtml(n.target)}</span>` : ''}
                    <span style="margin-left:auto;font-size:10.5px;color:var(--text-dim)">${
                      n.status === 'resolved' ? 'Resolvida' : 'Aberta'
                    }</span>
                  </div>
                  <div style="font-size:12.5px;white-space:pre-wrap">${escapeHtml(n.text)}</div>
                  <div style="display:flex;gap:6px;margin-top:2px">
                    <button class="btn sm" data-toggle-note="${escapeHtml(n.id)}">${
                      n.status === 'resolved' ? 'Reabrir' : 'Marcar resolvida'
                    }</button>
                    <button class="btn sm danger" data-delete-note="${escapeHtml(n.id)}">Excluir</button>
                  </div>
                </div>
              `
                  )
                  .join('')
          }
        </div>
        <form class="notes-form" id="add-note-form">
          <input class="input" id="note-target" placeholder="Referência opcional (ex: RF-02, Nó API, Tabela Users)" />
          <textarea class="textarea" id="note-text" placeholder="Ex: Trocar banco para Postgres ou detalhar erro de login..." required></textarea>
          <button class="btn primary" type="submit">Adicionar nota para a CLI</button>
        </form>
      `;

      drawer.querySelector('#close-notes')?.addEventListener('click', () => {
        drawer.classList.remove('open');
      });

      drawer.querySelectorAll('[data-toggle-note]').forEach((btn) => {
        btn.addEventListener('click', () => {
          const id = btn.getAttribute('data-toggle-note');
          const d = getData();
          d.notes = (d.notes || []).map((n) =>
            n.id === id ? { ...n, status: n.status === 'resolved' ? 'open' : 'resolved' } : n
          );
          setDataAndSave(d);
          renderNotes();
        });
      });

      drawer.querySelectorAll('[data-delete-note]').forEach((btn) => {
        btn.addEventListener('click', () => {
          const id = btn.getAttribute('data-delete-note');
          const d = getData();
          d.notes = (d.notes || []).filter((n) => n.id !== id);
          setDataAndSave(d);
          renderNotes();
        });
      });

      drawer.querySelector('#add-note-form')?.addEventListener('submit', (e) => {
        e.preventDefault();
        const text = drawer.querySelector('#note-text').value.trim();
        const target = drawer.querySelector('#note-target').value.trim();
        if (!text) return;
        const d = getData();
        d.notes = Array.isArray(d.notes) ? d.notes : [];
        d.notes.unshift({
          id: 'note-' + Date.now(),
          author: 'user',
          target,
          text,
          status: 'open',
          createdAt: new Date().toISOString(),
        });
        setDataAndSave(d);
        renderNotes();
        toast('Nota salva em disco para a CLI ler!');
      });
    }

    const openBtn = document.getElementById('open-notes-btn');
    if (openBtn && !openBtn.dataset.bound) {
      openBtn.dataset.bound = '1';
      openBtn.addEventListener('click', () => {
        drawer.classList.toggle('open');
        renderNotes();
      });
    }

    return { renderNotes };
  }

  function setupTopbarStatus(manifest, stageId, onManifestChanged) {
    const sel = document.getElementById('stage-status-select');
    if (!sel) return;
    const stage = (manifest.stages || []).find((s) => s.id === stageId);
    if (!stage) return;
    sel.value = stage.status || 'draft';

    if (!sel.dataset.bound) {
      sel.dataset.bound = '1';
      sel.addEventListener('change', async () => {
        const fresh = await loadStages();
        const st = (fresh.stages || []).find((s) => s.id === stageId);
        if (st) {
          st.status = sel.value;
          await saveStages(fresh);
          renderSidebar(fresh, stageId);
          toast(`Status atualizado para "${STATUS_LABELS[sel.value] || sel.value}"`);
          if (onManifestChanged) onManifestChanged(fresh);
        }
      });
    }
  }

  let currentCliState = { status: 'idle', detail: '' };
  let chatMessages = [];
  let currentActiveStageId = 'dashboard';

  function cliStateText(st) {
    if (!st || st.status === 'idle') return 'CLI em espera';
    if (st.status === 'listening') return 'CLI ouvindo';
    if (st.status === 'thinking') return 'CLI respondendo...';
    return st.status;
  }

  function updateCliStateIndicators() {
    document.querySelectorAll('.cli-dot').forEach((el) => {
      el.className = `cli-dot ${currentCliState.status || 'idle'}`;
    });
    document.querySelectorAll('.cli-state-text').forEach((el) => {
      el.textContent = cliStateText(currentCliState);
    });
  }

  function renderChatMessages() {
    const box = document.getElementById('chat-messages');
    if (!box) return;
    if (!chatMessages.length) {
      box.innerHTML = '<div class="empty-state">Envie uma mensagem para conversar direto com a CLI sem sair do navegador!</div>';
      return;
    }
    box.innerHTML = chatMessages
      .map(
        (m) => `
      <div class="chat-msg ${m.author === 'user' ? 'user' : 'cli'}">
        <div class="chat-msg-meta">
          <span>${m.author === 'user' ? 'Você' : 'Antigravity CLI'}</span>
          <span>${escapeHtml(m.stageId || '')}</span>
        </div>
        <div>${escapeHtml(m.text)}</div>
      </div>
    `
      )
      .join('');
    box.scrollTop = box.scrollHeight;
  }

  async function refreshChat() {
    try {
      const data = await fetchJson('/api/chat');
      chatMessages = data.messages || [];
      if (data.cliState) currentCliState = data.cliState;
      updateCliStateIndicators();
      renderChatMessages();
    } catch {}
  }

  function mountLiveChat(stageId) {
    currentActiveStageId = stageId || 'dashboard';
    if (document.getElementById('chat-fab')) return;

    const fab = document.createElement('button');
    fab.id = 'chat-fab';
    fab.className = 'chat-fab';
    fab.innerHTML = `
      <span class="cli-dot ${currentCliState.status || 'idle'}"></span>
      <span>Chat CLI</span>
      <span class="badge mono cli-state-text" style="font-size:10px">${cliStateText(currentCliState)}</span>
    `;

    const drawer = document.createElement('section');
    drawer.id = 'chat-drawer';
    drawer.className = 'chat-drawer';
    drawer.innerHTML = `
      <div class="notes-header">
        <div style="display:flex;align-items:center;gap:8px">
          <span class="cli-dot ${currentCliState.status || 'idle'}"></span>
          <div>
            <strong>Chat ao Vivo com a CLI</strong>
            <div style="font-size:11px;color:var(--text-muted)" class="cli-state-text">${cliStateText(currentCliState)}</div>
          </div>
        </div>
        <button class="btn sm" id="close-chat-btn">Fechar</button>
      </div>
      <div class="chat-messages" id="chat-messages"></div>
      <form class="notes-form" id="chat-form">
        <div style="display:flex;gap:6px">
          <input class="input" id="chat-input" placeholder="Fale comigo aqui (ex: adicione um requisito...)" autocomplete="off" required />
          <button class="btn primary" type="submit">Enviar</button>
        </div>
      </form>
    `;

    document.body.appendChild(fab);
    document.body.appendChild(drawer);

    fab.addEventListener('click', () => {
      drawer.classList.toggle('open');
      if (drawer.classList.contains('open')) {
        refreshChat();
        setTimeout(() => document.getElementById('chat-input')?.focus(), 50);
      }
    });

    drawer.querySelector('#close-chat-btn').addEventListener('click', () => {
      drawer.classList.remove('open');
    });

    drawer.querySelector('#chat-form').addEventListener('submit', async (e) => {
      e.preventDefault();
      const input = drawer.querySelector('#chat-input');
      const text = input.value.trim();
      if (!text) return;
      input.value = '';
      try {
        const res = await fetch('/api/chat', {
          method: 'POST',
          headers: {
            'Content-Type': 'application/json',
            'X-Client-Id': clientId,
          },
          body: JSON.stringify({ text, stageId: currentActiveStageId, author: 'user' }),
        });
        if (res.ok) {
          const out = await res.json();
          chatMessages.push(out.message);
          renderChatMessages();
        }
      } catch {
        toast('Erro ao enviar mensagem.');
      }
    });

    refreshChat();
  }

  function connectLiveSync({ stageId, onDataChanged, onStagesChanged }) {
    mountLiveChat(stageId);
    let es;
    function start() {
      es = new EventSource('/api/events');
      es.addEventListener('connected', (ev) => {
        const dot = document.getElementById('sync-dot');
        const label = document.getElementById('sync-label');
        if (dot) dot.classList.remove('offline');
        if (label) label.textContent = 'Live Sync';
        try {
          const msg = JSON.parse(ev.data);
          if (msg.cliState) {
            currentCliState = msg.cliState;
            updateCliStateIndicators();
          }
        } catch {}
      });

      es.addEventListener('cli-state', (ev) => {
        try {
          currentCliState = JSON.parse(ev.data);
          updateCliStateIndicators();
        } catch {}
      });

      es.addEventListener('chat-changed', (ev) => {
        const msg = JSON.parse(ev.data);
        if (msg.clientId && msg.clientId === clientId) return;
        refreshChat();
        if (msg.source === 'external') {
          toast('🤖 A CLI respondeu no Chat!');
          document.getElementById('chat-drawer')?.classList.add('open');
        }
      });

      es.addEventListener('data-changed', (ev) => {
        const msg = JSON.parse(ev.data);
        if (msg.clientId && msg.clientId === clientId) return;
        if (stageId === 'dashboard' || msg.stageId === stageId) {
          if (onDataChanged) onDataChanged(msg);
          if (msg.source === 'external') {
            toast('Atualizado automaticamente pela CLI');
          }
        }
      });

      es.addEventListener('stages-changed', (ev) => {
        const msg = JSON.parse(ev.data);
        if (msg.clientId && msg.clientId === clientId) return;
        if (onStagesChanged) onStagesChanged(msg);
        if (msg.source === 'external') {
          toast('Etapas atualizadas pela CLI');
        }
      });

      es.addEventListener('reload', () => {
        window.location.reload();
      });

      es.onerror = () => {
        const dot = document.getElementById('sync-dot');
        const label = document.getElementById('sync-label');
        if (dot) dot.classList.add('offline');
        if (label) label.textContent = 'Reconectando...';
      };
    }
    start();
  }

  applySavedTheme();

  window.EngStudio = {
    clientId,
    STATUS_LABELS,
    escapeHtml,
    toast,
    toggleTheme,
    loadStages,
    saveStages,
    loadStageData,
    saveStageData,
    loadSummary,
    renderSidebar,
    mountNotesDrawer,
    setupTopbarStatus,
    connectLiveSync,
  };
})();
