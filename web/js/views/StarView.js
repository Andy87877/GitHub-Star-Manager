/**
 * StarView (MVC View Coordinator)
 * Uses section-level dirty checking, horizontal scroll preservation,
 * and injected strategy renderers (Table, Cards, Canvas Graph, Analytics).
 */

import { AnalyticsRenderer } from './AnalyticsRenderer.js';
import { ExplorePlaygroundView } from './ExplorePlaygroundView.js';
import { GraphCanvasView } from './GraphCanvasView.js';
import { CardViewRenderer, TableViewRenderer } from './RepositoryRenderer.js';
import { escapeHtml, formatCompactNumber, formatDate } from './ViewHelpers.js';

export class StarView {
  constructor({
    tableRenderer = null,
    cardRenderer = null,
    analyticsRenderer = null,
    graphView = null,
    exploreView = null,
    performanceMonitor = null
  } = {}) {
    this.tableRenderer = tableRenderer || new TableViewRenderer();
    this.cardRenderer = cardRenderer || new CardViewRenderer();
    this.analyticsRenderer = analyticsRenderer || new AnalyticsRenderer();
    this.performanceMonitor = performanceMonitor || null;

    this.repoGrid = document.getElementById('repoGrid');
    this.graphView = graphView || new GraphCanvasView(this.repoGrid);
    this.exploreView = exploreView || new ExplorePlaygroundView(this.repoGrid);
    this.onboardingBanner = document.getElementById('onboardingBanner');
    this.dismissOnboardingBtn = document.getElementById('dismissOnboardingBtn');
    this.showOnboardingBtn = document.getElementById('showOnboardingBtn');
    this.emptyState = document.getElementById('emptyState');
    this.totalReposEl = document.getElementById('totalReposCount');
    this.totalStarsEl = document.getElementById('totalStarsCount');
    this.totalLanguagesEl = document.getElementById('totalLanguagesCount');
    this.totalNotesEl = document.getElementById('totalNotesCount');
    this.resultsSummary = document.getElementById('resultsSummary');
    this.renderLatencyBadge = document.getElementById('renderLatencyBadge');
    this.dataStatus = document.getElementById('dataStatus');
    this.dataStatusTitle = document.getElementById('dataStatusTitle');
    this.dataStatusDetail = document.getElementById('dataStatusDetail');
    this.refreshDataBtn = document.getElementById('refreshDataBtn');
    this.searchInput = document.getElementById('searchInput');
    this.clearSearchBtn = document.getElementById('clearSearchBtn');
    this.languageChips = document.getElementById('languageChips');
    this.topicChips = document.getElementById('topicChips');
    this.languageSelect = document.getElementById('languageSelect');
    this.topicSelect = document.getElementById('topicSelect');
    this.toastContainer = document.getElementById('toastContainer');
    this.noteModal = document.getElementById('noteModal');
    this.noteRepoName = document.getElementById('noteRepoName');
    this.noteTextarea = document.getElementById('noteTextarea');
    this.saveNoteBtn = document.getElementById('saveNoteBtn');
    this.closeNoteModalBtn = document.getElementById('closeNoteModalBtn');
    this.themeToggleBtn = document.getElementById('themeToggleBtn');
    this.cardsViewBtn = document.getElementById('cardsViewBtn');
    this.tableViewBtn = document.getElementById('tableViewBtn');
    this.graphViewBtn = document.getElementById('graphViewBtn');
    this.exploreViewBtn = document.getElementById('exploreViewBtn');
    this.analyticsBtn = document.getElementById('analyticsBtn');
    this.analyticsModal = document.getElementById('analyticsModal');
    this.closeAnalyticsModalBtn = document.getElementById('closeAnalyticsModalBtn');
    this.analyticsModalBody = document.getElementById('analyticsModalBody');
    this.paginationBar = document.getElementById('paginationBar');
    this.pageSizeSelect = document.getElementById('pageSizeSelect');
    this.firstPageBtn = document.getElementById('firstPageBtn');
    this.prevPageBtn = document.getElementById('prevPageBtn');
    this.pageIndicator = document.getElementById('pageIndicator');
    this.nextPageBtn = document.getElementById('nextPageBtn');
    this.lastPageBtn = document.getElementById('lastPageBtn');
    this.shortcutsBtn = document.getElementById('shortcutsBtn');
    this.shortcutsModal = document.getElementById('shortcutsModal');
    this.closeShortcutsModalBtn = document.getElementById('closeShortcutsModalBtn');
    this.activeFiltersBar = document.getElementById('activeFiltersBar');
    this.activeFiltersContainer = document.getElementById('activeFiltersContainer');
    this.backToTopBtn = document.getElementById('backToTopBtn');
    this.previousFocus = null;

    this._signatures = {
      status: '',
      filters: '',
      activeFilters: '',
      repositories: '',
      pagination: '',
      viewToggle: ''
    };
  }

