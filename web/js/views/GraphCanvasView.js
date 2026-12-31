/**
 * GraphCanvasView (SRP, Zero-Lag 60fps HTML5 Canvas Force-Directed Star Map)
 * Renders repository similarity networks with:
 * - Deterministic cluster-seeded initial layout + synchronous warmup (instant first frame)
 * - Spatial-grid accelerated physics with automatic cool-down (0% idle CPU)
 * - Pan, cursor-centered zoom, node dragging, 1-hop neighborhood highlight
 * - Side inspector panel showing exact connection reasons & neighbor jump links
 */

import { escapeHtml, formatShortDate, languageColor, safeUrl } from './ViewHelpers.js';

const CLUSTER_PALETTE = [
  '#0969da', '#1a7f37', '#8250df', '#bf8700', '#cf222e',
  '#0550ae', '#0e7490', '#b45309', '#be185d', '#4d7c0f'
];

const YEAR_PALETTE = {
  '2022': '#6e7781',
  '2023': '#8250df',
  '2024': '#0e7490',
  '2025': '#1a7f37',
  '2026': '#0969da'
};

export class GraphCanvasView {
  constructor(containerEl, { onSelectRepo = null, onFilterLanguage = null, onFilterTopic = null, onEditNote = null, onToggleFavorite = null } = {}) {
    this.containerEl = containerEl;
    this.callbacks = { onSelectRepo, onFilterLanguage, onFilterTopic, onEditNote, onToggleFavorite };

    this.canvas = null;
    this.ctx = null;
    this.inspectorEl = null;
    this.resizeObserver = null;

    this.graph = null;
    this.nodes = [];
    this.edges = [];
    this.nodeById = new Map();
    this.neighborsById = new Map();
    this.favorites = {};
    this.notes = {};

    this.options = {
      includeSharedTopics: true,
      includeSameOwner: true,
      includeSameLanguage: false,
      showIsolated: true,
      minWeight: 2,
      colorBy: 'language',
      scope: 'filtered'
    };

    // Camera state
    this.camera = { x: 0, y: 0, zoom: 1 };
    this.viewport = { width: 800, height: 560, dpr: 1 };

    // Interaction state
    this.hoveredNode = null;
    this.selectedNode = null;
    this.draggingNode = null;
    this.isPanning = false;
    this.pointerStart = { x: 0, y: 0 };
    this.pointerMoved = false;

    // Physics state (automatically sleeps when alpha < 0.004)
    this.alpha = 0;
    this.rafId = null;
    this.needsRedraw = false;
    this.isMounted = false;
  }

  mount(graphData, { favorites = {}, notes = {}, totalRepoCount = 0 } = {}) {
    this.favorites = favorites;
    this.notes = notes;
    this.totalRepoCount = totalRepoCount;

    if (!this.isMounted || !this.containerEl.querySelector('#starGraphCanvas')) {
      this.renderShell();
      this.bindShellEvents();
      this.isMounted = true;
    }

    this.syncControls();
    this.loadGraphData(graphData);
  }

  unmount() {
    if (this.rafId !== null) {
      window.cancelAnimationFrame(this.rafId);
      this.rafId = null;
    }
    if (this.resizeObserver) {
      this.resizeObserver.disconnect();
      this.resizeObserver = null;
    }
    this.isMounted = false;
  }

  renderShell() {
    this.containerEl.className = 'graph-workspace';
    this.containerEl.innerHTML = `
      <div class="graph-controls-bar">
        <div class="graph-control-group">
          <span class="graph-control-label">連線規則</span>
          <label class="graph-toggle-pill">
            <input type="checkbox" id="graphOptTopics" checked>
            <span>共同 Topic</span>
          </label>
          <label class="graph-toggle-pill">
            <input type="checkbox" id="graphOptOwner" checked>
            <span>同作者 / 組織</span>
          </label>
          <label class="graph-toggle-pill">
            <input type="checkbox" id="graphOptLang">
            <span>同程式語言</span>
          </label>
          <label class="graph-toggle-pill">
            <input type="checkbox" id="graphOptIsolated" checked>
            <span>顯示孤立節點</span>
          </label>
        </div>

        <div class="graph-control-group">
          <label class="graph-select-wrap">
            <span>門檻</span>
            <select id="graphMinWeight" class="select-custom select-sm">
              <option value="1">全部關聯 (≥ 1)</option>
              <option value="2" selected>標準關聯 (≥ 2)</option>
              <option value="4">高關聯 (≥ 4)</option>
              <option value="6">核心強關聯 (≥ 6)</option>
            </select>
          </label>
          <label class="graph-select-wrap">
            <span>著色</span>
            <select id="graphColorBy" class="select-custom select-sm">
              <option value="language" selected>依程式語言</option>
              <option value="cluster">依關聯群集</option>
              <option value="year">依收藏年份</option>
            </select>
          </label>
          <label class="graph-select-wrap">
            <span>範圍</span>
            <select id="graphScope" class="select-custom select-sm">
              <option value="filtered" selected>目前篩選結果</option>
              <option value="all">全部收藏庫</option>
            </select>
          </label>
        </div>
      </div>

      <div class="graph-stage-grid">
        <div class="graph-canvas-panel">
          <div class="graph-canvas-toolbar">
            <span id="graphLiveSummary" class="graph-live-summary">載入星群圖中…</span>
            <div class="graph-zoom-controls">
              <button type="button" id="graphZoomInBtn" class="btn btn-compact" title="放大">＋</button>
              <button type="button" id="graphZoomOutBtn" class="btn btn-compact" title="縮小">－</button>
              <button type="button" id="graphFitBtn" class="btn btn-compact" title="置中顯示全圖">置中</button>
              <button type="button" id="graphReheatBtn" class="btn btn-compact" title="重新平衡排版">重排</button>
            </div>
          </div>
          <div class="graph-canvas-wrap" id="graphCanvasWrap">
            <canvas id="starGraphCanvas" aria-label="GitHub Star 專案星群關聯互動圖譜"></canvas>
            <div id="graphHoverTooltip" class="graph-tooltip" hidden></div>
          </div>
          <div class="graph-legend-bar" id="graphLegendBar"></div>
        </div>

        <aside class="graph-inspector" id="graphInspector" aria-label="節點關聯詳情"></aside>
      </div>`;

    this.canvas = this.containerEl.querySelector('#starGraphCanvas');
    this.ctx = this.canvas.getContext('2d');
    this.canvasWrap = this.containerEl.querySelector('#graphCanvasWrap');
    this.tooltipEl = this.containerEl.querySelector('#graphHoverTooltip');
    this.inspectorEl = this.containerEl.querySelector('#graphInspector');
    this.summaryEl = this.containerEl.querySelector('#graphLiveSummary');
    this.legendEl = this.containerEl.querySelector('#graphLegendBar');

    this.updateCanvasSize();
    if (typeof ResizeObserver !== 'undefined') {
      this.resizeObserver = new ResizeObserver(() => {
        window.requestAnimationFrame(() => {
          if (!this.isMounted) return;
          this.updateCanvasSize();
          this.requestDraw();
        });
      });
      this.resizeObserver.observe(this.canvasWrap);
    }
  }

