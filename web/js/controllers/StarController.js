/**
 * StarController (MVC Controller)
 * Coordinates Table / Star Graph / Cards views, 8-dimension Analytics,
 * rAF-coalesced rendering, passive scroll monitoring, and keyboard shortcuts.
 */

export class StarController {
  constructor(model, view, { performanceMonitor = null } = {}) {
    this.model = model;
    this.view = view;
    this.performanceMonitor = performanceMonitor || model.performanceMonitor;
    this.activeNoteRepoName = null;
    this.pendingGraphFocusId = null;
  }

  async init() {
    this.view.applyTheme(this.model.getTheme());
    this.view.renderOnboarding(this.model.isOnboardingDismissed());
    this.bindGraphCallbacks();
    this.bindExploreCallbacks();
    this.bindEvents();
    await this.model.loadCachedDataset();
    this.renderNow();
    await this.refreshLiveData({ announce: false });
  }

  bindExploreCallbacks() {
    this.view.exploreView.callbacks = {
      onRequestNextDuel: () => this.model.pickDuelPair(),
      onUpdateBestStreak: best => this.model.setDuelBestStreak(best),
      onShuffleDailyPick: () => {
        const list = this.model.repositories;
        if (!list.length) return null;
        return list[Math.floor(Math.random() * list.length)];
      },
      onFocusInGraph: fullName => {
        this.pendingGraphFocusId = fullName;
        this.model.setGraphOptions({ scope: 'all' });
        this.model.setViewMode('graph');
        this.scheduleRender();
        this.scrollToRepositories();
      },
      onApplyTrail: trail => {
        this.model.clearFilters();
        this.model.setTrailFilter(trail);
        this.model.setViewMode('table');
        this.scheduleRender();
        this.scrollToRepositories();
        this.view.showToast(`已套用「${trail.title}」（共 ${this.model.filteredRepositories.length} 筆）`, 'info');
      }
    };
  }

  bindGraphCallbacks() {
    this.view.graphView.onOptionsChange = nextOptions => {
      this.model.setGraphOptions({
        includeSharedTopics: nextOptions.includeSharedTopics,
        includeSameOwner: nextOptions.includeSameOwner,
        includeSameLanguage: nextOptions.includeSameLanguage,
        minWeight: nextOptions.minWeight,
        scope: nextOptions.scope
      });
      this.scheduleRender();
    };

    this.view.graphView.callbacks = {
      onFilterLanguage: lang => {
        this.model.clearLanguages();
        this.model.toggleLanguage(lang);
        this.scheduleRender();
        this.view.showToast(`已篩選語言：${lang}`, 'info');
      },
      onFilterTopic: topic => {
        this.model.clearTopics();
        this.model.toggleTopic(topic);
        this.scheduleRender();
        this.view.showToast(`已篩選 Topic：#${topic}`, 'info');
      },
      onToggleFavorite: fullName => {
        const isFav = this.model.toggleFavorite(fullName);
        this.scheduleRender();
        this.view.showToast(
          isFav ? `已標註 ${fullName} 為最愛` : `已取消 ${fullName} 最愛標註`,
          'info'
        );
      },
      onEditNote: (fullName, trigger) => {
        this.activeNoteRepoName = fullName;
        this.view.openNoteModal(fullName, this.model.getNote(fullName), trigger);
      }
    };
  }

  scheduleRender() {
    this.performanceMonitor.scheduleFrame('ui-render', () => this.renderNow());
  }

  render() {
    this.scheduleRender();
  }