  renderStats(stats) {
    this.totalReposEl.textContent = stats.filteredCount.toLocaleString();
    this.totalStarsEl.textContent = formatCompactNumber(stats.totalStars);
    this.totalStarsEl.title = stats.totalStars.toLocaleString();
    if (this.totalLanguagesEl) {
      this.totalLanguagesEl.textContent = String(stats.uniqueLanguages || 0);
    }
    this.totalNotesEl.textContent = `${stats.totalNotes} / ${stats.totalFavorites}`;
    this.resultsSummary.textContent =
      stats.filteredCount === stats.totalRepos
        ? `共 ${stats.totalRepos} 個專案`
        : `顯示 ${stats.filteredCount} / ${stats.totalRepos} 個專案`;
  }

  renderTelemetry(metrics) {
    if (!this.renderLatencyBadge || !metrics) return;
    const totalMs = (metrics.lastQueryMs + metrics.lastRenderMs).toFixed(1);
    this.renderLatencyBadge.textContent = `${totalMs} ms`;
    this.renderLatencyBadge.title = `查詢 ${metrics.lastQueryMs.toFixed(1)} ms · 渲染 ${metrics.lastRenderMs.toFixed(1)} ms（略過 ${metrics.skippedSections} 次無變更重繪）`;
  }

  renderSearchClear(keyword) {
    if (!this.clearSearchBtn) return;
    this.clearSearchBtn.hidden = !keyword;
  }

  renderStatus(status) {
    const signature = `${status.state}|${status.source}|${status.message}|${status.formattedUpdatedAt || status.generatedAt}`;
    if (this._signatures.status === signature) {
      this.performanceMonitor?.recordSkip();
      return;
    }
    this._signatures.status = signature;

    this.dataStatus.dataset.state = status.state;
    this.dataStatusTitle.textContent = status.source;
    const time = status.formattedUpdatedAt || formatDate(status.generatedAt);
    this.dataStatusDetail.textContent =
      `${status.message}${time ? ` · 更新於 ${time}` : ''}`;
  }

  renderFilters(languages, topics, filters, languageCounts = {}) {
    const selectedLanguages = filters.languages || [];
    const selectedTopics = filters.topics || [];
    const signature = [
      languages.length,
      topics.length,
      selectedLanguages.join(','),
      selectedTopics.join(','),
      filters.language,
      filters.topic
    ].join('|');

    if (this._signatures.filters === signature) {
      this.performanceMonitor?.recordSkip();
      return;
    }
    this._signatures.filters = signature;

    const focusedTopics = topics.filter(({ isOther }) => !isOther);
    const otherTopic = topics.find(({ isOther }) => isOther);
    const quickTopics = [
      ...focusedTopics.slice(0, 20),
      ...(otherTopic ? [otherTopic] : [])
    ];

    const isAllLanguages =
      selectedLanguages.length === 0 && (filters.language === 'all' || !filters.language);
    const langScrollLeft = this.languageChips.scrollLeft;

    this.languageChips.innerHTML = [
      this.chip('lang', 'all', '全部', isAllLanguages),
      ...languages.map(language => {
        const isSelected =
          selectedLanguages.includes(language) ||
          (selectedLanguages.length === 0 && filters.language === language);
        const count = languageCounts[language];
        const label = count ? `${language} (${count})` : language;
        return this.chip('lang', language, label, isSelected);
      })
    ].join('');
    this.languageChips.scrollLeft = langScrollLeft;

    const isAllTopics =
      selectedTopics.length === 0 && (filters.topic === 'all' || !filters.topic);
    const topicScrollLeft = this.topicChips.scrollLeft;

    this.topicChips.innerHTML = [
      this.chip('topic', 'all', '全部', isAllTopics),
      ...quickTopics.map(({ topic, count, isOther }) => {
        const isSelected =
          selectedTopics.includes(topic) ||
          (selectedTopics.length === 0 && filters.topic === topic);
        const label = isOther ? `其他 / other (${count})` : `#${topic} (${count})`;
        return this.chip('topic', topic, label, isSelected);
      })
    ].join('');
    this.topicChips.scrollLeft = topicScrollLeft;
  }