  syncControls() {
    const setChecked = (id, val) => {
      const el = this.containerEl.querySelector(`#${id}`);
      if (el) el.checked = val;
    };
    const setVal = (id, val) => {
      const el = this.containerEl.querySelector(`#${id}`);
      if (el) el.value = String(val);
    };
    setChecked('graphOptTopics', this.options.includeSharedTopics);
    setChecked('graphOptOwner', this.options.includeSameOwner);
    setChecked('graphOptLang', this.options.includeSameLanguage);
    setChecked('graphOptIsolated', this.options.showIsolated);
    setVal('graphMinWeight', this.options.minWeight);
    setVal('graphColorBy', this.options.colorBy);
    setVal('graphScope', this.options.scope);
  }

  bindShellEvents() {
    const notifyOptions = () => {
      if (typeof this.onOptionsChange === 'function') {
        this.onOptionsChange({ ...this.options });
      }
    };

    const bindCheckbox = (id, key) => {
      const el = this.containerEl.querySelector(`#${id}`);
      if (!el) return;
      el.addEventListener('change', () => {
        this.options[key] = el.checked;
        if (key === 'showIsolated') {
          this.rebuildVisibilityAndFit();
          return;
        }
        if (key === 'includeSameLanguage') {
          if (el.checked && this.options.minWeight === 2) {
            this.options.minWeight = 1;
            this.syncControls();
          } else if (!el.checked && this.options.minWeight === 1) {
            this.options.minWeight = 2;
            this.syncControls();
          }
        }
        notifyOptions();
      });
    };

    bindCheckbox('graphOptTopics', 'includeSharedTopics');
    bindCheckbox('graphOptOwner', 'includeSameOwner');
    bindCheckbox('graphOptLang', 'includeSameLanguage');
    bindCheckbox('graphOptIsolated', 'showIsolated');

    const minWeightEl = this.containerEl.querySelector('#graphMinWeight');
    if (minWeightEl) {
      minWeightEl.addEventListener('change', () => {
        this.options.minWeight = Number(minWeightEl.value) || 2;
        notifyOptions();
      });
    }

    const colorByEl = this.containerEl.querySelector('#graphColorBy');
    if (colorByEl) {
      colorByEl.addEventListener('change', () => {
        this.options.colorBy = colorByEl.value;
        this.renderLegend();
        this.requestDraw();
      });
    }

    const scopeEl = this.containerEl.querySelector('#graphScope');
    if (scopeEl) {
      scopeEl.addEventListener('change', () => {
        this.options.scope = scopeEl.value;
        notifyOptions();
      });
    }

    this.containerEl.querySelector('#graphZoomInBtn')?.addEventListener('click', () => this.zoomBy(1.25));
    this.containerEl.querySelector('#graphZoomOutBtn')?.addEventListener('click', () => this.zoomBy(0.8));
    this.containerEl.querySelector('#graphFitBtn')?.addEventListener('click', () => this.fitToViewport());
    this.containerEl.querySelector('#graphReheatBtn')?.addEventListener('click', () => {
      this.alpha = 0.65;
      this.startLoop();
    });

    // Canvas pointer interactions (drag node, pan background, hover, click)
    this.canvas.addEventListener('pointerdown', event => this.handlePointerDown(event));
    window.addEventListener('pointermove', event => this.handlePointerMove(event), { passive: true });
    window.addEventListener('pointerup', () => this.handlePointerUp(), { passive: true });
    this.canvas.addEventListener('wheel', event => this.handleWheel(event), { passive: false });
    this.canvas.addEventListener('pointerleave', () => {
      if (!this.draggingNode) {
        this.hoveredNode = null;
        this.hideTooltip();
        this.requestDraw();
      }
    });

    // Inspector interactions (jump to hub/neighbor, filter by lang/topic, edit note, fav)
    this.inspectorEl.addEventListener('click', event => {
      const jumpBtn = event.target.closest('[data-graph-focus]');
      if (jumpBtn) {
        this.focusNodeById(jumpBtn.dataset.graphFocus);
        return;
      }
      const clearBtn = event.target.closest('#graphClearSelectionBtn');
      if (clearBtn) {
        this.selectedNode = null;
        this.renderInspector();
        this.requestDraw();
        return;
      }
      const langBtn = event.target.closest('[data-graph-filter-lang]');
      if (langBtn && this.callbacks.onFilterLanguage) {
        this.callbacks.onFilterLanguage(langBtn.dataset.graphFilterLang);
        return;
      }
      const topicBtn = event.target.closest('[data-graph-filter-topic]');
      if (topicBtn && this.callbacks.onFilterTopic) {
        this.callbacks.onFilterTopic(topicBtn.dataset.graphFilterTopic);
        return;
      }
      const favBtn = event.target.closest('[data-graph-fav]');
      if (favBtn && this.callbacks.onToggleFavorite) {
        this.callbacks.onToggleFavorite(favBtn.dataset.graphFav);
        return;
      }
      const noteBtn = event.target.closest('[data-graph-note]');
      if (noteBtn && this.callbacks.onEditNote) {
        this.callbacks.onEditNote(noteBtn.dataset.graphNote, noteBtn);
      }
    });
  }

