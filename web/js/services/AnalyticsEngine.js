/**
 * AnalyticsEngine (SRP)
 * Memoized multi-dimensional analytics engine mirroring app/services/analytics.py.
 * Computes exact, mathematically consistent distributions across 8 dimensions:
 * overview (median/P90/forkRatio), languages (multi-metric), star tiers,
 * maintenance health, discovery age, yearly & monthly timelines, top owners,
 * and topic co-occurrence pairs.
 */

function exactMedian(sorted) {
  const n = sorted.length;
  if (!n) return 0;
  const mid = Math.floor(n / 2);
  return n % 2 === 1 ? sorted[mid] : (sorted[mid - 1] + sorted[mid]) / 2;
}

function exactPercentile(sorted, percentile) {
  const n = sorted.length;
  if (!n) return 0;
  if (n === 1) return sorted[0];
  const idx = Math.max(0, Math.min(n - 1, Math.round((percentile / 100) * (n - 1))));
  return sorted[idx];
}

export class AnalyticsEngine {
  constructor() {
    this._cacheKey = null;
    this._cacheValue = null;
  }

  invalidate() {
    this._cacheKey = null;
    this._cacheValue = null;
  }

  calculate(repositories, { notes = {}, favorites = {}, versionKey = '', referenceNow = Date.now() } = {}) {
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
    let forkRatioSum = 0;
    let forkRatioCount = 0;
    let maxStarsRepo = repositories[0];

    const starsArr = new Array(total);
    const langMap = new Map();
    const topicMap = new Map();
    const pairMap = new Map();
    const ownerMap = new Map();
    const starredYearMap = new Map();
    const starredMonthMap = new Map();
    const createdYearMap = new Map();

    const tiers = { lt_100: 0, b_100_999: 0, b_1k_10k: 0, b_10k_50k: 0, b_50k_plus: 0 };
    const health = { active_30d: 0, active_90d: 0, active_365d: 0, stale: 0, archived: 0 };
    const ageBuckets = { lt_30d: 0, b_1m_6m: 0, b_6m_1y: 0, b_1y_3y: 0, gt_3y: 0, unknown: 0 };
    const ageDaysList = [];

    const DAY_MS = 86_400_000;

    for (let i = 0; i < total; i += 1) {
      const repo = repositories[i];
      const stars = repo.stars || 0;
      const forks = repo.forks || 0;
      starsArr[i] = stars;
      totalStars += stars;
      totalForks += forks;

      if (stars > maxStarsRepo.stars || (stars === maxStarsRepo.stars && repo.fullName < maxStarsRepo.fullName)) {
        maxStarsRepo = repo;
      }
      if (stars > 0) {
        forkRatioSum += (forks / stars) * 100;
        forkRatioCount += 1;
      }

      if (repo.isArchived) archivedCount += 1;

      // Star scale tier
      if (stars < 100) tiers.lt_100 += 1;
      else if (stars < 1000) tiers.b_100_999 += 1;
      else if (stars < 10000) tiers.b_1k_10k += 1;
      else if (stars < 50000) tiers.b_10k_50k += 1;
      else tiers.b_50k_plus += 1;

      // Maintenance health
      if (repo.isArchived) {
        health.archived += 1;
      } else {
        const updatedTs = repo._updatedTs || Date.parse(repo.updatedAt || '');
        if (!updatedTs || Number.isNaN(updatedTs)) {
          health.stale += 1;
        } else {
          const days = Math.max(0, (referenceNow - updatedTs) / DAY_MS);
          if (days <= 30) health.active_30d += 1;
          else if (days <= 90) health.active_90d += 1;
          else if (days <= 365) health.active_365d += 1;
          else health.stale += 1;
        }
      }

      // Discovery age (starredAt - createdAt)
      const createdTs = repo._createdTs || Date.parse(repo.createdAt || '');
      const starredTs = repo._starredTs || Date.parse(repo.starredAt || '');
      if (createdTs && starredTs && !Number.isNaN(createdTs) && !Number.isNaN(starredTs)) {
        const deltaDays = Math.max(0, (starredTs - createdTs) / DAY_MS);
        ageDaysList.push(deltaDays);
        if (deltaDays < 30) ageBuckets.lt_30d += 1;
        else if (deltaDays < 180) ageBuckets.b_1m_6m += 1;
        else if (deltaDays < 365) ageBuckets.b_6m_1y += 1;
        else if (deltaDays < 1095) ageBuckets.b_1y_3y += 1;
        else ageBuckets.gt_3y += 1;
      } else {
        ageBuckets.unknown += 1;
      }

      // Language multi-metric aggregation
      const lang = repo.language || 'Others';
      let langEntry = langMap.get(lang);
      if (!langEntry) {
        langEntry = { count: 0, totalStars: 0, totalForks: 0 };
        langMap.set(lang, langEntry);
      }
      langEntry.count += 1;
      langEntry.totalStars += stars;
      langEntry.totalForks += forks;

      // Owner aggregation
      const owner = repo.owner || (repo.fullName.includes('/') ? repo.fullName.split('/')[0] : 'Unknown');
      let ownerEntry = ownerMap.get(owner);
      if (!ownerEntry) {
        ownerEntry = { owner, count: 0, totalStars: 0, languages: new Set(), repos: [] };
        ownerMap.set(owner, ownerEntry);
      }
      ownerEntry.count += 1;
      ownerEntry.totalStars += stars;
      ownerEntry.languages.add(lang);
      ownerEntry.repos.push(repo);

      // Topics & co-occurrence pairs
      const uniqueTopics = Array.from(new Set(repo.topics.filter(Boolean))).sort();
      for (let j = 0; j < uniqueTopics.length; j += 1) {
        const t = uniqueTopics[j];
        topicMap.set(t, (topicMap.get(t) || 0) + 1);
        for (let k = j + 1; k < uniqueTopics.length; k += 1) {
          const pairKey = `${t}\u0000${uniqueTopics[k]}`;
          pairMap.set(pairKey, (pairMap.get(pairKey) || 0) + 1);
        }
      }

      // Starred timeline (year & month)
      if (repo.starredAt && repo.starredAt.length >= 4 && /^\d{4}/.test(repo.starredAt)) {
        const y = repo.starredAt.slice(0, 4);
        starredYearMap.set(y, (starredYearMap.get(y) || 0) + 1);
        if (repo.starredAt.length >= 7 && repo.starredAt[4] === '-' && /^\d{2}/.test(repo.starredAt.slice(5, 7))) {
          const ym = repo.starredAt.slice(0, 7);
          starredMonthMap.set(ym, (starredMonthMap.get(ym) || 0) + 1);
        }
      } else {
        starredYearMap.set('Unknown', (starredYearMap.get('Unknown') || 0) + 1);
      }

      // Created timeline
      if (repo.createdAt && repo.createdAt.length >= 4 && /^\d{4}/.test(repo.createdAt)) {
        const cy = repo.createdAt.slice(0, 4);
        createdYearMap.set(cy, (createdYearMap.get(cy) || 0) + 1);
      }
    }

    starsArr.sort((a, b) => a - b);
    const medianStarsRaw = exactMedian(starsArr);
    const medianStars = Number.isInteger(medianStarsRaw)
      ? medianStarsRaw
      : Number(medianStarsRaw.toFixed(1));
    const p90Stars = exactPercentile(starsArr, 90);
    const avgForkRatio = forkRatioCount ? Number((forkRatioSum / forkRatioCount).toFixed(2)) : 0;

    const languages = Array.from(langMap.entries())
      .sort((a, b) => b[1].count - a[1].count || a[0].localeCompare(b[0]))
      .map(([language, info]) => ({
        language,
        count: info.count,
        percentage: Number(((info.count / total) * 100).toFixed(1)),
        totalStars: info.totalStars,
        avgStars: Math.round(info.totalStars / info.count),
        totalForks: info.totalForks,
        starShare: totalStars > 0 ? Number(((info.totalStars / totalStars) * 100).toFixed(1)) : 0
      }));

    const topTopics = Array.from(topicMap.entries())
      .sort((a, b) => b[1] - a[1] || a[0].localeCompare(b[0]))
      .slice(0, 15)
      .map(([topic, count]) => ({ topic, count }));

    const topicCooccurrences = Array.from(pairMap.entries())
      .filter(([, count]) => count >= 2)
      .map(([key, count]) => {
        const [topicA, topicB] = key.split('\u0000');
        return { topicA, topicB, count };
      })
      .sort((a, b) => b.count - a.count || a.topicA.localeCompare(b.topicA) || a.topicB.localeCompare(b.topicB))
      .slice(0, 12);

    const topOwners = Array.from(ownerMap.values())
      .sort((a, b) => b.count - a.count || b.totalStars - a.totalStars || a.owner.toLowerCase().localeCompare(b.owner.toLowerCase()))
      .slice(0, 10)
      .map(entry => ({
        owner: entry.owner,
        count: entry.count,
        totalStars: entry.totalStars,
        languages: Array.from(entry.languages).sort(),
        repos: entry.repos.sort((a, b) => b.stars - a.stars).slice(0, 4).map(r => r.fullName)
      }));

    const starTiers = [
      { key: 'lt_100', label: '< 100', count: tiers.lt_100 },
      { key: '100_999', label: '100 – 999', count: tiers.b_100_999 },
      { key: '1k_10k', label: '1k – 9.9k', count: tiers.b_1k_10k },
      { key: '10k_50k', label: '10k – 49.9k', count: tiers.b_10k_50k },
      { key: '50k_plus', label: '50k+', count: tiers.b_50k_plus }
    ].map(item => ({
      ...item,
      percentage: Number(((item.count / total) * 100).toFixed(1))
    }));

    const maintenanceHealth = [
      { key: 'active_30d', label: '近 30 天內更新', count: health.active_30d, tone: 'good' },
      { key: 'active_90d', label: '31 – 90 天內更新', count: health.active_90d, tone: 'info' },
      { key: 'active_365d', label: '3 – 12 個月內更新', count: health.active_365d, tone: 'neutral' },
      { key: 'stale', label: '超過 1 年未更新', count: health.stale, tone: 'warn' },
      { key: 'archived', label: '已封存 (Archived)', count: health.archived, tone: 'muted' }
    ].map(item => ({
      ...item,
      percentage: Number(((item.count / total) * 100).toFixed(1))
    }));

    ageDaysList.sort((a, b) => a - b);
    const discoveryAge = {
      sampledCount: ageDaysList.length,
      avgDays: ageDaysList.length ? Math.round(ageDaysList.reduce((s, d) => s + d, 0) / ageDaysList.length) : 0,
      medianDays: ageDaysList.length ? Math.round(exactMedian(ageDaysList)) : 0,
      buckets: [
        { key: 'lt_30d', label: '新星發掘 (< 30 天)', count: ageBuckets.lt_30d },
        { key: '1m_6m', label: '早期採用 (1–6 個月)', count: ageBuckets.b_1m_6m },
        { key: '6m_1y', label: '成長期 (6–12 個月)', count: ageBuckets.b_6m_1y },
        { key: '1y_3y', label: '成熟期 (1–3 年)', count: ageBuckets.b_1y_3y },
        { key: 'gt_3y', label: '經典專案 (3 年以上)', count: ageBuckets.gt_3y },
        ...(ageBuckets.unknown > 0 ? [{ key: 'unknown', label: '時間不完整', count: ageBuckets.unknown }] : [])
      ].map(item => ({
        ...item,
        percentage: Number(((item.count / total) * 100).toFixed(1))
      }))
    };

    const yearlyTrend = Array.from(starredYearMap.entries())
      .sort((a, b) => a[0].localeCompare(b[0]))
      .map(([year, count]) => ({ year, count }));

    const monthlyTrend = Array.from(starredMonthMap.entries())
      .sort((a, b) => a[0].localeCompare(b[0]))
      .slice(-16)
      .map(([month, count]) => ({ month, count }));

    const createdYearlyTrend = Array.from(createdYearMap.entries())
      .sort((a, b) => a[0].localeCompare(b[0]))
      .map(([year, count]) => ({ year, count }));

    const result = {
      totalRepos: total,
      totalStars,
      totalForks,
      avgStars: Math.round(totalStars / total),
      medianStars,
      p90Stars,
      avgForkRatio,
      maxStarsRepo: {
        fullName: maxStarsRepo.fullName,
        stars: maxStarsRepo.stars,
        language: maxStarsRepo.language || 'Others',
        url: maxStarsRepo.url
      },
      archivedCount,
      activeCount: total - archivedCount,
      notesCount: Object.keys(notes).length,
      favoritesCount: Object.keys(favorites).length,
      uniqueLanguagesCount: langMap.size,
      uniqueTopicsCount: topicMap.size,
      uniqueOwnersCount: ownerMap.size,
      languages,
      topTopics,
      topicCooccurrences,
      topOwners,
      starTiers,
      maintenanceHealth,
      discoveryAge,
      yearlyTrend,
      monthlyTrend,
      createdYearlyTrend
    };

    this._cacheKey = versionKey;
    this._cacheValue = result;
    return result;
  }
}