  renderOnboarding(dismissed) {
    if (this.onboardingBanner) this.onboardingBanner.hidden = Boolean(dismissed);
    if (this.showOnboardingBtn) this.showOnboardingBtn.hidden = !dismissed;
  }

  renderViewToggle(viewMode) {
    if (this._signatures.viewToggle === viewMode) {
      this.performanceMonitor?.recordSkip();
      return;
    }
    this._signatures.viewToggle = viewMode;

    const tableActive = viewMode === 'table';
    const graphActive = viewMode === 'graph';
    const exploreActive = viewMode === 'explore';
    const cardsActive = viewMode === 'cards';
    this.tableViewBtn?.classList.toggle('active', tableActive);
    this.tableViewBtn?.setAttribute('aria-pressed', String(tableActive));
    this.graphViewBtn?.classList.toggle('active', graphActive);
    this.graphViewBtn?.setAttribute('aria-pressed', String(graphActive));
    this.exploreViewBtn?.classList.toggle('active', exploreActive);
    this.exploreViewBtn?.setAttribute('aria-pressed', String(exploreActive));
    this.cardsViewBtn?.classList.toggle('active', cardsActive);
    this.cardsViewBtn?.setAttribute('aria-pressed', String(cardsActive));
  }

  chip(type, value, label, active) {
    const attribute = type === 'lang' ? 'data-lang' : 'data-topic';
    const checkmark =
      active && value !== 'all' ? '<span class="chip-check" aria-hidden="true">✓ </span>' : '';
    return (
      `<button type="button" class="chip${active ? ' active' : ''}" ` +
      `${attribute}="${escapeHtml(value)}" aria-pressed="${active}">` +
      `${checkmark}${escapeHtml(label)}</button>`
    );
  }

  renderRepositories(
    repositories,
    notes,
    favorites,
    viewMode,
    paginationInfo,
    sortBy = 'starred-desc',
    renderSignature = '',
    graphData = null,
    explorePayload = null
  ) {
    if (viewMode === 'explore') {
      if (this.graphView.isMounted) {
        this.graphView.unmount();
      }
      if (renderSignature && this._signatures.repositories === renderSignature) {
        this.performanceMonitor?.recordSkip();
        return;
      }
      this._signatures.repositories = renderSignature;
      this.paginationBar.hidden = true;
      this._signatures.pagination = 'hidden';
      this.emptyState.hidden = true;
      this.exploreView.render(explorePayload?.discovery, {
        duelPair: explorePayload?.duelPair,
        bestStreak: explorePayload?.bestStreak || 0
      });
      return;
    }

    if (viewMode === 'graph') {
      if (renderSignature && this._signatures.repositories === renderSignature) {
        this.graphView.updateAnnotations(favorites, notes);
        this.performanceMonitor?.recordSkip();
        return;
      }
      this._signatures.repositories = renderSignature;
      this.paginationBar.hidden = true;
      this._signatures.pagination = 'hidden';

      if (!graphData || !graphData.nodes.length) {
        this.graphView.unmount();
        this.repoGrid.replaceChildren();
        this.emptyState.hidden = false;
        return;
      }
      this.emptyState.hidden = true;
      this.graphView.mount(graphData, { favorites, notes });
      return;
    }

    // Leaving graph mode: stop physics loop cleanly (0% idle CPU)
    if (this.graphView.isMounted) {
      this.graphView.unmount();
    }

    if (renderSignature && this._signatures.repositories === renderSignature) {
      this.performanceMonitor?.recordSkip();
      this.renderPagination(paginationInfo);
      return;
    }
    this._signatures.repositories = renderSignature;

    if (!repositories.length) {
      this.repoGrid.replaceChildren();
      this.emptyState.hidden = false;
      this.paginationBar.hidden = true;
      this._signatures.pagination = 'hidden';
      return;
    }
    this.emptyState.hidden = true;

    if (viewMode === 'table') {
      this.renderRepoTable(repositories, notes, favorites, sortBy);
    } else {
      this.renderRepoCards(repositories, notes, favorites);
    }
    this.renderPagination(paginationInfo);
  }