  updateCanvasSize() {
    if (!this.canvasWrap || !this.canvas) return;
    const rect = this.canvasWrap.getBoundingClientRect();
    const width = Math.max(300, Math.floor(rect.width));
    const height = Math.max(420, Math.min(640, Math.floor(window.innerHeight * 0.62)));
    const dpr = Math.min(window.devicePixelRatio || 1, 2);

    this.viewport = { width, height, dpr };
    this.canvas.width = Math.floor(width * dpr);
    this.canvas.height = Math.floor(height * dpr);
    this.canvas.style.width = `${width}px`;
    this.canvas.style.height = `${height}px`;
  }

  loadGraphData(graphData) {
    this.graph = graphData;
    const prevSelectedId = this.selectedNode?.id || null;

    // Seed positions deterministically by cluster so layout settles rapidly without chaos
    const clusterCounts = new Map();
    const nodes = graphData.nodes.map((raw, idx) => {
      const cid = raw.clusterId;
      const localIdx = clusterCounts.get(cid) || 0;
      clusterCounts.set(cid, localIdx + 1);

      const isIsolated = raw.degree === 0;
      let x;
      let y;
      if (isIsolated) {
        const angle = idx * 2.3999632;
        const r = 270 + (idx % 12) * 14;
        x = Math.cos(angle) * r;
        y = Math.sin(angle) * r;
      } else {
        const clusterAngle = cid * 2.15;
        const clusterRadius = cid === 0 ? 0 : 190 + (cid % 4) * 55;
        const cx = Math.cos(clusterAngle) * clusterRadius;
        const cy = Math.sin(clusterAngle) * clusterRadius;
        const localAngle = localIdx * 2.3999632;
        const localR = 18 * Math.sqrt(localIdx + 1);
        x = cx + Math.cos(localAngle) * localR;
        y = cy + Math.sin(localAngle) * localR;
      }

      const radius = Math.max(5.5, Math.min(18, 4.2 + Math.log10((raw.stars || 0) + 10) * 2.5));
      return {
        ...raw,
        x,
        y,
        vx: 0,
        vy: 0,
        radius
      };
    });

    this.nodes = nodes;
    this.nodeById = new Map(nodes.map(n => [n.id, n]));
    this.neighborsById = new Map(nodes.map(n => [n.id, []]));

    this.edges = graphData.edges
      .map(edge => {
        const source = this.nodeById.get(edge.source);
        const target = this.nodeById.get(edge.target);
        if (!source || !target) return null;
        this.neighborsById.get(source.id).push({ node: target, edge });
        this.neighborsById.get(target.id).push({ node: source, edge });
        return { ...edge, sourceNode: source, targetNode: target };
      })
      .filter(Boolean);

    this.neighborsById.forEach(list => {
      list.sort((a, b) => b.edge.weight - a.edge.weight || b.node.stars - a.node.stars);
    });

    this.selectedNode = prevSelectedId ? this.nodeById.get(prevSelectedId) || null : null;
    this.hoveredNode = null;

    // Warmup physics synchronously (~4ms) so the first rendered frame is already structured
    this.alpha = 0.85;
    for (let step = 0; step < 50; step += 1) {
      this.tickPhysics();
    }

    this.rebuildVisibilityAndFit();
    this.renderLegend();
    this.renderInspector();
    this.startLoop();
  }

  updateAnnotations(favorites, notes) {
    this.favorites = favorites;
    this.notes = notes;
    if (this.isMounted) {
      this.renderInspector();
      this.requestDraw();
    }
  }

  getVisibleNodes() {
    if (this.options.showIsolated) return this.nodes;
    return this.nodes.filter(node => node.degree > 0);
  }

