/**
 * ExplorePlaygroundView (SRP)
 * Interactive, zero-lag Discovery Playground backed 100% by real repository data:
 * 1. Star Higher-or-Lower Duel (streak & best score)
 * 2. Pure lightweight 6-Axis SVG Tech Radar + Daily Featured Blind-Box Pick
 * 3. 6 Curated Real-Data Discovery Trails (one-click apply to list or jump to graph)
 */

import { escapeHtml, formatShortDate, languageColor, safeUrl } from './ViewHelpers.js';

export class ExplorePlaygroundView {
  constructor(containerEl) {
    this.containerEl = containerEl;
    this.callbacks = {};
    this.discovery = null;
    this.duel = null;
    this.duelRevealed = false;
    this.duelPickedSide = null;
    this.streak = 0;
    this.bestStreak = 0;
    this.featuredRepo = null;
    this.bound = false;
  }

  render(discoveryData, { duelPair, bestStreak = 0, featuredRepo = null } = {}) {
    this.discovery = discoveryData;
    this.bestStreak = bestStreak;
    if (!this.duel || duelPair) {
      this.duel = duelPair || this.duel;
      this.duelRevealed = false;
      this.duelPickedSide = null;
    }
    this.featuredRepo = featuredRepo || this.featuredRepo || discoveryData?.dailyPick || null;

    this.containerEl.className = 'explore-workspace';
    this.containerEl.innerHTML = this.buildMarkup();

    if (!this.bound) {
      this.bindEvents();
      this.bound = true;
    }
  }

  bindEvents() {
    this.containerEl.addEventListener('click', event => {
      if (!this.containerEl.classList.contains('explore-workspace')) return;

      const duelBtn = event.target.closest('[data-duel-choice]');
      if (duelBtn && this.duel && !this.duelRevealed) {
        this.handleDuelChoice(duelBtn.dataset.duelChoice);
        return;
      }

      if (event.target.closest('#duelNextBtn')) {
        this.duelRevealed = false;
        this.duelPickedSide = null;
        if (this.callbacks.onRequestNextDuel) {
          this.duel = this.callbacks.onRequestNextDuel();
        }
        this.refreshDuelSection();
        return;
      }

      if (event.target.closest('#shuffleDailyPickBtn')) {
        if (this.callbacks.onShuffleDailyPick) {
          this.featuredRepo = this.callbacks.onShuffleDailyPick();
          this.refreshFeaturedSection();
        }
        return;
      }

      const graphFocusBtn = event.target.closest('[data-explore-graph-focus]');
      if (graphFocusBtn && this.callbacks.onFocusInGraph) {
        this.callbacks.onFocusInGraph(graphFocusBtn.dataset.exploreGraphFocus);
        return;
      }

      const trailBtn = event.target.closest('[data-apply-trail]');
      if (trailBtn && this.callbacks.onApplyTrail) {
        const trail = (this.discovery?.trails || []).find(t => t.id === trailBtn.dataset.applyTrail);
        if (trail) this.callbacks.onApplyTrail(trail);
        return;
      }

      const axisBtn = event.target.closest('[data-apply-radar-axis]');
      if (axisBtn && this.callbacks.onApplyTrail) {
        const axis = (this.discovery?.radar || []).find(a => a.key === axisBtn.dataset.applyRadarAxis);
        if (axis) {
          this.callbacks.onApplyTrail({
            id: `radar_${axis.key}`,
            title: `雷達分類：${axis.label}`,
            fullNames: axis.fullNames
          });
        }
      }
    });
  }

  handleDuelChoice(side) {
    this.duelRevealed = true;
    this.duelPickedSide = side;
    const chosen = side === 'left' ? this.duel.left : this.duel.right;
    const isCorrect = chosen.fullName === this.duel.winnerFullName;

    if (isCorrect) {
      this.streak += 1;
      if (this.streak > this.bestStreak) {
        this.bestStreak = this.streak;
        if (this.callbacks.onUpdateBestStreak) {
          this.callbacks.onUpdateBestStreak(this.bestStreak);
        }
      }
    } else {
      this.streak = 0;
    }
    this.refreshDuelSection();
  }

