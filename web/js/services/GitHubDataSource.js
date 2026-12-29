/**
 * GitHubDataSource (SRP, DIP, OCP)
 * Handles repository snapshot loading and live GitHub REST API pagination
 * with AbortController cancellation to prevent race conditions or UI stalls.
 */

export const GITHUB_STAR_MEDIA_TYPE = 'application/vnd.github.star+json';
export const GITHUB_API_VERSION = '2022-11-28';

export class IRepositoryDataSource {
  async loadSnapshot(_datasetUrl, _metadataUrl) {
    throw new Error('IRepositoryDataSource.loadSnapshot() must be implemented.');
  }

  async fetchLive(_username) {
    throw new Error('IRepositoryDataSource.fetchLive() must be implemented.');
  }
}

export class GitHubDataSource extends IRepositoryDataSource {
  constructor({ fetchImpl = window.fetch.bind(window), maxPages = 20, perPage = 100 } = {}) {
    super();
    this.fetchImpl = fetchImpl;
    this.maxPages = maxPages;
    this.perPage = perPage;
    this.activeAbortController = null;
  }

  async loadSnapshot(
    datasetUrl = './data/stars.json',
    metadataUrl = './data/sync-meta.json'
  ) {
    const [datasetResponse, metadataResponse] = await Promise.all([
      this.fetchImpl(datasetUrl, { cache: 'no-store' }),
      this.fetchImpl(metadataUrl, { cache: 'no-store' })
    ]);
    if (!datasetResponse.ok || !metadataResponse.ok) {
      throw new Error('版本庫快照不存在或無法讀取。');
    }
    const [dataset, metadata] = await Promise.all([
      datasetResponse.json(),
      metadataResponse.json()
    ]);
    return { dataset, metadata };
  }

  async fetchLive(username) {
    if (this.activeAbortController) {
      this.activeAbortController.abort();
    }
    const controller = typeof AbortController !== 'undefined' ? new AbortController() : null;
    this.activeAbortController = controller;

    const repositories = [];
    const headers = {
      Accept: GITHUB_STAR_MEDIA_TYPE,
      'X-GitHub-Api-Version': GITHUB_API_VERSION
    };

    try {
      for (let page = 1; page <= this.maxPages; page += 1) {
        const url = new URL(
          `https://api.github.com/users/${encodeURIComponent(username)}/starred`
        );
        url.searchParams.set('per_page', String(this.perPage));
        url.searchParams.set('page', String(page));

        const requestOptions = controller ? { headers, signal: controller.signal } : { headers };
        const response = await this.fetchImpl(url.toString(), requestOptions);
        if (!response.ok) {
          const remaining = response.headers.get('x-ratelimit-remaining');
          const suffix = remaining === '0' ? '（GitHub API 額度已用完）' : '';
          throw new Error(`GitHub 即時資料回應 ${response.status}${suffix}`);
        }

        const payload = await response.json();
        if (!Array.isArray(payload)) {
          throw new Error('GitHub 即時資料格式不正確。');
        }
        if (payload.length === 0) break;

        for (let i = 0; i < payload.length; i += 1) {
          const entry = payload[i];
          repositories.push({
            repo: entry.repo || entry,
            starredAt: entry.starred_at || ''
          });
        }

        if (payload.length < this.perPage) break;
      }
      return repositories;
    } finally {
      if (this.activeAbortController === controller) {
        this.activeAbortController = null;
      }
    }
  }
}
