/**
 * StarModel (MVC Model + DIP Facade)
 * Owns application state and coordinates injected SOLID services:
 * - StorageService (persistence)
 * - GitHubDataSource (snapshot + live API)
 * - RepositoryQueryEngine (pre-indexed O(1)/fast filter & sort)
 * - AnalyticsEngine (memoized 8-dimension statistics)
 * - GraphEngine (deterministic star relationship graph)
 * - CsvExportService (formula-safe RFC-4180 export)
 * - PerformanceMonitor (query & render latency telemetry)
 */

import { AnalyticsEngine } from '../services/AnalyticsEngine.js';
import { CsvExportService } from '../services/CsvExportService.js';
import { DiscoveryEngine } from '../services/DiscoveryEngine.js';
import { GitHubDataSource } from '../services/GitHubDataSource.js';
import { GraphEngine } from '../services/GraphEngine.js';
import { PerformanceMonitor } from '../services/PerformanceMonitor.js';
import { RepositoryQueryEngine } from '../services/RepositoryQueryEngine.js';
import { LocalStorageService } from '../services/StorageService.js';

export class StarModel {
  constructor({
    username = 'Andy87877',
    fetchImpl = window.fetch.bind(window),
    storage = null,
    dataSource = null,
    queryEngine = null,
    analyticsEngine = null,
    graphEngine = null,
    discoveryEngine = null,
    csvExporter = null,
    performanceMonitor = null
  } = {}) {
    this.username = username;
    this.fetchImpl = fetchImpl;
    this.storage = storage || new LocalStorageService();
    this.dataSource = dataSource || new GitHubDataSource({ fetchImpl });
    this.topicPolicy = {
      minimumRepositoryCount: 2,
      maximumTopics: 30,
      otherTopic: 'other'
    };
    this.queryEngine = queryEngine || new RepositoryQueryEngine({ topicPolicy: this.topicPolicy });
    this.analyticsEngine = analyticsEngine || new AnalyticsEngine();
    this.graphEngine = graphEngine || new GraphEngine();
    this.discoveryEngine = discoveryEngine || new DiscoveryEngine();
    this.csvExporter = csvExporter || new CsvExportService();
    this.performanceMonitor = performanceMonitor || new PerformanceMonitor();

    this.repositories = [];
    this.filteredRepositories = [];
    this.languages = [];
    this.languageCounts = {};
    this.topics = [];
    this.focusedTopicNames = new Set();

    this.notes = this.storage.readJson('gsm_repo_notes', {});
    this.favorites = this.storage.readJson('gsm_repo_favorites', {});
    this.viewMode = this.readViewMode();
    this.pageSize = this.readPageSize();
    this.currentPage = 1;

    this.graphOptions = {
      includeSharedTopics: true,
      includeSameOwner: true,
      includeSameLanguage: false,
      minWeight: 2,
      maxEdgesPerNode: 8,
      scope: 'filtered'
    };

    // Granular version counters for zero-waste dirty checking in the View
    this.versions = {
      dataset: 0,
      filters: 0,
      notes: 0,
      favorites: 0,
      status: 0,
      view: 0,
      page: 0,
      graph: 0
    };

    this.dataStatus = {
      state: 'loading',
      source: '資料載入中',
      message: '正在讀取版本庫快照…',
      generatedAt: '',
      repositoryCount: 0
    };

    this.filters = {
      keyword: '',
      language: 'all',
      languages: [],
      topic: 'all',
      topics: [],
      topicMatchMode: 'any',
      archive: 'active',
      sortBy: 'starred-desc',
      trail: null
    };
  }