  refreshDuelSection() {
    const slot = this.containerEl.querySelector('#duelPanelSlot');
    if (slot) slot.innerHTML = this.buildDuelHtml();
  }

  refreshFeaturedSection() {
    const slot = this.containerEl.querySelector('#featuredPickSlot');
    if (slot) slot.innerHTML = this.buildFeaturedHtml();
  }

  buildMarkup() {
    if (!this.discovery || !this.discovery.totalCount) {
      return '<div class="empty-state"><h2>尚無可探索的專案資料</h2></div>';
    }
    return `
      <section class="explore-card explore-duel-section" aria-labelledby="duelHeading">
        <div id="duelPanelSlot">${this.buildDuelHtml()}</div>
      </section>

      <div class="explore-two-col">
        <section class="explore-card" aria-labelledby="radarHeading">
          <div class="explore-section-head">
            <div>
              <h2 id="radarHeading">技術領域雷達圖</h2>
              <p>依真實語言與標籤計算 6 大技術維度，點擊右側項目可直接篩選</p>
            </div>
          </div>
          ${this.buildRadarHtml()}
        </section>

        <section class="explore-card" aria-labelledby="featuredHeading">
          <div id="featuredPickSlot">${this.buildFeaturedHtml()}</div>
        </section>
      </div>

      <section class="explore-card" aria-labelledby="trailsHeading">
        <div class="explore-section-head">
          <div>
            <h2 id="trailsHeading">主題尋寶路線</h2>
            <p>不知道從哪個專案逛起？選一條主題路線，一鍵篩選出對應收藏</p>
          </div>
        </div>
        <div class="trails-grid">
          ${this.discovery.trails.map(trail => this.buildTrailCardHtml(trail)).join('')}
        </div>
      </section>`;
  }

  buildDuelHtml() {
    if (!this.duel) {
      return '<p class="inspector-empty">專案數量不足，無法進行星數對決。</p>';
    }
    const { left, right, winnerFullName, starDiff } = this.duel;
    const isCorrect =
      this.duelRevealed &&
      ((this.duelPickedSide === 'left' && left.fullName === winnerFullName) ||
        (this.duelPickedSide === 'right' && right.fullName === winnerFullName));

    const renderContender = (repo, side) => {
      const isWinner = repo.fullName === winnerFullName;
      const picked = this.duelPickedSide === side;
      let stateClass = '';
      if (this.duelRevealed) {
        if (isWinner) stateClass = ' is-winner';
        else if (picked) stateClass = ' is-wrong';
      }
      const topics = repo.topics
        .slice(0, 4)
        .map(t => `<span class="duel-topic">#${escapeHtml(t)}</span>`)
        .join('');
      const createdYear = repo.createdAt ? repo.createdAt.slice(0, 4) : '—';

      return `
        <div class="duel-contender${stateClass}">
          <div class="duel-contender-head">
            <span class="language-cell">
              <span class="lang-indicator" style="--language-color:${languageColor(repo.language)}"></span>
              <span class="mono-label">${escapeHtml(repo.language || 'Others')}</span>
            </span>
            <span class="duel-year mono-num">建於 ${escapeHtml(createdYear)}</span>
          </div>
          <h3 class="duel-repo-name">
            ${
              this.duelRevealed
                ? `<a href="${safeUrl(repo.url)}" target="_blank" rel="noopener noreferrer">${escapeHtml(repo.fullName)} ↗</a>`
                : escapeHtml(repo.fullName)
            }
          </h3>
          <p class="duel-repo-desc">${escapeHtml(repo.description || '未提供專案描述。')}</p>
          ${topics ? `<div class="duel-topics">${topics}</div>` : ''}
          <div class="duel-footer">
            ${
              this.duelRevealed
                ? `<div class="duel-reveal-row">
                    <strong class="duel-star-count mono-num">★ ${repo.stars.toLocaleString()}</strong>
                    <button type="button" class="btn btn-compact" data-explore-graph-focus="${escapeHtml(repo.fullName)}">在星圖看關聯</button>
                  </div>`
                : `<button type="button" class="btn btn-primary duel-pick-btn" data-duel-choice="${side}">我猜這個 Stars 較多</button>`
            }
          </div>
        </div>`;
    };

    const resultBanner = this.duelRevealed
      ? `<div class="duel-result-bar ${isCorrect ? 'is-pass' : 'is-miss'}">
          <span>${isCorrect ? '猜對了！' : '差一點！'} <strong>${escapeHtml(winnerFullName)}</strong> 領先 <span class="mono-num">${starDiff.toLocaleString()}</span> 顆星。</span>
          <button type="button" id="duelNextBtn" class="btn btn-primary btn-compact">下一組對決 →</button>
        </div>`
      : '';

    return `
      <div class="explore-section-head">
        <div>
          <h2 id="duelHeading">誰的星星比較多？</h2>
          <p>從 Andy87877 的真實收藏隨機抽出兩個專案，猜猜看哪一個 GitHub Stars 較高</p>
        </div>
        <div class="duel-scoreboard">
          <span class="duel-score-pill">連勝 <strong id="duelStreakVal" class="mono-num">${this.streak}</strong></span>
          <span class="duel-score-pill">最佳 <strong id="duelBestVal" class="mono-num">${this.bestStreak}</strong></span>
          ${!this.duelRevealed ? '<button type="button" id="duelNextBtn" class="btn btn-compact">換一組</button>' : ''}
        </div>
      </div>
      <div class="duel-arena">
        ${renderContender(left, 'left')}
        <div class="duel-vs-badge" aria-hidden="true">VS</div>
        ${renderContender(right, 'right')}
      </div>
      ${resultBanner}`;
  }