  rebuildVisibilityAndFit() {
    const visibleNodes = this.getVisibleNodes();
    const metrics = this.graph?.metrics || { nodeCount: 0, edgeCount: 0, clusterCount: 0, isolatedNodeCount: 0 };
    if (this.summaryEl) {
      this.summaryEl.textContent =
        `${visibleNodes.length} 節點 · ${metrics.edgeCount} 條關聯 · ${metrics.clusterCount} 個星群（孤立 ${metrics.isolatedNodeCount}）`;
    }
    this.fitToViewport();
  }

  fitToViewport() {
    const list = this.getVisibleNodes();
    if (!list.length) {
      this.camera = { x: 0, y: 0, zoom: 1 };
      this.requestDraw();
      return;
    }
    let minX = Infinity;
    let maxX = -Infinity;
    let minY = Infinity;
    let maxY = -Infinity;
    for (let i = 0; i < list.length; i += 1) {
      const n = list[i];
      if (n.x < minX) minX = n.x;
      if (n.x > maxX) maxX = n.x;
      if (n.y < minY) minY = n.y;
      if (n.y > maxY) maxY = n.y;
    }
    const spanX = Math.max(120, maxX - minX + 90);
    const spanY = Math.max(120, maxY - minY + 90);
    const zoom = Math.max(0.28, Math.min(2.2, Math.min(this.viewport.width / spanX, this.viewport.height / spanY) * 0.9));
    this.camera = {
      x: (minX + maxX) / 2,
      y: (minY + maxY) / 2,
      zoom
    };
    this.requestDraw();
  }

  zoomBy(factor, screenX = this.viewport.width / 2, screenY = this.viewport.height / 2) {
    const worldBefore = this.screenToWorld(screenX, screenY);
    const nextZoom = Math.max(0.22, Math.min(4.5, this.camera.zoom * factor));
    this.camera.zoom = nextZoom;
    const worldAfter = this.screenToWorld(screenX, screenY);
    this.camera.x += worldBefore.x - worldAfter.x;
    this.camera.y += worldBefore.y - worldAfter.y;
    this.requestDraw();
  }

  focusNodeById(nodeId) {
    const node = this.nodeById.get(nodeId);
    if (!node) return;
    if (node.degree === 0 && !this.options.showIsolated) {
      this.options.showIsolated = true;
      this.syncControls();
    }
    this.selectedNode = node;
    this.camera.x = node.x;
    this.camera.y = node.y;
    this.camera.zoom = Math.max(this.camera.zoom, 1.35);
    this.renderInspector();
    this.requestDraw();
  }

  screenToWorld(sx, sy) {
    return {
      x: (sx - this.viewport.width / 2) / this.camera.zoom + this.camera.x,
      y: (sy - this.viewport.height / 2) / this.camera.zoom + this.camera.y
    };
  }

  worldToScreen(wx, wy) {
    return {
      x: (wx - this.camera.x) * this.camera.zoom + this.viewport.width / 2,
      y: (wy - this.camera.y) * this.camera.zoom + this.viewport.height / 2
    };
  }

  pickNode(sx, sy) {
    const world = this.screenToWorld(sx, sy);
    const list = this.getVisibleNodes();
    const hitPad = 5 / this.camera.zoom;
    for (let i = list.length - 1; i >= 0; i -= 1) {
      const n = list[i];
      const dx = world.x - n.x;
      const dy = world.y - n.y;
      const r = n.radius + hitPad;
      if (dx * dx + dy * dy <= r * r) {
        return n;
      }
    }
    return null;
  }

  handlePointerDown(event) {
    const rect = this.canvas.getBoundingClientRect();
    const sx = event.clientX - rect.left;
    const sy = event.clientY - rect.top;
    this.pointerStart = { x: sx, y: sy };
    this.pointerMoved = false;

    const hit = this.pickNode(sx, sy);
    if (hit) {
      this.draggingNode = hit;
      this.canvas.style.cursor = 'grabbing';
    } else {
      this.isPanning = true;
      this.canvas.style.cursor = 'grabbing';
    }
  }

  handlePointerMove(event) {
    if (!this.isMounted || !this.canvas) return;
    const rect = this.canvas.getBoundingClientRect();
    const sx = event.clientX - rect.left;
    const sy = event.clientY - rect.top;

    if (this.draggingNode) {
      const world = this.screenToWorld(sx, sy);
      this.draggingNode.x = world.x;
      this.draggingNode.y = world.y;
      this.draggingNode.vx = 0;
      this.draggingNode.vy = 0;
      this.pointerMoved = true;
      this.alpha = Math.max(this.alpha, 0.14);
      this.startLoop();
      return;
    }

    if (this.isPanning) {
      const dx = sx - this.pointerStart.x;
      const dy = sy - this.pointerStart.y;
      if (Math.abs(dx) > 2 || Math.abs(dy) > 2) this.pointerMoved = true;
      this.camera.x -= dx / this.camera.zoom;
      this.camera.y -= dy / this.camera.zoom;
      this.pointerStart = { x: sx, y: sy };
      this.requestDraw();
      return;
    }

    if (sx < 0 || sy < 0 || sx > rect.width || sy > rect.height) return;
    const hit = this.pickNode(sx, sy);
    if (hit !== this.hoveredNode) {
      this.hoveredNode = hit;
      this.canvas.style.cursor = hit ? 'pointer' : 'grab';
      if (hit) this.showTooltip(hit, sx, sy);
      else this.hideTooltip();
      this.requestDraw();
    } else if (hit) {
      this.positionTooltip(sx, sy);
    }
  }