  async loadCachedDataset(
    datasetUrl = './data/stars.json',
    metadataUrl = './data/sync-meta.json'
  ) {
    try {
      const { dataset, metadata } = await this.dataSource.loadSnapshot(datasetUrl, metadataUrl);
      this.replaceRepositories(dataset);
      this.setDataStatus({
        state: 'cached',
        source: '版本庫快照',
        message: '已載入快照，背景向 GitHub 同步中',
        generatedAt: metadata.generatedAt || '',
        formattedUpdatedAt: metadata.formattedUpdatedAt || '',
        formattedDelta: metadata.formattedDelta || '0',
        repositoryCount: this.repositories.length
      });
      return true;
    } catch (error) {
      this.replaceRepositories([]);
      this.setDataStatus({
        state: 'warning',
        source: '尚無快照',
        message: error.message || '無法讀取版本庫快照。',
        generatedAt: '',
        repositoryCount: 0
      });
      return false;
    }
  }

  async refreshFromGitHub() {
    const rawEntries = await this.dataSource.fetchLive(this.username);
    if (!rawEntries.length) {
      throw new Error('GitHub 回傳 0 筆資料；已保留既有快照。');
    }
    const normalized = rawEntries.map(({ repo, starredAt }) =>
      this.normalizeRepository(repo, starredAt)
    );
    this.replaceRepositories(normalized);
    this.setDataStatus({
      state: 'live',
      source: 'GitHub 即時資料',
      message: '已從 GitHub 公開 API 同步最新清單',
      generatedAt: new Date().toISOString(),
      repositoryCount: this.repositories.length
    });
    return this.repositories.length;
  }

  markLiveRefreshFailed(error) {
    if (error && error.name === 'AbortError') return;
    const hasCache = this.repositories.length > 0;
    this.setDataStatus({
      ...this.dataStatus,
      state: hasCache ? 'cached' : 'error',
      source: hasCache ? '版本庫快照' : '資料載入失敗',
      message: hasCache
        ? `GitHub 即時連線失敗，目前顯示快照。${error?.message || ''}`
        : `無法取得 GitHub 資料。${error?.message || ''}`,
      repositoryCount: this.repositories.length
    });
  }

  setDataStatus(nextStatus) {
    this.dataStatus = nextStatus;
    this.versions.status += 1;
  }

  normalizeRepository(repo, starredAt = '') {
    return this.queryEngine.normalizeAndIndex(repo, starredAt);
  }

  replaceRepositories(dataset) {
    if (!Array.isArray(dataset)) {
      throw new TypeError('Stars dataset must be an array.');
    }
    const unique = new Map();
    for (let i = 0; i < dataset.length; i += 1) {
      const item = dataset[i];
      const repo = item._baseSearchIndex
        ? item
        : this.normalizeRepository(item, item.starredAt || '');
      if (repo.fullName && repo.url) {
        unique.set(repo.fullName, repo);
      }
    }
    this.repositories = Array.from(unique.values());
    this.versions.dataset += 1;
    this.analyticsEngine.invalidate();
    this.graphEngine.invalidate();
    this.discoveryEngine.invalidate();
    this.extractCategories();
    this.applyFilters();
  }

  extractCategories() {
    const { languages, languageCounts, topics, focusedTopicNames } =
      this.queryEngine.extractCategories(this.repositories);
    this.languages = languages;
    this.languageCounts = languageCounts;
    this.topics = topics;
    this.focusedTopicNames = focusedTopicNames;
  }

  toggleLanguage(lang) {
    if (!lang || lang === 'all') {
      this.filters.languages = [];
      this.filters.language = 'all';
    } else {
      if (this.filters.languages.includes(lang)) {
        this.filters.languages = this.filters.languages.filter(l => l !== lang);
      } else {
        this.filters.languages = [...this.filters.languages, lang];
      }
      this.filters.language =
        this.filters.languages.length === 1
          ? this.filters.languages[0]
          : this.filters.languages.length === 0
            ? 'all'
            : 'custom';
    }
    this.applyFilters();
  }

  isLanguageSelected(lang) {
    if (!lang || lang === 'all') {
      return this.filters.languages.length === 0;
    }
    return this.filters.languages.includes(lang);
  }

  clearLanguages() {
    this.filters.languages = [];
    this.filters.language = 'all';
    this.applyFilters();
  }