  buildRadarHtml() {
    const axes = this.discovery.radar || [];
    if (!axes.length) return '';

    const cx = 135;
    const cy = 125;
    const maxR = 88;
    const n = axes.length;

    const pointFor = (idx, ratio) => {
      const angle = (Math.PI * 2 * idx) / n - Math.PI / 2;
      return {
        x: cx + Math.cos(angle) * maxR * ratio,
        y: cy + Math.sin(angle) * maxR * ratio
      };
    };

    const gridPolygons = [0.25, 0.5, 0.75, 1.0]
      .map(ratio => {
        const pts = axes.map((_, i) => {
          const p = pointFor(i, ratio);
          return `${p.x.toFixed(1)},${p.y.toFixed(1)}`;
        });
        return `<polygon points="${pts.join(' ')}" class="radar-ring"/>`;
      })
      .join('');

    const spokes = axes
      .map((_, i) => {
        const p = pointFor(i, 1);
        return `<line x1="${cx}" y1="${cy}" x2="${p.x.toFixed(1)}" y2="${p.y.toFixed(1)}" class="radar-spoke"/>`;
      })
      .join('');

    const dataPts = axes.map((axis, i) => {
      const p = pointFor(i, Math.max(0.1, axis.score / 100));
      return `${p.x.toFixed(1)},${p.y.toFixed(1)}`;
    });

    const dots = axes
      .map((axis, i) => {
        const p = pointFor(i, Math.max(0.1, axis.score / 100));
        return `<circle cx="${p.x.toFixed(1)}" cy="${p.y.toFixed(1)}" r="3.8" class="radar-dot"><title>${escapeHtml(axis.label)}: ${axis.count} 筆 (${axis.percentage}%)</title></circle>`;
      })
      .join('');

    const labels = axes
      .map((axis, i) => {
        const p = pointFor(i, 1.2);
        const anchor = p.x < cx - 10 ? 'end' : p.x > cx + 10 ? 'start' : 'middle';
        return `<text x="${p.x.toFixed(1)}" y="${p.y.toFixed(1)}" text-anchor="${anchor}" dominant-baseline="middle" class="radar-axis-text">${escapeHtml(axis.label.split(' ')[0])}</text>`;
      })
      .join('');

    const legendRows = axes
      .map(
        axis => `
        <button type="button" class="radar-legend-btn" data-apply-radar-axis="${escapeHtml(axis.key)}" title="套用「${escapeHtml(axis.label)}」專案清單">
          <span>${escapeHtml(axis.label)}</span>
          <strong class="mono-num">${axis.count} 筆 (${axis.percentage}%)</strong>
        </button>`
      )
      .join('');

    return `
      <div class="radar-layout">
        <svg class="radar-svg" viewBox="0 0 270 250" role="img" aria-label="6 軸技術領域雷達圖">
          ${gridPolygons}
          ${spokes}
          <polygon points="${dataPts.join(' ')}" class="radar-shape"/>
          ${dots}
          ${labels}
        </svg>
        <div class="radar-legend">${legendRows}</div>
      </div>`;
  }