  handlePointerUp() {
    if (!this.isMounted || !this.canvas) return;
    if (this.draggingNode && !this.pointerMoved) {
      this.selectedNode = this.draggingNode;
      this.renderInspector();
      this.requestDraw();
    } else if (this.isPanning && !this.pointerMoved && this.selectedNode) {
      this.selectedNode = null;
      this.renderInspector();
      this.requestDraw();
    }
    this.draggingNode = null;
    this.isPanning = false;
    this.canvas.style.cursor = this.hoveredNode ? 'pointer' : 'grab';
  }

  handleWheel(event) {
    event.preventDefault();
    const rect = this.canvas.getBoundingClientRect();
    const sx = event.clientX - rect.left;
    const sy = event.clientY - rect.top;
    const factor = event.deltaY < 0 ? 1.12 : 0.89;
    this.zoomBy(factor, sx, sy);
  }

  showTooltip(node, sx, sy) {
    if (!this.tooltipEl) return;
    this.tooltipEl.innerHTML = `
      <strong>${escapeHtml(node.fullName)}</strong>
      <span>${escapeHtml(node.language)} · ★ ${node.stars.toLocaleString()} · ${node.degree} 個關聯</span>`;
    this.tooltipEl.hidden = false;
    this.positionTooltip(sx, sy);
  }

  positionTooltip(sx, sy) {
    if (!this.tooltipEl) return;
    const left = Math.min(this.viewport.width - 230, Math.max(10, sx + 14));
    const top = Math.max(10, sy - 48);
    this.tooltipEl.style.transform = `translate(${Math.round(left)}px, ${Math.round(top)}px)`;
  }

  hideTooltip() {
    if (this.tooltipEl) this.tooltipEl.hidden = true;
  }

  tickPhysics() {
    const nodes = this.nodes;
    const edges = this.edges;
    const n = nodes.length;
    if (!n) return;

    const alpha = this.alpha;
    // Repulsion with spatial grid culling for smooth O(N) performance
    const cellSize = 115;
    const grid = new Map();
    for (let i = 0; i < n; i += 1) {
      const node = nodes[i];
      const gx = Math.floor(node.x / cellSize);
      const gy = Math.floor(node.y / cellSize);
      const key = `${gx},${gy}`;
      let cell = grid.get(key);
      if (!cell) {
        cell = [];
        grid.set(key, cell);
      }
      cell.push(node);
    }

    const repulseStrength = 2900 * alpha;
    for (let i = 0; i < n; i += 1) {
      const a = nodes[i];
      const gx = Math.floor(a.x / cellSize);
      const gy = Math.floor(a.y / cellSize);
      for (let ox = -1; ox <= 1; ox += 1) {
        for (let oy = -1; oy <= 1; oy += 1) {
          const cell = grid.get(`${gx + ox},${gy + oy}`);
          if (!cell) continue;
          for (let k = 0; k < cell.length; k += 1) {
            const b = cell[k];
            if (b.index <= a.index) continue;
            let dx = b.x - a.x;
            let dy = b.y - a.y;
            let distSq = dx * dx + dy * dy;
            if (distSq < 1) {
              dx = 0.7;
              dy = 0.7;
              distSq = 1;
            }
            if (distSq > 32000) continue;
            const dist = Math.sqrt(distSq);
            const minGap = a.radius + b.radius + 22;
            const force = dist < minGap ? (repulseStrength * 2.4) / distSq : repulseStrength / distSq;
            const fx = (dx / dist) * force;
            const fy = (dy / dist) * force;
            a.vx -= fx;
            a.vy -= fy;
            b.vx += fx;
            b.vy += fy;
          }
        }
      }
    }

    // Spring attraction along edges
    for (let i = 0; i < edges.length; i += 1) {
      const e = edges[i];
      const a = e.sourceNode;
      const b = e.targetNode;
      const dx = b.x - a.x;
      const dy = b.y - a.y;
      const dist = Math.sqrt(dx * dx + dy * dy) || 1;
      const idealDist = Math.max(66, 138 - Math.min(e.weight, 12) * 5);
      const spring = ((dist - idealDist) / dist) * (0.045 + Math.min(e.weight, 10) * 0.004) * alpha;
      const fx = dx * spring;
      const fy = dy * spring;
      a.vx += fx;
      a.vy += fy;
      b.vx -= fx;
      b.vy -= fy;
    }

    // Gentle gravity + velocity damping
    const gravity = 0.018 * alpha;
    for (let i = 0; i < n; i += 1) {
      const node = nodes[i];
      if (node === this.draggingNode) continue;
      const pull = node.degree === 0 ? gravity * 0.45 : gravity;
      node.vx -= node.x * pull;
      node.vy -= node.y * pull;
      node.vx *= 0.82;
      node.vy *= 0.82;
      node.x += Math.max(-18, Math.min(18, node.vx));
      node.y += Math.max(-18, Math.min(18, node.vy));
    }

    this.alpha *= 0.945;
  }

  startLoop() {
    if (this.rafId !== null) return;
    const step = () => {
      this.rafId = null;
      if (!this.isMounted) return;
      if (this.alpha > 0.004) {
        this.tickPhysics();
        this.draw();
        this.rafId = window.requestAnimationFrame(step);
      } else {
        this.alpha = 0;
        if (this.needsRedraw) {
          this.needsRedraw = false;
          this.draw();
        }
      }
    };
    this.rafId = window.requestAnimationFrame(step);
  }