  toggleTopic(topic) {
    if (!topic || topic === 'all') {
      this.filters.topics = [];
      this.filters.topic = 'all';
    } else {
      if (this.filters.topics.includes(topic)) {
        this.filters.topics = this.filters.topics.filter(t => t !== topic);
      } else {
        this.filters.topics = [...this.filters.topics, topic];
      }
      this.filters.topic =
        this.filters.topics.length === 1
          ? this.filters.topics[0]
          : this.filters.topics.length === 0
            ? 'all'
            : 'custom';
    }
    this.applyFilters();
  }

  isTopicSelected(topic) {
    if (!topic || topic === 'all') {
      return this.filters.topics.length === 0;
    }
    return this.filters.topics.includes(topic);
  }

  setTopicMatchMode(mode) {
    this.filters.topicMatchMode = mode === 'all' ? 'all' : 'any';
    this.applyFilters();
  }

  clearTopics() {
    this.filters.topics = [];
    this.filters.topic = 'all';
    this.applyFilters();
  }

  applyTopicPairFilter(topicA, topicB) {
    this.filters.topics = [topicA, topicB];
    this.filters.topic = 'custom';
    this.filters.topicMatchMode = 'all';
    this.applyFilters();
  }

  setTrailFilter(trail) {
    this.filters.trail = trail
      ? {
          id: trail.id,
          title: trail.title,
          nameSet: new Set(trail.fullNames || [])
        }
      : null;
    if (this.filters.trail && this.filters.archive === 'active') {
      this.filters.archive = 'all';
    }
    this.applyFilters();
  }

  clearTrailFilter() {
    this.filters.trail = null;
    this.applyFilters();
  }

  applyFilters() {
    this.performanceMonitor.measureQuery(() => {
      let baseResults = this.queryEngine.filterAndSort(
        this.repositories,
        this.filters,
        { notes: this.notes, favorites: this.favorites }
      );
      if (this.filters.trail && this.filters.trail.nameSet) {
        const allowed = this.filters.trail.nameSet;
        baseResults = baseResults.filter(repo => allowed.has(repo.fullName));
      }
      this.filteredRepositories = baseResults;
    });
    this.currentPage = 1;
    this.versions.filters += 1;
    this.versions.page += 1;
  }

  sortRepositories() {
    this.applyFilters();
  }

  getPaginatedRepositories() {
    if (this.pageSize === 'all') return this.filteredRepositories;
    const size = Number(this.pageSize) || 20;
    const start = (this.currentPage - 1) * size;
    return this.filteredRepositories.slice(start, start + size);
  }

  getTotalPages() {
    if (this.pageSize === 'all' || !this.filteredRepositories.length) return 1;
    const size = Number(this.pageSize) || 20;
    return Math.ceil(this.filteredRepositories.length / size);
  }

  setPage(page) {
    const maxPage = this.getTotalPages();
    const clamped = Math.max(1, Math.min(page, maxPage));
    if (clamped !== this.currentPage) {
      this.currentPage = clamped;
      this.versions.page += 1;
    }
  }

  setPageSize(size) {
    this.pageSize = size;
    this.storage.setItem('gsm_page_size', String(size));
    this.currentPage = 1;
    this.versions.page += 1;
  }

  readPageSize() {
    const stored = this.storage.getItem('gsm_page_size');
    return ['20', '50', '100', 'all'].includes(stored) ? stored : '20';
  }

  isFavorite(fullName) {
    return Boolean(this.favorites[fullName]);
  }

  toggleFavorite(fullName) {
    if (this.favorites[fullName]) {
      delete this.favorites[fullName];
    } else {
      this.favorites[fullName] = true;
    }
    this.storage.writeJson('gsm_repo_favorites', this.favorites);
    this.versions.favorites += 1;
    if (this.filters.archive === 'favorites') {
      this.applyFilters();
    }
    return this.isFavorite(fullName);
  }

  clearFilters() {
    this.filters = {
      keyword: '',
      language: 'all',
      languages: [],
      topic: 'all',
      topics: [],
      topicMatchMode: 'any',
      archive: 'active',
      sortBy: 'starred-desc',
      trail: null
    };
    this.applyFilters();
  }