  renderNow() {
    this.performanceMonitor.measureRender(() => {
      const paginatedRepos = this.model.getPaginatedRepositories();
      const paginationInfo = {
        currentPage: this.model.currentPage,
        totalPages: this.model.getTotalPages(),
        pageSize: this.model.pageSize,
        totalCount: this.model.filteredRepositories.length
      };
      const v = this.model.versions;
      const isGraph = this.model.viewMode === 'graph';
      const isExplore = this.model.viewMode === 'explore';
      const graphData = isGraph ? this.model.buildStarGraph() : null;
      const explorePayload = isExplore
        ? {
            discovery: this.model.computeDiscovery(),
            duelPair: this.view.exploreView.duel || this.model.pickDuelPair(),
            bestStreak: this.model.getDuelBestStreak()
          }
        : null;
      const repoSignature = isExplore
        ? ['explore', v.dataset, v.view].join(':')
        : isGraph
          ? ['graph', v.dataset, this.model.graphOptions.scope === 'all' ? 'all' : v.filters, v.graph, v.view].join(':')
          : [
              this.model.viewMode,
              this.model.filters.sortBy,
              this.model.currentPage,
              this.model.pageSize,
              v.dataset,
              v.filters,
              v.notes,
              v.favorites,
              v.view,
              v.page
            ].join(':');

      this.view.renderStats(this.model.getStatistics());
      this.view.renderStatus(this.model.dataStatus);
      this.view.renderSearchClear(this.model.filters.keyword);
      this.view.renderActiveFilters(this.model.filters);
      this.view.renderFilters(
        this.model.languages,
        this.model.topics,
        this.model.filters,
        this.model.languageCounts
      );
      this.view.renderRepositories(
        paginatedRepos,
        this.model.notes,
        this.model.favorites,
        this.model.viewMode,
        paginationInfo,
        this.model.filters.sortBy,
        repoSignature,
        graphData,
        explorePayload
      );
      this.view.renderViewToggle(this.model.viewMode);
      this.syncControls();

      if (isGraph && this.pendingGraphFocusId) {
        const focusId = this.pendingGraphFocusId;
        this.pendingGraphFocusId = null;
        this.view.graphView.focusNodeById(focusId);
      }
    });
    this.view.renderTelemetry(this.performanceMonitor.getTelemetry());
  }

  syncControls() {
    const searchInput = this.view.searchInput || document.getElementById('searchInput');
    if (searchInput && document.activeElement !== searchInput) {
      searchInput.value = this.model.filters.keyword;
    }
    const sortSelect = document.getElementById('sortSelect');
    if (sortSelect) sortSelect.value = this.model.filters.sortBy;
    const archiveSelect = document.getElementById('archiveSelect');
    if (archiveSelect) archiveSelect.value = this.model.filters.archive;
  }

  updateFilter(name, value) {
    this.model.filters[name] = value;
    this.model.applyFilters();
    this.scheduleRender();
  }

  async refreshLiveData({ announce = true } = {}) {
    this.view.setRefreshBusy(true);
    try {
      const count = await this.model.refreshFromGitHub();
      this.scheduleRender();
      if (announce) this.view.showToast(`已同步 GitHub 即時資料（共 ${count} 筆）。`, 'success');
    } catch (error) {
      this.model.markLiveRefreshFailed(error);
      this.scheduleRender();
      if (announce && error?.name !== 'AbortError') {
        this.view.showToast(this.model.dataStatus.message, 'warning');
      }
    } finally {
      this.view.setRefreshBusy(false);
    }
  }

  openAnalyticsDashboard(trigger) {
    const analytics = this.model.calculateAnalytics();
    const graphMetrics = this.model.buildStarGraph({ scope: 'all' }).metrics;
    this.view.openAnalyticsModal(analytics, graphMetrics, trigger);
  }