  requestDraw() {
    if (this.rafId !== null) {
      this.needsRedraw = true;
      return;
    }
    this.rafId = window.requestAnimationFrame(() => {
      this.rafId = null;
      if (this.isMounted) this.draw();
    });
  }

  nodeColor(node) {
    if (this.options.colorBy === 'cluster') {
      if (node.degree === 0) return '#8c959f';
      return CLUSTER_PALETTE[node.clusterId % CLUSTER_PALETTE.length];
    }
    if (this.options.colorBy === 'year') {
      const year = (node.starredAt || '').slice(0, 4);
      return YEAR_PALETTE[year] || '#6e7781';
    }
    return languageColor(node.language);
  }

  draw() {
    if (!this.ctx) return;
    const ctx = this.ctx;
    const { width, height, dpr } = this.viewport;
    const isDark = document.documentElement.dataset.theme === 'dark';

    ctx.save();
    ctx.scale(dpr, dpr);

    // Clean background
    ctx.fillStyle = isDark ? '#111927' : '#ffffff';
    ctx.fillRect(0, 0, width, height);

    // Subtle world-space drafting dots
    const gridStep = 40 * this.camera.zoom;
    if (gridStep >= 14) {
      ctx.fillStyle = isDark ? 'rgba(148,163,184,0.14)' : 'rgba(15,23,42,0.08)';
      const offsetX = ((-this.camera.x * this.camera.zoom + width / 2) % gridStep + gridStep) % gridStep;
      const offsetY = ((-this.camera.y * this.camera.zoom + height / 2) % gridStep + gridStep) % gridStep;
      for (let x = offsetX; x < width; x += gridStep) {
        for (let y = offsetY; y < height; y += gridStep) {
          ctx.fillRect(x, y, 1.2, 1.2);
        }
      }
    }

    const activeNode = this.hoveredNode || this.selectedNode;
    const activeNeighborIds = new Set();
    if (activeNode) {
      activeNeighborIds.add(activeNode.id);
      (this.neighborsById.get(activeNode.id) || []).forEach(({ node }) => activeNeighborIds.add(node.id));
    }

    // Transform into world coordinates
    ctx.translate(width / 2, height / 2);
    ctx.scale(this.camera.zoom, this.camera.zoom);
    ctx.translate(-this.camera.x, -this.camera.y);

    // Draw edges
    for (let i = 0; i < this.edges.length; i += 1) {
      const e = this.edges[i];
      const a = e.sourceNode;
      const b = e.targetNode;
      const isHighlighted = activeNode && (a.id === activeNode.id || b.id === activeNode.id);

      ctx.beginPath();
      if (e.sameOwner && !e.sharedTopics.length) {
        ctx.setLineDash([4 / this.camera.zoom, 3 / this.camera.zoom]);
      } else {
        ctx.setLineDash([]);
      }
      ctx.moveTo(a.x, a.y);
      ctx.lineTo(b.x, b.y);

      if (isHighlighted) {
        ctx.strokeStyle = isDark ? '#38bdf8' : '#0969da';
        ctx.lineWidth = Math.min(3.5, 1.2 + e.weight * 0.25) / this.camera.zoom;
      } else if (activeNode) {
        ctx.strokeStyle = isDark ? 'rgba(148,163,184,0.06)' : 'rgba(15,23,42,0.05)';
        ctx.lineWidth = 0.8 / this.camera.zoom;
      } else {
        ctx.strokeStyle = isDark ? 'rgba(148,163,184,0.22)' : 'rgba(87,96,106,0.22)';
        ctx.lineWidth = Math.min(2.2, 0.7 + e.weight * 0.16) / this.camera.zoom;
      }
      ctx.stroke();
    }
    ctx.setLineDash([]);

    // Draw nodes
    const visibleNodes = this.getVisibleNodes();
    for (let i = 0; i < visibleNodes.length; i += 1) {
      const node = visibleNodes[i];
      const isFocused = activeNode && node.id === activeNode.id;
      const isNeighbor = activeNode && activeNeighborIds.has(node.id);
      const dimmed = activeNode && !isNeighbor;
      const isFav = Boolean(this.favorites[node.fullName]);

      ctx.beginPath();
      ctx.arc(node.x, node.y, node.radius, 0, Math.PI * 2);
      ctx.globalAlpha = dimmed ? 0.18 : 0.94;
      ctx.fillStyle = this.nodeColor(node);
      ctx.fill();

      ctx.lineWidth = (isFocused ? 2.8 : isFav ? 2.2 : 1.4) / this.camera.zoom;
      ctx.strokeStyle = isFocused
        ? isDark
          ? '#ffffff'
          : '#0b1220'
        : isFav
          ? '#bf8700'
          : isDark
            ? '#0b111c'
            : '#ffffff';
      ctx.stroke();
    }
    ctx.globalAlpha = 1;

    // Screen-space collision-free label rendering (keeps dense hubs readable)
    ctx.restore();
    ctx.save();
    ctx.scale(dpr, dpr);

    const placedBoxes = [];
    const tryPlaceBox = (x, y, w, h) => {
      for (let i = 0; i < placedBoxes.length; i += 1) {
        const b = placedBoxes[i];
        if (x < b.x + b.w && x + w > b.x && y < b.y + b.h && y + h > b.y) {
          return false;
        }
      }
      placedBoxes.push({ x, y, w, h });
      return true;
    };

    // Prioritize focused node first, then highest-weight neighbors / top hubs
    const labelCandidates = [];
    if (activeNode) {
      labelCandidates.push(activeNode);
      const incident = this.neighborsById.get(activeNode.id) || [];
      for (let i = 0; i < incident.length; i += 1) {
        labelCandidates.push(incident[i].node);
      }
    } else {
      for (let i = 0; i < visibleNodes.length; i += 1) {
        const node = visibleNodes[i];
        if (node.degree >= 9 || node.stars >= 120000 || this.camera.zoom >= 1.45) {
          labelCandidates.push(node);
        }
      }
      labelCandidates.sort((a, b) => b.degree - a.degree || b.stars - a.stars);
    }

    ctx.font = '600 11.5px "Inter", "Segoe UI", system-ui, sans-serif';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'top';
    for (let i = 0; i < labelCandidates.length; i += 1) {
      const node = labelCandidates[i];
      const pt = this.worldToScreen(node.x, node.y);
      const sr = node.radius * this.camera.zoom;
      if (pt.x < -40 || pt.x > width + 40 || pt.y < -20 || pt.y > height + 20) continue;

      const label = node.name.length > 22 ? `${node.name.slice(0, 21)}…` : node.name;
      const textW = ctx.measureText(label).width + 8;
      const boxH = 16;
      const bx = pt.x - textW / 2;
      const by = pt.y + sr + 3;
      const isHero = activeNode && node.id === activeNode.id;
      if (!isHero && !tryPlaceBox(bx - 5, by - 3, textW + 10, boxH + 6)) continue;
      if (isHero) placedBoxes.push({ x: bx - 5, y: by - 3, w: textW + 10, h: boxH + 6 });

      ctx.fillStyle = isDark ? 'rgba(13,17,23,0.82)' : 'rgba(255,255,255,0.86)';
      ctx.fillRect(bx, by, textW, boxH);
      ctx.fillStyle = isHero
        ? isDark
          ? '#79c0ff'
          : '#0550ae'
        : isDark
          ? '#e6edf3'
          : '#1f2328';
      ctx.fillText(label, pt.x, by + 2);
    }

    // Draw non-overlapping edge reason pills only on edges with sufficient screen span
    if (activeNode) {
      ctx.font = '600 10px ui-monospace, Consolas, monospace';
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      const pA = this.worldToScreen(activeNode.x, activeNode.y);
      const incident = (this.neighborsById.get(activeNode.id) || []).slice(0, 8);
      for (let i = 0; i < incident.length; i += 1) {
        const { node: other, edge } = incident[i];
        const pB = this.worldToScreen(other.x, other.y);
        const span = Math.hypot(pB.x - pA.x, pB.y - pA.y);
        if (span < 95) continue;
        const tagText = edge.sharedTopics.length
          ? `#${edge.sharedTopics.slice(0, 2).join(' #')}`
          : edge.sameOwner
            ? '同作者'
            : edge.sameLanguage
              ? other.language
              : '';
        if (!tagText) continue;
        const mx = (pA.x + pB.x) / 2;
        const my = (pA.y + pB.y) / 2;
        const textW = ctx.measureText(tagText).width + 10;
        const boxH = 15;
        if (!tryPlaceBox(mx - textW / 2, my - boxH / 2, textW, boxH)) continue;
        ctx.fillStyle = isDark ? 'rgba(22,27,34,0.92)' : 'rgba(255,255,255,0.94)';
        ctx.fillRect(mx - textW / 2, my - boxH / 2, textW, boxH);
        ctx.fillStyle = isDark ? '#79c0ff' : '#0550ae';
        ctx.fillText(tagText, mx, my);
      }
    }

    ctx.restore();
  }