  getNote(fullName) {
    return this.notes[fullName] || '';
  }

  setNote(fullName, noteText) {
    const normalized = noteText.trim();
    if (normalized) this.notes[fullName] = normalized;
    else delete this.notes[fullName];
    this.storage.writeJson('gsm_repo_notes', this.notes);
    this.versions.notes += 1;
    if (this.filters.archive === 'notes' || this.filters.keyword) {
      this.applyFilters();
    }
  }

  getTheme() {
    return this.storage.getItem('gsm_theme') === 'dark' ? 'dark' : 'light';
  }

  setTheme(theme) {
    this.storage.setItem('gsm_theme', theme);
  }

  readViewMode() {
    const storedViewMode = this.storage.getItem('gsm_view_mode');
    return ['table', 'cards', 'graph', 'explore'].includes(storedViewMode)
      ? storedViewMode
      : 'table';
  }

  setViewMode(mode) {
    if (!['cards', 'table', 'graph', 'explore'].includes(mode)) {
      throw new TypeError(`Unsupported view mode: ${mode}`);
    }
    if (this.viewMode !== mode) {
      this.viewMode = mode;
      this.storage.setItem('gsm_view_mode', mode);
      this.versions.view += 1;
    }
  }

  isOnboardingDismissed() {
    return this.storage.getItem('gsm_onboarding_dismissed') === '1';
  }

  setOnboardingDismissed(dismissed) {
    this.storage.setItem('gsm_onboarding_dismissed', dismissed ? '1' : '0');
  }

  getDuelBestStreak() {
    return Number(this.storage.getItem('gsm_duel_best_streak') || '0') || 0;
  }

  setDuelBestStreak(value) {
    this.storage.setItem('gsm_duel_best_streak', String(Math.max(0, Number(value) || 0)));
  }

  computeDiscovery() {
    return this.discoveryEngine.compute(this.repositories, {
      versionKey: `disc:${this.versions.dataset}`
    });
  }

  pickDuelPair() {
    return this.discoveryEngine.pickDuelPair(this.repositories);
  }

  setGraphOptions(partial) {
    this.graphOptions = { ...this.graphOptions, ...partial };
    this.versions.graph += 1;
  }

  buildStarGraph(overrideOptions = null) {
    const opts = { ...this.graphOptions, ...(overrideOptions || {}) };
    const sourceRepos =
      opts.scope === 'all' ? this.repositories : this.filteredRepositories;
    const cacheKey = `${this.versions.dataset}:${opts.scope === 'all' ? 'all' : this.versions.filters}`;
    return this.graphEngine.build(sourceRepos, {
      includeSharedTopics: opts.includeSharedTopics,
      includeSameOwner: opts.includeSameOwner,
      includeSameLanguage: opts.includeSameLanguage,
      minWeight: opts.minWeight,
      maxEdgesPerNode: opts.maxEdgesPerNode,
      cacheKey
    });
  }

  getRandomRepository() {
    if (!this.filteredRepositories.length) return null;
    return this.filteredRepositories[
      Math.floor(Math.random() * this.filteredRepositories.length)
    ];
  }

  getStatistics() {
    let totalStars = 0;
    for (let i = 0; i < this.repositories.length; i += 1) {
      totalStars += this.repositories[i].stars;
    }
    return {
      totalRepos: this.repositories.length,
      filteredCount: this.filteredRepositories.length,
      totalStars,
      totalNotes: Object.keys(this.notes).length,
      totalFavorites: Object.keys(this.favorites).length,
      uniqueLanguages: this.languages.length
    };
  }

  calculateAnalytics() {
    const versionKey = `${this.versions.dataset}:${this.versions.notes}:${this.versions.favorites}`;
    return this.analyticsEngine.calculate(this.repositories, {
      notes: this.notes,
      favorites: this.favorites,
      versionKey
    });
  }

  exportToCSV() {
    return this.csvExporter.serialize(this.filteredRepositories, fullName =>
      this.getNote(fullName)
    );
  }
}