  buildFeaturedHtml() {
    const repo = this.featuredRepo;
    if (!repo) return '';
    const topics = (repo.topics || [])
      .slice(0, 5)
      .map(t => `<span class="duel-topic">#${escapeHtml(t)}</span>`)
      .join('');

    return `
      <div class="explore-section-head">
        <div>
          <h2 id="featuredHeading">今日精選盲盒</h2>
          <p>${escapeHtml(this.discovery.date)} 每日推薦一個真實收藏專案</p>
        </div>
        <button type="button" id="shuffleDailyPickBtn" class="btn btn-compact">再抽一個</button>
      </div>
      <div class="featured-pick-box">
        <div class="featured-pick-meta">
          <span class="language-cell">
            <span class="lang-indicator" style="--language-color:${languageColor(repo.language)}"></span>
            <span class="mono-label">${escapeHtml(repo.language || 'Others')}</span>
          </span>
          <span class="mono-num">★ ${repo.stars.toLocaleString()}</span>
          <span class="mono-num">⑂ ${repo.forks.toLocaleString()}</span>
          <span>建於 ${formatShortDate(repo.createdAt)}</span>
        </div>
        <h3 class="featured-pick-title">
          <a href="${safeUrl(repo.url)}" target="_blank" rel="noopener noreferrer">${escapeHtml(repo.fullName)} ↗</a>
        </h3>
        <p class="featured-pick-desc">${escapeHtml(repo.description || '未提供專案描述。')}</p>
        ${topics ? `<div class="duel-topics">${topics}</div>` : ''}
        <div class="featured-pick-actions">
          <a class="btn btn-primary btn-compact" href="${safeUrl(repo.url)}" target="_blank" rel="noopener noreferrer">前往 GitHub</a>
          <button type="button" class="btn btn-compact" data-explore-graph-focus="${escapeHtml(repo.fullName)}">在關聯圖譜檢視鄰居</button>
        </div>
      </div>`;
  }

  buildTrailCardHtml(trail) {
    const previewItems = (trail.preview || [])
      .map(
        repo => `
        <li>
          <a href="${safeUrl(repo.url)}" target="_blank" rel="noopener noreferrer">${escapeHtml(repo.fullName)}</a>
          <span class="mono-num">★ ${repo.stars.toLocaleString()}</span>
        </li>`
      )
      .join('');

    return `
      <article class="trail-card">
        <div class="trail-card-head">
          <h3>${escapeHtml(trail.title)}</h3>
          <span class="trail-count mono-num">${trail.count} 筆</span>
        </div>
        <p class="trail-desc">${escapeHtml(trail.description)}</p>
        <ul class="trail-preview-list">${previewItems || '<li>目前無符合專案</li>'}</ul>
        <div class="trail-card-footer">
          <button type="button" class="btn btn-compact" data-apply-trail="${escapeHtml(trail.id)}"${trail.count === 0 ? ' disabled' : ''}>在清單瀏覽全部 ${trail.count} 筆</button>
        </div>
      </article>`;
  }
}