  renderLegend() {
    if (!this.legendEl || !this.nodes.length) return;
    const items = [];
    if (this.options.colorBy === 'language') {
      const counts = new Map();
      this.nodes.forEach(n => counts.set(n.language, (counts.get(n.language) || 0) + 1));
      Array.from(counts.entries())
        .sort((a, b) => b[1] - a[1])
        .slice(0, 8)
        .forEach(([lang, cnt]) => {
          items.push(`<span class="graph-legend-item"><i style="background:${languageColor(lang)}"></i>${escapeHtml(lang)} (${cnt})</span>`);
        });
    } else if (this.options.colorBy === 'cluster') {
      (this.graph?.clusters || []).slice(0, 6).forEach(c => {
        const tag = c.topTopics[0] ? `#${c.topTopics[0]}` : c.dominantLanguage;
        items.push(`<span class="graph-legend-item"><i style="background:${CLUSTER_PALETTE[c.clusterId % CLUSTER_PALETTE.length]}"></i>群集 ${c.clusterId + 1} · ${escapeHtml(tag)} (${c.size})</span>`);
      });
    } else {
      Object.entries(YEAR_PALETTE).forEach(([year, color]) => {
        items.push(`<span class="graph-legend-item"><i style="background:${color}"></i>${year}</span>`);
      });
    }
    items.push('<span class="graph-legend-hint">拖曳節點可重排 · 滾輪縮放 · 點擊檢視關聯</span>');
    this.legendEl.innerHTML = items.join('');
  }

