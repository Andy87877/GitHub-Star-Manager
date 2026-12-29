/**
 * AnalyticsEngine (SRP)
 * Memoized analytics computation for language spectrum, top topics,
 * starred timeline, and repository creation timeline.
 */

export class AnalyticsEngine {
  constructor() {
    this._cacheKey = null;
    this._cacheValue = null;
  }

  invalidate() {
    this._cacheKey = null;
    this._cacheValue = null;
  }

  calculate(repositories, { notes = {}, favorites = {}, versionKey = '' } = {}) {
    if (versionKey && this._cacheKey === versionKey && this._cacheValue !== null) {
      return this._cacheValue;
    }

    const total = repositories.length;
    if (!total) {
      this._cacheKey = versionKey;
      this._cacheValue = null;
      return null;
    }

    let totalStars = 0;
    let totalForks = 0;
    let archivedCount = 0;

    const langMap = new Map();
    const topicMap = new Map();
    const starredYearMap = new Map();
    const createdYearMap = new Map();

    for (let i = 0; i < total; i += 1) {
      const repo = repositories[i];
      totalStars += repo.stars;
      totalForks += repo.forks;
      if (repo.isArchived) archivedCount += 1;

      const lang = repo.language || 'Others';
      langMap.set(lang, (langMap.get(lang) || 0) + 1);

      for (let j = 0; j < repo.topics.length; j += 1) {
        const topic = repo.topics[j];
        topicMap.set(topic, (topicMap.get(topic) || 0) + 1);
      }

      const starredYear =
        repo.starredAt && repo.starredAt.length >= 4 && /^\d{4}/.test(repo.starredAt)
          ? repo.starredAt.slice(0, 4)
          : 'Unknown';
      starredYearMap.set(starredYear, (starredYearMap.get(starredYear) || 0) + 1);

      if (repo.createdAt && repo.createdAt.length >= 4 && /^\d{4}/.test(repo.createdAt)) {
        const createdYear = repo.createdAt.slice(0, 4);
        createdYearMap.set(createdYear, (createdYearMap.get(createdYear) || 0) + 1);
      }
    }

    const languages = Array.from(langMap.entries())
      .sort((a, b) => b[1] - a[1] || a[0].localeCompare(b[0]))
      .map(([language, count]) => ({
        language,
        count,
        percentage: Number(((count / total) * 100).toFixed(1))
      }));

    const topTopics = Array.from(topicMap.entries())
      .sort((a, b) => b[1] - a[1] || a[0].localeCompare(b[0]))
      .slice(0, 15)
      .map(([topic, count]) => ({ topic, count }));

    const yearlyTrend = Array.from(starredYearMap.entries())
      .sort((a, b) => a[0].localeCompare(b[0]))
      .map(([year, count]) => ({ year, count }));

    const createdYearlyTrend = Array.from(createdYearMap.entries())
      .sort((a, b) => a[0].localeCompare(b[0]))
      .map(([year, count]) => ({ year, count }));

    const result = {
      totalRepos: total,
      totalStars,
      totalForks,
      avgStars: Math.round(totalStars / total),
      archivedCount,
      activeCount: total - archivedCount,
      notesCount: Object.keys(notes).length,
      favoritesCount: Object.keys(favorites).length,
      uniqueLanguagesCount: langMap.size,
      uniqueTopicsCount: topicMap.size,
      languages,
      topTopics,
      yearlyTrend,
      createdYearlyTrend
    };

    this._cacheKey = versionKey;
    this._cacheValue = result;
    return result;
  }
}