  renderPagination(info) {
    if (!info || info.totalCount <= 0 || info.pageSize === 'all') {
      if (this.paginationBar) this.paginationBar.hidden = true;
      this._signatures.pagination = 'hidden';
      return;
    }
    const signature = `${info.currentPage}|${info.totalPages}|${info.pageSize}|${info.totalCount}`;
    if (this._signatures.pagination === signature) {
      this.performanceMonitor?.recordSkip();
      return;
    }
    this._signatures.pagination = signature;

    if (this.paginationBar) this.paginationBar.hidden = false;
    if (this.pageSizeSelect) this.pageSizeSelect.value = String(info.pageSize);
    if (this.pageIndicator) {
      this.pageIndicator.textContent = `第 ${info.currentPage} / ${info.totalPages} 頁（共 ${info.totalCount} 筆）`;
    }
    const isFirstPage = info.currentPage <= 1;
    const isLastPage = info.currentPage >= info.totalPages;

    if (this.firstPageBtn) this.firstPageBtn.disabled = isFirstPage;
    if (this.prevPageBtn) this.prevPageBtn.disabled = isFirstPage;
    if (this.nextPageBtn) this.nextPageBtn.disabled = isLastPage;
    if (this.lastPageBtn) this.lastPageBtn.disabled = isLastPage;
  }

  renderRepoCards(repositories, notes, favorites = {}) {
    this.repoGrid.className = this.cardRenderer.getContainerClassName();
    this.repoGrid.innerHTML = this.cardRenderer.render(repositories, {
      notes,
      favorites
    });
  }

  renderRepoTable(repositories, notes, favorites = {}, sortBy = 'starred-desc') {
    this.repoGrid.className = this.tableRenderer.getContainerClassName();
    this.repoGrid.innerHTML = this.tableRenderer.render(repositories, {
      notes,
      favorites,
      sortBy
    });
  }

  renderActiveFilters(filters) {
    if (!this.activeFiltersBar || !this.activeFiltersContainer) return;
    const signature = [
      filters.keyword,
      (filters.languages || []).join(','),
      (filters.topics || []).join(','),
      filters.topicMatchMode,
      filters.archive,
      filters.trail?.id || ''
    ].join('|');

    if (this._signatures.activeFilters === signature) {
      this.performanceMonitor?.recordSkip();
      return;
    }
    this._signatures.activeFilters = signature;

    const activeChips = [];
    if (filters.trail) {
      activeChips.push(
        `<span class="active-filter-tag">尋寶路線：${escapeHtml(filters.trail.title)} <button type="button" class="remove-filter-btn" data-filter="trail" aria-label="清除尋寶路線">✕</button></span>`
      );
    }
    if (filters.keyword) {
      activeChips.push(
        `<span class="active-filter-tag">關鍵字：${escapeHtml(filters.keyword)} <button type="button" class="remove-filter-btn" data-filter="keyword" aria-label="清除搜尋">✕</button></span>`
      );
    }

    if (filters.languages && filters.languages.length > 0) {
      filters.languages.forEach(lang => {
        activeChips.push(
          `<span class="active-filter-tag">語言：${escapeHtml(lang)} <button type="button" class="remove-filter-btn" data-filter="language" data-value="${escapeHtml(lang)}" aria-label="移除語言 ${escapeHtml(lang)}">✕</button></span>`
        );
      });
    } else if (filters.language && filters.language !== 'all') {
      activeChips.push(
        `<span class="active-filter-tag">語言：${escapeHtml(filters.language)} <button type="button" class="remove-filter-btn" data-filter="language" data-value="${escapeHtml(filters.language)}" aria-label="清除語言篩選">✕</button></span>`
      );
    }

    if (filters.topics && filters.topics.length > 0) {
      filters.topics.forEach(topic => {
        const displayTopic = topic === 'other' ? '其他 / other' : `#${topic}`;
        activeChips.push(
          `<span class="active-filter-tag">Topic：${escapeHtml(displayTopic)} <button type="button" class="remove-filter-btn" data-filter="topic" data-value="${escapeHtml(topic)}" aria-label="移除 Topic ${escapeHtml(displayTopic)}">✕</button></span>`
        );
      });
      if (filters.topics.length > 1) {
        const modeLabel = filters.topicMatchMode === 'all' ? '同時符合 (AND)' : '符合任一 (OR)';
        activeChips.push(
          `<button type="button" id="toggleTopicMatchModeBtn" class="btn-match-mode" title="切換多標籤匹配邏輯">${modeLabel} ⇄</button>`
        );
      }
    } else if (filters.topic && filters.topic !== 'all') {
      const displayTopic = filters.topic === 'other' ? '其他 / other' : `#${filters.topic}`;
      activeChips.push(
        `<span class="active-filter-tag">Topic：${escapeHtml(displayTopic)} <button type="button" class="remove-filter-btn" data-filter="topic" data-value="${escapeHtml(filters.topic)}" aria-label="清除 Topic 篩選">✕</button></span>`
      );
    }

    if (filters.archive && filters.archive !== 'active') {
      const labels = {
        all: '全部專案',
        favorites: '僅限最愛',
        notes: '僅有筆記',
        archived: '僅限 Archived'
      };
      activeChips.push(
        `<span class="active-filter-tag">狀態：${labels[filters.archive] || escapeHtml(filters.archive)} <button type="button" class="remove-filter-btn" data-filter="archive" aria-label="重置狀態篩選">✕</button></span>`
      );
    }

    if (activeChips.length > 0) {
      activeChips.push(
        '<button type="button" id="clearAllActiveFiltersBtn" class="btn btn-compact btn-reset-filters">全部清除</button>'
      );
      this.activeFiltersContainer.innerHTML = activeChips.join('');
      this.activeFiltersBar.hidden = false;
    } else {
      this.activeFiltersContainer.innerHTML = '';
      this.activeFiltersBar.hidden = true;
    }
  }