  renderInspector() {
    if (!this.inspectorEl || !this.graph) return;
    const node = this.selectedNode;

    if (!node) {
      const m = this.graph.metrics;
      const hubsHtml = (m.topHubs || [])
        .slice(0, 8)
        .map(
          hub => `
          <button type="button" class="inspector-list-item" data-graph-focus="${escapeHtml(hub.id)}">
            <span class="inspector-item-title">${escapeHtml(hub.fullName)}</span>
            <span class="inspector-item-meta">${hub.degree} 關聯 · ★ ${hub.stars.toLocaleString()}</span>
          </button>`
        )
        .join('');

      const clustersHtml = (this.graph.clusters || [])
        .slice(0, 6)
        .map(c => {
          const lead = c.sampleRepos[0] || '';
          const topics = c.topTopics.length ? c.topTopics.map(t => `#${t}`).join(' ') : c.dominantLanguage;
          return `
            <button type="button" class="inspector-list-item" data-graph-focus="${escapeHtml(lead)}">
              <span class="inspector-item-title">群集 #${c.clusterId + 1}（${c.size} 個專案）</span>
              <span class="inspector-item-meta">${escapeHtml(topics)}</span>
            </button>`;
        })
        .join('');

      this.inspectorEl.innerHTML = `
        <div class="inspector-section">
          <h3>星群拓撲概況</h3>
          <div class="inspector-kpi-grid">
            <div class="inspector-kpi"><strong>${m.nodeCount}</strong><span>節點數</span></div>
            <div class="inspector-kpi"><strong>${m.edgeCount}</strong><span>關聯邊數</span></div>
            <div class="inspector-kpi"><strong>${m.clusterCount}</strong><span>多節點群集</span></div>
            <div class="inspector-kpi"><strong>${m.averageDegree}</strong><span>平均連接度</span></div>
          </div>
        </div>
        <div class="inspector-section">
          <h3>核心樞紐節點 (Top Hubs)</h3>
          <div class="inspector-list">${hubsHtml || '<p class="inspector-empty">目前條件下無相連節點，可開啟「同程式語言」或調降門檻。</p>'}</div>
        </div>
        <div class="inspector-section">
          <h3>主要星群聚落</h3>
          <div class="inspector-list">${clustersHtml || '<p class="inspector-empty">尚無多節點聚落。</p>'}</div>
        </div>`;
      return;
    }

    const neighbors = this.neighborsById.get(node.id) || [];
    const isFav = Boolean(this.favorites[node.fullName]);
    const note = this.notes[node.fullName] || '';

    const neighborsHtml = neighbors
      .map(({ node: other, edge }) => {
        const reasonParts = [];
        if (edge.sharedTopics.length) {
          reasonParts.push(edge.sharedTopics.map(t => `#${t}`).join(' '));
        }
        if (edge.sameOwner) reasonParts.push('同作者');
        if (edge.sameLanguage && !edge.sharedTopics.length && !edge.sameOwner) {
          reasonParts.push(`同語言 ${other.language}`);
        }
        return `
          <button type="button" class="inspector-list-item" data-graph-focus="${escapeHtml(other.id)}">
            <span class="inspector-item-title">${escapeHtml(other.fullName)}</span>
            <span class="inspector-item-meta">權重 ${edge.weight} · ${escapeHtml(reasonParts.join(' · '))}</span>
          </button>`;
      })
      .join('');

    const topicsHtml = node.topics
      .slice(0, 8)
      .map(
        t =>
          `<button type="button" class="topic-tag" data-graph-filter-topic="${escapeHtml(t)}">#${escapeHtml(t)}</button>`
      )
      .join('');

    this.inspectorEl.innerHTML = `
      <div class="inspector-head-row">
        <h3>節點關聯檢視</h3>
        <button type="button" id="graphClearSelectionBtn" class="btn btn-compact">返回總覽</button>
      </div>
      <div class="inspector-node-card">
        <a class="inspector-repo-link" href="${safeUrl(node.url)}" target="_blank" rel="noopener noreferrer">${escapeHtml(node.fullName)} ↗</a>
        <p class="inspector-repo-desc">${escapeHtml(node.description || '未提供專案描述。')}</p>
        <div class="inspector-meta-row">
          <button type="button" class="chip" data-graph-filter-lang="${escapeHtml(node.language)}">
            <span class="lang-indicator" style="--language-color:${languageColor(node.language)}"></span>
            ${escapeHtml(node.language)}
          </button>
          <span class="mono-num">★ ${node.stars.toLocaleString()}</span>
          <span class="mono-num">⑂ ${node.forks.toLocaleString()}</span>
        </div>
        <div class="inspector-dates">
          <span>創建：${formatShortDate(node.createdAt)}</span>
          <span>收藏：${formatShortDate(node.starredAt)}</span>
        </div>
        ${note ? `<div class="repo-note-box"><span>${escapeHtml(note)}</span></div>` : ''}
        ${topicsHtml ? `<div class="repo-tags">${topicsHtml}</div>` : ''}
        <div class="inspector-actions">
          <button type="button" class="btn btn-compact" data-graph-fav="${escapeHtml(node.fullName)}">${isFav ? '★ 取消最愛' : '☆ 標註最愛'}</button>
          <button type="button" class="btn btn-compact" data-graph-note="${escapeHtml(node.fullName)}">編輯筆記</button>
        </div>
      </div>

      <div class="inspector-section">
        <h3>直接關聯專案（${neighbors.length}）</h3>
        <div class="inspector-list">${neighborsHtml || '<p class="inspector-empty">此節點目前為孤立專案；可勾選「同程式語言」探索同語言關聯。</p>'}</div>
      </div>`;
  }
}
