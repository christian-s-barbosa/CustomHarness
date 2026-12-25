(function () {
  const { escapeHtml, toast } = window.EngStudio;

  function createCanvasEngine(options) {
    const {
      stageEl,
      worldEl,
      svgEl,
      inspectorEl,
      kinds, // [{ id, label, defaultTech? }]
      defaultKind,
      defaultEdgeLabel = '',
      getData,
      onSave,
      renderNodeExtra, // optional (node) => html string
      renderInspectorExtra, // optional (node, updateNode) => html + bind fn
    } = options;

    let panX = 40;
    let panY = 40;
    let zoom = 1;
    let selectedNodeId = null;
    let selectedEdgeId = null;
    let connectMode = false;
    let connectSourceId = null;
    let isPanning = false;
    let panStart = { x: 0, y: 0 };
    let draggingNode = null;
    let dragOffset = { x: 0, y: 0 };
    let saveTimer = null;

    function scheduleSave() {
      clearTimeout(saveTimer);
      saveTimer = setTimeout(() => onSave(), 250);
    }

    function applyTransform() {
      worldEl.style.transform = `translate(${panX}px, ${panY}px) scale(${zoom})`;
      stageEl.style.backgroundPosition = `${panX}px ${panY}px`;
      stageEl.style.backgroundSize = `${20 * zoom}px ${20 * zoom}px`;
      const zLabel = document.getElementById('zoom-label');
      if (zLabel) zLabel.textContent = `${Math.round(zoom * 100)}%`;
    }

    function screenToWorld(clientX, clientY) {
      const rect = stageEl.getBoundingClientRect();
      return {
        x: (clientX - rect.left - panX) / zoom,
        y: (clientY - rect.top - panY) / zoom,
      };
    }

    function getNodeRect(node) {
      const dom = worldEl.querySelector(`.canvas-node[data-id="${node.id}"]`);
      const w = dom ? dom.offsetWidth : 210;
      const h = dom ? dom.offsetHeight : 96;
      return { x: node.x || 0, y: node.y || 0, w, h };
    }

    function renderEdges() {
      const data = getData();
      const nodes = data.nodes || [];
      const edges = data.edges || [];
      const nodeMap = new Map(nodes.map((n) => [n.id, n]));

      let html = `
        <defs>
          <marker id="arrow-head" viewBox="0 0 10 10" refX="9" refY="5" markerWidth="7" markerHeight="7" orient="auto-start-reverse">
            <path d="M 0 1.2 L 10 5 L 0 8.8 z" fill="var(--border-strong)" />
          </marker>
          <marker id="arrow-head-selected" viewBox="0 0 10 10" refX="9" refY="5" markerWidth="7" markerHeight="7" orient="auto-start-reverse">
            <path d="M 0 1.2 L 10 5 L 0 8.8 z" fill="var(--cyan)" />
          </marker>
        </defs>
      `;

      for (const edge of edges) {
        const fromNode = nodeMap.get(edge.from);
        const toNode = nodeMap.get(edge.to);
        if (!fromNode || !toNode) continue;

        const a = getNodeRect(fromNode);
        const b = getNodeRect(toNode);

        const aCenter = { x: a.x + a.w / 2, y: a.y + a.h / 2 };
        const bCenter = { x: b.x + b.w / 2, y: b.y + b.h / 2 };

        let sx, sy, tx, ty, c1x, c1y, c2x, c2y;
        const dx = bCenter.x - aCenter.x;
        const dy = bCenter.y - aCenter.y;

        if (Math.abs(dx) >= Math.abs(dy) * 0.6) {
          // Horizontal flow
          const dir = dx >= 0 ? 1 : -1;
          sx = dir > 0 ? a.x + a.w : a.x;
          sy = aCenter.y;
          tx = dir > 0 ? b.x : b.x + b.w;
          ty = bCenter.y;
          const curve = Math.max(55, Math.min(180, Math.abs(tx - sx) * 0.45));
          c1x = sx + dir * curve;
          c1y = sy;
          c2x = tx - dir * curve;
          c2y = ty;
        } else {
          // Vertical flow
          const dir = dy >= 0 ? 1 : -1;
          sx = aCenter.x;
          sy = dir > 0 ? a.y + a.h : a.y;
          tx = bCenter.x;
          ty = dir > 0 ? b.y : b.y + b.h;
          const curve = Math.max(45, Math.min(160, Math.abs(ty - sy) * 0.45));
          c1x = sx;
          c1y = sy + dir * curve;
          c2x = tx;
          c2y = ty - dir * curve;
        }

        const pathD = `M ${sx} ${sy} C ${c1x} ${c1y}, ${c2x} ${c2y}, ${tx} ${ty}`;
        const midX = 0.125 * sx + 0.375 * c1x + 0.375 * c2x + 0.125 * tx;
        const midY = 0.125 * sy + 0.375 * c1y + 0.375 * c2y + 0.125 * ty;
        const isSel = edge.id === selectedEdgeId;
        const label = edge.label || '';
        const labelW = Math.max(40, label.length * 6.8 + 18);

        html += `
          <g class="canvas-edge-group ${isSel ? 'selected' : ''}" data-edge-id="${escapeHtml(edge.id)}">
            <path class="canvas-edge-hit" d="${pathD}" />
            <path class="canvas-edge-path" d="${pathD}" marker-end="url(#${
          isSel ? 'arrow-head-selected' : 'arrow-head'
        })" />
            ${
              label
                ? `
              <rect class="canvas-edge-label-bg" x="${midX - labelW / 2}" y="${midY - 12}" width="${labelW}" height="24" />
              <text class="canvas-edge-label-text" x="${midX}" y="${midY}">${escapeHtml(label)}</text>
            `
                : ''
            }
          </g>
        `;
      }

      svgEl.innerHTML = html;

      svgEl.querySelectorAll('.canvas-edge-group').forEach((g) => {
        g.addEventListener('click', (e) => {
          e.stopPropagation();
          selectedEdgeId = g.getAttribute('data-edge-id');
          selectedNodeId = null;
          render();
        });
      });
    }

    function renderNodes() {
      const data = getData();
      const nodes = data.nodes || [];
      const kindMap = new Map(kinds.map((k) => [k.id, k.label]));

      // Remove existing node DOMs (keep svgEl!)
      worldEl.querySelectorAll('.canvas-node').forEach((el) => el.remove());

      for (const node of nodes) {
        const el = document.createElement('div');
        el.className = 'canvas-node';
        if (node.id === selectedNodeId) el.classList.add('selected');
        if (node.id === connectSourceId) el.classList.add('connect-source');
        el.dataset.id = node.id;
        el.dataset.kind = node.kind || defaultKind;
        el.style.left = `${node.x || 0}px`;
        el.style.top = `${node.y || 0}px`;

        const extraHtml = renderNodeExtra ? renderNodeExtra(node) : '';

        el.innerHTML = `
          <div class="node-accent-bar"></div>
          <div class="node-port in" title="Entrada da conexão"></div>
          <div class="node-port out" title="Clique para conectar a outro nó"></div>
          <div class="node-body">
            <div class="node-kind-row">
              <span class="node-kind">${escapeHtml(kindMap.get(node.kind) || node.kind || 'Nó')}</span>
              ${node.tech ? `<span class="node-tech">${escapeHtml(node.tech)}</span>` : ''}
            </div>
            <div class="node-title">${escapeHtml(node.title || 'Sem título')}</div>
            ${node.description ? `<div class="node-desc">${escapeHtml(node.description)}</div>` : ''}
            ${extraHtml}
          </div>
        `;

        // Port click for quick connecting
        el.querySelector('.node-port.out')?.addEventListener('mousedown', (e) => {
          e.stopPropagation();
          connectMode = true;
          connectSourceId = node.id;
          stageEl.classList.add('connecting');
          updateConnectButton();
          render();
          toast(`Conectando a partir de "${node.title}". Clique no nó de destino.`);
        });

        el.addEventListener('mousedown', (e) => {
          if (e.button !== 0) return;
          e.stopPropagation();

          if (connectMode) {
            handleConnectClick(node.id);
            return;
          }

          selectedNodeId = node.id;
          selectedEdgeId = null;

          const pt = screenToWorld(e.clientX, e.clientY);
          draggingNode = node;
          dragOffset = { x: pt.x - (node.x || 0), y: pt.y - (node.y || 0) };
          render();
        });

        worldEl.appendChild(el);
      }
    }

    function handleConnectClick(targetId) {
      if (!connectSourceId) {
        connectSourceId = targetId;
        render();
        toast('Origem selecionada. Agora clique no nó de destino.');
        return;
      }
      if (connectSourceId === targetId) {
        connectSourceId = null;
        render();
        return;
      }
      const data = getData();
      data.edges = data.edges || [];
      const newEdge = {
        id: 'e-' + Date.now(),
        from: connectSourceId,
        to: targetId,
        label: defaultEdgeLabel,
      };
      data.edges.push(newEdge);
      connectSourceId = null;
      connectMode = false;
      stageEl.classList.remove('connecting');
      selectedEdgeId = newEdge.id;
      selectedNodeId = null;
      updateConnectButton();
      render();
      onSave();
      toast('Conexão criada! Edite o rótulo no inspetor à direita.');
    }

    function updateConnectButton() {
      const btn = document.getElementById('btn-connect-mode');
      if (btn) btn.classList.toggle('active-tool', connectMode);
    }

    function renderInspector() {
      if (!inspectorEl) return;
      const data = getData();

      if (selectedNodeId) {
        const node = (data.nodes || []).find((n) => n.id === selectedNodeId);
        if (!node) {
          selectedNodeId = null;
        } else {
          const updateNode = (patch) => {
            Object.assign(node, patch);
            renderNodes();
            renderEdges();
            scheduleSave();
          };

          inspectorEl.innerHTML = `
            <div style="display:flex;align-items:center;justify-content:space-between">
              <strong>Editar Nó</strong>
              <span class="badge mono">${escapeHtml(node.id)}</span>
            </div>
            <div class="field-group">
              <label class="field-label">Título</label>
              <input class="input" id="ins-title" value="${escapeHtml(node.title || '')}" />
            </div>
            <div class="field-group">
              <label class="field-label">Tipo</label>
              <select class="select" id="ins-kind">
                ${kinds
                  .map(
                    (k) =>
                      `<option value="${escapeHtml(k.id)}" ${
                        node.kind === k.id ? 'selected' : ''
                      }>${escapeHtml(k.label)}</option>`
                  )
                  .join('')}
              </select>
            </div>
            <div class="field-group">
              <label class="field-label">Tag / Tecnologia (opcional)</label>
              <input class="input" id="ins-tech" value="${escapeHtml(node.tech || '')}" placeholder="Ex: Node.js, PostgreSQL, HTTP..." />
            </div>
            <div class="field-group">
              <label class="field-label">Descrição</label>
              <textarea class="textarea" id="ins-desc">${escapeHtml(node.description || '')}</textarea>
            </div>
            <div id="ins-extra"></div>
            <div class="divider"></div>
            <div style="display:flex;gap:8px">
              <button class="btn" id="ins-start-connect" style="flex:1">↗ Conectar a...</button>
              <button class="btn danger" id="ins-delete-node">Excluir</button>
            </div>
          `;

          inspectorEl.querySelector('#ins-title').addEventListener('input', (e) => {
            updateNode({ title: e.target.value });
          });
          inspectorEl.querySelector('#ins-kind').addEventListener('change', (e) => {
            updateNode({ kind: e.target.value });
          });
          inspectorEl.querySelector('#ins-tech').addEventListener('input', (e) => {
            updateNode({ tech: e.target.value });
          });
          inspectorEl.querySelector('#ins-desc').addEventListener('input', (e) => {
            updateNode({ description: e.target.value });
          });

          inspectorEl.querySelector('#ins-start-connect').addEventListener('click', () => {
            connectMode = true;
            connectSourceId = node.id;
            stageEl.classList.add('connecting');
            updateConnectButton();
            render();
            toast(`Clique no nó de destino para conectar com "${node.title}".`);
          });

          inspectorEl.querySelector('#ins-delete-node').addEventListener('click', () => {
            data.nodes = (data.nodes || []).filter((n) => n.id !== node.id);
            data.edges = (data.edges || []).filter((e) => e.from !== node.id && e.to !== node.id);
            selectedNodeId = null;
            render();
            onSave();
          });

          if (renderInspectorExtra) {
            renderInspectorExtra(inspectorEl.querySelector('#ins-extra'), node, () => {
              renderNodes();
              renderEdges();
              scheduleSave();
            });
          }
          return;
        }
      }

      if (selectedEdgeId) {
        const edge = (data.edges || []).find((e) => e.id === selectedEdgeId);
        if (edge) {
          const fromNode = (data.nodes || []).find((n) => n.id === edge.from);
          const toNode = (data.nodes || []).find((n) => n.id === edge.to);
          inspectorEl.innerHTML = `
            <div style="display:flex;align-items:center;justify-content:space-between">
              <strong>Editar Conexão</strong>
              <span class="badge mono">${escapeHtml(edge.id)}</span>
            </div>
            <div style="font-size:12px;color:var(--text-muted)">
              ${escapeHtml(fromNode?.title || edge.from)} → ${escapeHtml(toNode?.title || edge.to)}
            </div>
            <div class="field-group">
              <label class="field-label">Rótulo da seta</label>
              <input class="input" id="ins-edge-label" value="${escapeHtml(edge.label || '')}" placeholder="Ex: HTTPS / REST, 1:N, Sim..." />
            </div>
            <button class="btn danger" id="ins-delete-edge">Remover conexão</button>
          `;

          inspectorEl.querySelector('#ins-edge-label').addEventListener('input', (e) => {
            edge.label = e.target.value;
            renderEdges();
            scheduleSave();
          });
          inspectorEl.querySelector('#ins-delete-edge').addEventListener('click', () => {
            data.edges = (data.edges || []).filter((e) => e.id !== edge.id);
            selectedEdgeId = null;
            render();
            onSave();
          });
          return;
        }
      }

      const nodesCount = (data.nodes || []).length;
      const edgesCount = (data.edges || []).length;
      inspectorEl.innerHTML = `
        <strong>Inspetor do Canvas</strong>
        <p style="font-size:12.5px;color:var(--text-muted);margin:0">
          Clique em um <strong>nó</strong> ou <strong>seta</strong> para editar propriedades, arraste para reposicionar ou dê <strong>duplo-clique</strong> no fundo para criar um novo nó.
        </p>
        <div style="display:flex;gap:8px;flex-wrap:wrap">
          <span class="badge accent">${nodesCount} nós</span>
          <span class="badge cyan">${edgesCount} conexões</span>
        </div>
        <div class="divider"></div>
        <div class="field-group">
          <label class="field-label">Resumo da Etapa</label>
          <textarea class="textarea" id="stage-summary-input" placeholder="Contexto geral desta etapa...">${escapeHtml(
            data.summary || ''
          )}</textarea>
        </div>
      `;

      inspectorEl.querySelector('#stage-summary-input')?.addEventListener('input', (e) => {
        data.summary = e.target.value;
        scheduleSave();
      });
    }

    function render() {
      renderNodes();
      renderEdges();
      renderInspector();
      applyTransform();
    }

    function addNode(kind, x, y, extraProps = {}) {
      const data = getData();
      data.nodes = data.nodes || [];
      const kObj = kinds.find((k) => k.id === kind) || kinds[0];
      const pos =
        x != null && y != null
          ? { x: Math.round(x / 16) * 16, y: Math.round(y / 16) * 16 }
          : {
              x: Math.round((120 - panX + (data.nodes.length % 4) * 40) / zoom / 16) * 16,
              y: Math.round((120 - panY + (data.nodes.length % 4) * 32) / zoom / 16) * 16,
            };
      const node = {
        id: 'n-' + Date.now().toString(36),
        kind: kObj.id,
        title: `Novo ${kObj.label}`,
        tech: kObj.defaultTech || '',
        description: '',
        x: Math.max(16, pos.x),
        y: Math.max(16, pos.y),
        ...extraProps,
      };
      data.nodes.push(node);
      selectedNodeId = node.id;
      selectedEdgeId = null;
      render();
      onSave();
      return node;
    }

    function autoLayout() {
      const data = getData();
      const nodes = data.nodes || [];
      if (!nodes.length) return;
      const cols = Math.min(4, Math.max(2, Math.ceil(Math.sqrt(nodes.length))));
      nodes.forEach((n, idx) => {
        const col = idx % cols;
        const row = Math.floor(idx / cols);
        n.x = 64 + col * 290;
        n.y = 80 + row * 210;
      });
      render();
      fitToView();
      onSave();
      toast('Layout organizado automaticamente.');
    }

    function fitToView() {
      const data = getData();
      const nodes = data.nodes || [];
      if (!nodes.length) {
        panX = 40;
        panY = 40;
        zoom = 1;
        applyTransform();
        return;
      }
      let minX = Infinity, minY = Infinity, maxX = -Infinity, maxY = -Infinity;
      for (const n of nodes) {
        const r = getNodeRect(n);
        minX = Math.min(minX, r.x);
        minY = Math.min(minY, r.y);
        maxX = Math.max(maxX, r.x + r.w);
        maxY = Math.max(maxY, r.y + r.h);
      }
      const rect = stageEl.getBoundingClientRect();
      const pad = 70;
      const scaleX = (rect.width - pad * 2) / Math.max(200, maxX - minX);
      const scaleY = (rect.height - pad * 2) / Math.max(160, maxY - minY);
      zoom = Math.max(0.45, Math.min(1.15, Math.min(scaleX, scaleY)));
      panX = (rect.width - (maxX - minX) * zoom) / 2 - minX * zoom;
      panY = (rect.height - (maxY - minY) * zoom) / 2 - minY * zoom + 20;
      applyTransform();
    }

    function toggleConnectMode() {
      connectMode = !connectMode;
      connectSourceId = null;
      stageEl.classList.toggle('connecting', connectMode);
      updateConnectButton();
      render();
      if (connectMode) toast('Modo conectar: clique no nó de origem e depois no de destino.');
    }

    // Mouse Pan & Node Drag
    stageEl.addEventListener('mousedown', (e) => {
      if (e.target !== stageEl && e.target !== worldEl && e.target !== svgEl) return;
      if (connectMode) {
        connectMode = false;
        connectSourceId = null;
        stageEl.classList.remove('connecting');
        updateConnectButton();
      }
      selectedNodeId = null;
      selectedEdgeId = null;
      render();
      isPanning = true;
      stageEl.classList.add('panning');
      panStart = { x: e.clientX - panX, y: e.clientY - panY };
    });

    stageEl.addEventListener('dblclick', (e) => {
      if (e.target !== stageEl && e.target !== worldEl && e.target !== svgEl) return;
      const pt = screenToWorld(e.clientX, e.clientY);
      addNode(defaultKind, pt.x - 95, pt.y - 36);
    });

    window.addEventListener('mousemove', (e) => {
      if (draggingNode) {
        const pt = screenToWorld(e.clientX, e.clientY);
        draggingNode.x = Math.max(0, Math.round((pt.x - dragOffset.x) / 16) * 16);
        draggingNode.y = Math.max(0, Math.round((pt.y - dragOffset.y) / 16) * 16);
        const dom = worldEl.querySelector(`.canvas-node[data-id="${draggingNode.id}"]`);
        if (dom) {
          dom.style.left = `${draggingNode.x}px`;
          dom.style.top = `${draggingNode.y}px`;
        }
        renderEdges();
        return;
      }
      if (isPanning) {
        panX = e.clientX - panStart.x;
        panY = e.clientY - panStart.y;
        applyTransform();
      }
    });

    window.addEventListener('mouseup', () => {
      if (draggingNode) {
        draggingNode = null;
        scheduleSave();
      }
      if (isPanning) {
        isPanning = false;
        stageEl.classList.remove('panning');
      }
    });

    stageEl.addEventListener(
      'wheel',
      (e) => {
        e.preventDefault();
        const factor = e.deltaY < 0 ? 1.08 : 0.92;
        const nextZoom = Math.max(0.35, Math.min(2, zoom * factor));
        const rect = stageEl.getBoundingClientRect();
        const mx = e.clientX - rect.left;
        const my = e.clientY - rect.top;
        panX = mx - ((mx - panX) / zoom) * nextZoom;
        panY = my - ((my - panY) / zoom) * nextZoom;
        zoom = nextZoom;
        applyTransform();
      },
      { passive: false }
    );

    window.addEventListener('keydown', (e) => {
      const tag = document.activeElement?.tagName;
      if (tag === 'INPUT' || tag === 'TEXTAREA' || tag === 'SELECT') return;
      if (e.key === 'Escape') {
        connectMode = false;
        connectSourceId = null;
        selectedNodeId = null;
        selectedEdgeId = null;
        stageEl.classList.remove('connecting');
        updateConnectButton();
        render();
      }
      if (e.key === 'Delete' || e.key === 'Backspace') {
        const data = getData();
        if (selectedNodeId) {
          data.nodes = (data.nodes || []).filter((n) => n.id !== selectedNodeId);
          data.edges = (data.edges || []).filter(
            (ed) => ed.from !== selectedNodeId && ed.to !== selectedNodeId
          );
          selectedNodeId = null;
          render();
          onSave();
        } else if (selectedEdgeId) {
          data.edges = (data.edges || []).filter((ed) => ed.id !== selectedEdgeId);
          selectedEdgeId = null;
          render();
          onSave();
        }
      }
    });

    return {
      render,
      addNode,
      autoLayout,
      fitToView,
      toggleConnectMode,
      zoomIn: () => {
        zoom = Math.min(2, zoom * 1.15);
        applyTransform();
      },
      zoomOut: () => {
        zoom = Math.max(0.35, zoom / 1.15);
        applyTransform();
      },
    };
  }

  window.EngCanvas = { createCanvasEngine };
})();