  openNoteModal(fullName, currentNote, trigger) {
    this.previousFocus = trigger || document.activeElement;
    this.noteRepoName.textContent = fullName;
    this.noteTextarea.value = currentNote;
    this.noteModal.classList.add('active');
    this.noteModal.setAttribute('aria-hidden', 'false');
    document.body.classList.add('modal-open');
    requestAnimationFrame(() => this.noteTextarea.focus());
  }

  closeNoteModal() {
    this.noteModal.classList.remove('active');
    this.noteModal.setAttribute('aria-hidden', 'true');
    document.body.classList.remove('modal-open');
    this.previousFocus?.focus();
  }

  openAnalyticsModal(analytics, graphMetrics, trigger) {
    this.previousFocus = trigger || document.activeElement;
    this.renderAnalyticsContent(analytics, graphMetrics);
    this.analyticsModal.classList.add('active');
    this.analyticsModal.setAttribute('aria-hidden', 'false');
    document.body.classList.add('modal-open');
    requestAnimationFrame(() => this.closeAnalyticsModalBtn.focus());
  }

  closeAnalyticsModal() {
    this.analyticsModal.classList.remove('active');
    this.analyticsModal.setAttribute('aria-hidden', 'true');
    document.body.classList.remove('modal-open');
    this.previousFocus?.focus();
  }

  openShortcutsModal(trigger) {
    this.previousFocus = trigger || document.activeElement;
    this.shortcutsModal.classList.add('active');
    this.shortcutsModal.setAttribute('aria-hidden', 'false');
    document.body.classList.add('modal-open');
    requestAnimationFrame(() => this.closeShortcutsModalBtn?.focus());
  }

  closeShortcutsModal() {
    this.shortcutsModal.classList.remove('active');
    this.shortcutsModal.setAttribute('aria-hidden', 'true');
    document.body.classList.remove('modal-open');
    this.previousFocus?.focus();
  }

  toggleShortcutsModal(trigger) {
    if (this.shortcutsModal.classList.contains('active')) {
      this.closeShortcutsModal();
    } else {
      this.openShortcutsModal(trigger);
    }
  }

  renderAnalyticsContent(analytics, graphMetrics = null) {
    this.analyticsModalBody.innerHTML = this.analyticsRenderer.render(analytics, graphMetrics);
  }

  applyTheme(theme) {
    document.documentElement.dataset.theme = theme;
    const switchingTo = theme === 'light' ? '深色' : '亮色';
    this.themeToggleBtn.textContent = theme === 'light' ? '深色' : '亮色';
    this.themeToggleBtn.setAttribute('aria-label', `切換為${switchingTo}主題`);
    this.themeToggleBtn.title = `切換為${switchingTo}主題 (d)`;
    if (this.graphView.isMounted) {
      this.graphView.requestDraw();
    }
  }

  setRefreshBusy(isBusy) {
    const button = this.refreshDataBtn || document.getElementById('refreshDataBtn');
    if (!button) return;
    button.disabled = isBusy;
    button.textContent = isBusy ? '同步中…' : '重新同步';
  }

  showToast(message, type = 'info') {
    while (this.toastContainer.children.length >= 3) {
      this.toastContainer.firstElementChild?.remove();
    }
    const toast = document.createElement('div');
    toast.className = `toast toast-${type}`;
    toast.setAttribute('role', type === 'warning' ? 'alert' : 'status');
    toast.textContent = message;
    this.toastContainer.appendChild(toast);
    window.setTimeout(() => toast.remove(), 3200);
  }
}