  bindEvents() {
    let debounceTimer = null;
    const searchInput = this.view.searchInput || document.getElementById('searchInput');
    searchInput.addEventListener('input', event => {
      const value = event.target.value;
      this.view.renderSearchClear(value);
      window.clearTimeout(debounceTimer);
      debounceTimer = window.setTimeout(() => {
        this.updateFilter('keyword', value);
      }, 100);
    });

    if (this.view.clearSearchBtn) {
      this.view.clearSearchBtn.addEventListener('click', () => {
        window.clearTimeout(debounceTimer);
        searchInput.value = '';
        this.updateFilter('keyword', '');
        searchInput.focus();
      });
    }

    [
      ['sortSelect', 'sortBy'],
      ['archiveSelect', 'archive']
    ].forEach(([id, filter]) => {
      const el = document.getElementById(id);
      if (el) {
        el.addEventListener('change', event => this.updateFilter(filter, event.target.value));
      }
    });

    document.getElementById('languageChips').addEventListener('click', event => {
      const chip = event.target.closest('[data-lang]');
      if (chip) {
        this.model.toggleLanguage(chip.dataset.lang);
        this.scheduleRender();
      }
    });

    document.getElementById('topicChips').addEventListener('click', event => {
      const chip = event.target.closest('[data-topic]');
      if (chip) {
        this.model.toggleTopic(chip.dataset.topic);
        this.scheduleRender();
      }
    });

    document.getElementById('clearFiltersBtn').addEventListener('click', () => {
      window.clearTimeout(debounceTimer);
      this.model.clearFilters();
      searchInput.value = '';
      this.scheduleRender();
      searchInput.focus();
    });

    document.getElementById('viewModeToggle').addEventListener('click', event => {
      const button = event.target.closest('[data-view-mode]');
      if (!button) return;
      this.model.setViewMode(button.dataset.viewMode);
      this.scheduleRender();
    });

    document.getElementById('refreshDataBtn').addEventListener('click', () => this.refreshLiveData());

    if (this.view.activeFiltersBar) {
      this.view.activeFiltersBar.addEventListener('click', event => {
        const toggleModeBtn = event.target.closest('#toggleTopicMatchModeBtn');
        if (toggleModeBtn) {
          const newMode = this.model.filters.topicMatchMode === 'all' ? 'any' : 'all';
          this.model.setTopicMatchMode(newMode);
          this.scheduleRender();
          return;
        }

        const removeBtn = event.target.closest('.remove-filter-btn');
        if (removeBtn) {
          const filterName = removeBtn.dataset.filter;
          const filterValue = removeBtn.dataset.value;
          if (filterName === 'trail') {
            this.model.clearTrailFilter();
            this.scheduleRender();
          } else if (filterName === 'keyword') {
            searchInput.value = '';
            this.updateFilter('keyword', '');
          } else if (filterName === 'language') {
            if (filterValue) this.model.toggleLanguage(filterValue);
            else this.model.clearLanguages();
            this.scheduleRender();
          } else if (filterName === 'topic') {
            if (filterValue) this.model.toggleTopic(filterValue);
            else this.model.clearTopics();
            this.scheduleRender();
          } else if (filterName === 'archive') {
            this.updateFilter('archive', 'active');
          }
          return;
        }

        if (event.target.id === 'clearAllActiveFiltersBtn') {
          this.model.clearFilters();
          searchInput.value = '';
          this.scheduleRender();
        }
      });
    }

    document.getElementById('repoGrid').addEventListener('click', async event => {
      if (this.model.viewMode === 'graph' || this.model.viewMode === 'explore') return;

      const th = event.target.closest('.sortable-th');
      if (th && th.dataset.sortBy) {
        this.updateFilter('sortBy', th.dataset.sortBy);
        return;
      }

      const cardTopic = event.target.closest('[data-card-topic]');
      if (cardTopic) {
        const topic = cardTopic.dataset.cardTopic;
        if (topic) {
          this.model.toggleTopic(topic);
          this.scheduleRender();
          this.view.showToast(`已篩選標籤 #${topic}`, 'info');
        }
        return;
      }

      const copyBtn = event.target.closest('.copy-url-btn');
      if (copyBtn) {
        const url = copyBtn.dataset.url;
        try {
          await navigator.clipboard.writeText(url);
          const prevHtml = copyBtn.innerHTML;
          copyBtn.textContent = '✓';
          copyBtn.classList.add('copied');
          window.setTimeout(() => {
            copyBtn.innerHTML = prevHtml;
            copyBtn.classList.remove('copied');
          }, 1100);
          this.view.showToast('已複製連結。', 'success');
        } catch {
          this.view.showToast(`專案網址：${url}`, 'info');
        }
        return;
      }

      const favBtn = event.target.closest('.toggle-fav-btn');
      if (favBtn) {
        const fullName = favBtn.dataset.fullName;
        const isFav = this.model.toggleFavorite(fullName);
        this.scheduleRender();
        this.view.showToast(
          isFav ? `已加入最愛：${fullName}` : `已移除最愛：${fullName}`,
          'info'
        );
        return;
      }

      const noteBtn = event.target.closest('.edit-note-btn');
      if (noteBtn) {
        this.activeNoteRepoName = noteBtn.dataset.fullName;
        this.view.openNoteModal(
          this.activeNoteRepoName,
          this.model.getNote(this.activeNoteRepoName),
          noteBtn
        );
      }
    });

    // Passive + rAF-throttled scroll listener
    if (this.view.backToTopBtn) {
      let lastHidden = true;
      window.addEventListener(
        'scroll',
        () => {
          this.performanceMonitor.scheduleFrame('scroll-top-btn', () => {
            const shouldHide = window.scrollY < 320;
            if (shouldHide !== lastHidden) {
              lastHidden = shouldHide;
              this.view.backToTopBtn.hidden = shouldHide;
            }
          });
        },
        { passive: true }
      );
      this.view.backToTopBtn.addEventListener('click', () => {
        window.scrollTo({ top: 0, behavior: 'smooth' });
      });
    }

    // Note Modal
    this.view.saveNoteBtn.addEventListener('click', () => this.saveNote());
    this.view.closeNoteModalBtn.addEventListener('click', () => this.view.closeNoteModal());
    this.view.noteModal.addEventListener('click', event => {
      if (event.target === this.view.noteModal) this.view.closeNoteModal();
    });
    this.view.noteTextarea.addEventListener('keydown', event => {
      if ((event.ctrlKey || event.metaKey) && event.key === 'Enter') this.saveNote();
    });

    // Analytics Modal + interactive controls (metric switch, lang/topic/pair/owner/hub jump)
    this.view.analyticsBtn.addEventListener('click', event => {
      this.openAnalyticsDashboard(event.currentTarget);
    });
    this.view.closeAnalyticsModalBtn.addEventListener('click', () => {
      this.view.closeAnalyticsModal();
    });
    this.view.analyticsModal.addEventListener('click', event => {
      if (event.target === this.view.analyticsModal) {
        this.view.closeAnalyticsModal();
        return;
      }
      const metricBtn = event.target.closest('[data-lang-metric]');
      if (metricBtn) {
        this.view.analyticsRenderer.setLanguageMetric(metricBtn.dataset.langMetric);
        const analytics = this.model.calculateAnalytics();
        const graphMetrics = this.model.buildStarGraph({ scope: 'all' }).metrics;
        this.view.renderAnalyticsContent(analytics, graphMetrics);
        return;
      }
      const langTrigger = event.target.closest('[data-analytics-lang]');
      if (langTrigger) {
        const lang = langTrigger.dataset.analyticsLang;
        this.model.clearLanguages();
        this.model.toggleLanguage(lang);
        this.view.closeAnalyticsModal();
        this.scheduleRender();
        this.view.showToast(`已篩選語言：${lang}`, 'info');
        return;
      }
      const topicTrigger = event.target.closest('[data-analytics-topic]');
      if (topicTrigger) {
        const topic = topicTrigger.dataset.analyticsTopic;
        this.model.clearTopics();
        this.model.toggleTopic(topic);
        this.view.closeAnalyticsModal();
        this.scheduleRender();
        this.view.showToast(`已篩選 Topic：#${topic}`, 'info');
        return;
      }
      const pairTrigger = event.target.closest('[data-analytics-pair]');
      if (pairTrigger) {
        const [a, b] = pairTrigger.dataset.analyticsPair.split(',');
        if (a && b) {
          this.model.applyTopicPairFilter(a, b);
          this.view.closeAnalyticsModal();
          this.scheduleRender();
          this.view.showToast(`已篩選共現標籤：#${a} AND #${b}`, 'info');
        }
        return;
      }
      const ownerTrigger = event.target.closest('[data-analytics-owner]');
      if (ownerTrigger) {
        const owner = ownerTrigger.dataset.analyticsOwner;
        searchInput.value = owner;
        this.updateFilter('keyword', owner);
        this.view.closeAnalyticsModal();
        this.view.showToast(`已搜尋作者：${owner}`, 'info');
        return;
      }
      const hubTrigger = event.target.closest('[data-analytics-graph-focus]');
      if (hubTrigger) {
        this.pendingGraphFocusId = hubTrigger.dataset.analyticsGraphFocus;
        this.model.setGraphOptions({ scope: 'all' });
        this.model.setViewMode('graph');
        this.view.closeAnalyticsModal();
        this.scheduleRender();
        this.scrollToRepositories();
      }
    });

    // Pagination Events
    if (this.view.pageSizeSelect) {
      this.view.pageSizeSelect.addEventListener('change', event => {
        this.model.setPageSize(event.target.value);
        this.scheduleRender();
      });
    }
    if (this.view.firstPageBtn) {
      this.view.firstPageBtn.addEventListener('click', () => {
        this.model.setPage(1);
        this.scheduleRender();
        this.scrollToRepositories();
      });
    }
    if (this.view.prevPageBtn) {
      this.view.prevPageBtn.addEventListener('click', () => {
        this.model.setPage(this.model.currentPage - 1);
        this.scheduleRender();
        this.scrollToRepositories();
      });
    }
    if (this.view.nextPageBtn) {
      this.view.nextPageBtn.addEventListener('click', () => {
        this.model.setPage(this.model.currentPage + 1);
        this.scheduleRender();
        this.scrollToRepositories();
      });
    }
    if (this.view.lastPageBtn) {
      this.view.lastPageBtn.addEventListener('click', () => {
        this.model.setPage(this.model.getTotalPages());
        this.scheduleRender();
        this.scrollToRepositories();
      });
    }

    // First-time visitor onboarding strip
    if (this.view.dismissOnboardingBtn) {
      this.view.dismissOnboardingBtn.addEventListener('click', () => {
        this.model.setOnboardingDismissed(true);
        this.view.renderOnboarding(true);
      });
    }
    if (this.view.showOnboardingBtn) {
      this.view.showOnboardingBtn.addEventListener('click', () => {
        this.model.setOnboardingDismissed(false);
        this.view.renderOnboarding(false);
      });
    }
    if (this.view.onboardingBanner) {
      this.view.onboardingBanner.addEventListener('click', event => {
        const actionBtn = event.target.closest('[data-onboard-action]');
        if (!actionBtn) return;
        const action = actionBtn.dataset.onboardAction;
        if (action === 'graph') {
          const hubs = this.model.buildStarGraph({ scope: 'all' }).metrics.topHubs;
          if (hubs && hubs[0]) this.pendingGraphFocusId = hubs[0].id;
          this.model.setViewMode('graph');
          this.scheduleRender();
          this.scrollToRepositories();
        } else if (action === 'explore') {
          this.model.setViewMode('explore');
          this.scheduleRender();
          this.scrollToRepositories();
        } else if (action === 'analytics') {
          this.openAnalyticsDashboard(actionBtn);
        } else if (action === 'hidden-gems') {
          const discovery = this.model.computeDiscovery();
          const trail = discovery.trails.find(t => t.id === 'hidden_gems') || discovery.trails[0];
          if (trail) {
            this.model.clearFilters();
            this.model.setTrailFilter(trail);
            this.model.setViewMode('table');
            this.scheduleRender();
            this.scrollToRepositories();
            this.view.showToast(`已帶你篩選「${trail.title}」（${trail.count} 筆）`, 'info');
          }
        }
      });
    }

    // Shortcuts Modal
    if (this.view.shortcutsBtn) {
      this.view.shortcutsBtn.addEventListener('click', event => {
        this.view.openShortcutsModal(event.currentTarget);
      });
    }
    if (this.view.closeShortcutsModalBtn) {
      this.view.closeShortcutsModalBtn.addEventListener('click', () => {
        this.view.closeShortcutsModal();
      });
    }
    if (this.view.shortcutsModal) {
      this.view.shortcutsModal.addEventListener('click', event => {
        if (event.target === this.view.shortcutsModal) this.view.closeShortcutsModal();
      });
    }

    // Keyboard shortcuts
    document.addEventListener('keydown', event => {
      if (event.key === 'Escape') {
        if (this.view.noteModal.classList.contains('active')) this.view.closeNoteModal();
        else if (this.view.analyticsModal.classList.contains('active')) this.view.closeAnalyticsModal();
        else if (this.view.shortcutsModal?.classList.contains('active')) this.view.closeShortcutsModal();
        else if (document.activeElement === searchInput) searchInput.blur();
        return;
      }

      if (event.ctrlKey || event.metaKey || event.altKey) return;
      const tagName = document.activeElement?.tagName;
      if (['INPUT', 'TEXTAREA', 'SELECT'].includes(tagName)) return;

      if (event.key === '/') {
        event.preventDefault();
        searchInput.focus();
      } else if (event.key === '?') {
        event.preventDefault();
        this.view.toggleShortcutsModal();
      } else if (event.key === 't' || event.key === 'T') {
        event.preventDefault();
        const nextMode = this.model.viewMode === 'table' ? 'cards' : 'table';
        this.model.setViewMode(nextMode);
        this.scheduleRender();
      } else if (event.key === 'g' || event.key === 'G') {
        event.preventDefault();
        const nextMode = this.model.viewMode === 'graph' ? 'table' : 'graph';
        this.model.setViewMode(nextMode);
        this.scheduleRender();
      } else if (event.key === 'e' || event.key === 'E') {
        event.preventDefault();
        const nextMode = this.model.viewMode === 'explore' ? 'table' : 'explore';
        this.model.setViewMode(nextMode);
        this.scheduleRender();
      } else if (event.key === 'd' || event.key === 'D') {
        event.preventDefault();
        this.toggleTheme();
      } else if (event.key === 'a' || event.key === 'A') {
        event.preventDefault();
        if (this.view.analyticsModal.classList.contains('active')) {
          this.view.closeAnalyticsModal();
        } else {
          this.openAnalyticsDashboard();
        }
      } else if (event.key === 'r' || event.key === 'R') {
        event.preventDefault();
        this.openRandomRepository();
      }
    });

    this.view.themeToggleBtn.addEventListener('click', () => this.toggleTheme());
    document.getElementById('randomBtn').addEventListener('click', () => this.openRandomRepository());
    document.getElementById('exportCsvBtn').addEventListener('click', () => this.exportCsv());
  }

