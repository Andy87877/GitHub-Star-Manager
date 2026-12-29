/**
 * StarController (MVC Controller)
 * Coordinates user intents, rAF-coalesced rendering, passive scroll monitoring,
 * keyboard shortcuts, and interactive filtering with zero main-thread jank.
 */

export class StarController {
  constructor(model, view, { performanceMonitor = null } = {}) {
    this.model = model;
    this.view = view;
    this.performanceMonitor = performanceMonitor || model.performanceMonitor;
    this.activeNoteRepoName = null;
  }

  async init() {
    this.view.applyTheme(this.model.getTheme());
    this.bindEvents();
    await this.model.loadCachedDataset();
    this.renderNow();
    await this.refreshLiveData({ announce: false });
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
      const repoSignature = [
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
        repoSignature
      );
      this.view.renderViewToggle(this.model.viewMode);
      this.syncControls();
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
      if (announce) this.view.showToast(`已取得 GitHub 即時資料，共 ${count} 筆。`, 'success');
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

    if (document.getElementById('languageSelect')) {
      document.getElementById('languageSelect').addEventListener('change', event => {
        if (event.target.value === 'all') this.model.clearLanguages();
        else this.model.toggleLanguage(event.target.value);
        this.scheduleRender();
      });
    }
    if (document.getElementById('topicSelect')) {
      document.getElementById('topicSelect').addEventListener('change', event => {
        if (event.target.value === 'all') this.model.clearTopics();
        else this.model.toggleTopic(event.target.value);
        this.scheduleRender();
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
          if (filterName === 'keyword') {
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
          this.view.showToast(`已切換篩選標籤 #${topic}`, 'info');
        }
        return;
      }

      const copyBtn = event.target.closest('.copy-url-btn');
      if (copyBtn) {
        const url = copyBtn.dataset.url;
        try {
          await navigator.clipboard.writeText(url);
          const prev = copyBtn.textContent;
          copyBtn.textContent = '✓';
          copyBtn.classList.add('copied');
          window.setTimeout(() => {
            copyBtn.textContent = prev;
            copyBtn.classList.remove('copied');
          }, 1100);
          this.view.showToast('已複製專案 URL 到剪貼簿！', 'success');
        } catch {
          this.view.showToast(`專案 URL: ${url}`, 'info');
        }
        return;
      }

      const favBtn = event.target.closest('.toggle-fav-btn');
      if (favBtn) {
        const fullName = favBtn.dataset.fullName;
        const isFav = this.model.toggleFavorite(fullName);
        this.scheduleRender();
        this.view.showToast(
          isFav ? `已標註 ${fullName} 為最愛` : `已取消 ${fullName} 最愛標註`,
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

    // Passive + rAF-throttled scroll listener (zero scroll jank)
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

    // Analytics Modal + interactive click-to-filter inside Analytics
    this.view.analyticsBtn.addEventListener('click', event => {
      this.view.openAnalyticsModal(this.model.calculateAnalytics(), event.currentTarget);
    });
    this.view.closeAnalyticsModalBtn.addEventListener('click', () => {
      this.view.closeAnalyticsModal();
    });
    this.view.analyticsModal.addEventListener('click', event => {
      if (event.target === this.view.analyticsModal) {
        this.view.closeAnalyticsModal();
        return;
      }
      const langTrigger = event.target.closest('[data-analytics-lang]');
      if (langTrigger) {
        const lang = langTrigger.dataset.analyticsLang;
        this.model.clearLanguages();
        this.model.toggleLanguage(lang);
        this.view.closeAnalyticsModal();
        this.scheduleRender();
        this.view.showToast(`已篩選主要語言：${lang}`, 'info');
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

    // Global Keyboard Deck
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
      } else if (event.key === 'd' || event.key === 'D') {
        event.preventDefault();
        this.toggleTheme();
      } else if (event.key === 'a' || event.key === 'A') {
        event.preventDefault();
        if (this.view.analyticsModal.classList.contains('active')) {
          this.view.closeAnalyticsModal();
        } else {
          this.view.openAnalyticsModal(this.model.calculateAnalytics());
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
    this.view.showToast('研究筆記已儲存在這個瀏覽器。', 'success');
    this.scheduleRender();
  }

  scrollToRepositories() {
    const reposEl = document.getElementById('repositories');
    if (reposEl) {
      reposEl.scrollIntoView({ behavior: 'smooth', block: 'start' });
    }
  }
}