  toggleTheme() {
    const current = document.documentElement.dataset.theme;
    const next = current === 'dark' ? 'light' : 'dark';
    this.model.setTheme(next);
    this.view.applyTheme(next);
  }

  openRandomRepository() {
    const repository = this.model.getRandomRepository();
    if (!repository) {
      this.view.showToast('目前沒有符合條件的專案。', 'warning');
      return;
    }
    const opened = window.open(repository.url, '_blank', 'noopener,noreferrer');
    if (opened) opened.opener = null;
  }

  exportCsv() {
    const blob = new Blob(['\ufeff', this.model.exportToCSV()], {
      type: 'text/csv;charset=utf-8'
    });
    const url = URL.createObjectURL(blob);
    const link = document.createElement('a');
    link.href = url;
    link.download = `andy87877-github-stars-${new Date().toISOString().slice(0, 10)}.csv`;
    link.click();
    URL.revokeObjectURL(url);
    this.view.showToast('已匯出目前篩選結果。', 'success');
  }

  saveNote() {
    if (!this.activeNoteRepoName) return;
    this.model.setNote(this.activeNoteRepoName, this.view.noteTextarea.value);
    this.view.closeNoteModal();
    this.view.showToast('筆記已儲存在這個瀏覽器。', 'success');
    this.scheduleRender();
  }

  scrollToRepositories() {
    const reposEl = document.getElementById('repositories');
    if (reposEl) {
      reposEl.scrollIntoView({ behavior: 'smooth', block: 'start' });
    }
  }
}
