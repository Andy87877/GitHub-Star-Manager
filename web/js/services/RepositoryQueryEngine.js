/**
 * RepositoryQueryEngine (SRP, OCP)
 * Pre-indexes repositories once on ingest so searching, multi-select filtering,
 * and sorting execute in sub-millisecond time without per-keystroke Date.parse()
 * or repeated string concatenation.
 */

export const SORT_STRATEGIES = Object.freeze({
  'stars-desc': (a, b) => b.stars - a.stars || a.fullName.localeCompare(b.fullName),
  'stars-asc': (a, b) => a.stars - b.stars || a.fullName.localeCompare(b.fullName),
  'name-asc': (a, b) => a._fullNameLower.localeCompare(b._fullNameLower),
  'updated-desc': (a, b) => b._updatedTs - a._updatedTs,
  'created-desc': (a, b) => b._createdTs - a._createdTs,
  'created-asc': (a, b) => a._createdTs - b._createdTs,
  'starred-desc': (a, b) => b._starredTs - a._starredTs
});

function parseTimestamp(value) {
  if (!value) return 0;
  const ts = Date.parse(value);
  return Number.isNaN(ts) ? 0 : ts;
}

export class RepositoryQueryEngine {
  constructor({
    topicPolicy = {
      minimumRepositoryCount: 2,
      maximumTopics: 30,
      otherTopic: 'other'
    },
    sortStrategies = SORT_STRATEGIES
  } = {}) {
    this.topicPolicy = { ...topicPolicy };
    this.sortStrategies = { ...sortStrategies };
  }

  normalizeAndIndex(repo, starredAt = '') {
    const owner = repo.owner?.login || repo.owner || '';
    const name = repo.name || '';
    const fullName = repo.full_name || repo.fullName || `${owner}/${name}`;
    const url = repo.html_url || repo.url || '';
    const description = repo.description || '';
    const language = repo.language || 'Others';
    const topics = Array.isArray(repo.topics) ? repo.topics.filter(Boolean) : [];
    const createdAt = repo.created_at || repo.createdAt || '';
    const resolvedStarredAt = starredAt || repo.starredAt || repo.starred_at || '';
    const updatedAt = repo.updated_at || repo.updatedAt || '';

    return {
      name,
      owner,
      fullName,
      url,
      description,
      language,
      topics,
      stars: Number(repo.stargazers_count ?? repo.stars ?? 0),
      forks: Number(repo.forks_count ?? repo.forks ?? 0),
      isArchived: Boolean(repo.archived ?? repo.isArchived ?? false),
      createdAt,
      starredAt: resolvedStarredAt,
      updatedAt,
      // Pre-indexed fields for O(1) lookups and fast comparisons
      _fullNameLower: fullName.toLocaleLowerCase(),
      _baseSearchIndex: [name, fullName, description, language, ...topics]
        .join(' ')
        .toLocaleLowerCase(),
      _topicSet: new Set(topics),
      _hasFocusedTopic: false,
      _createdTs: parseTimestamp(createdAt),
      _starredTs: parseTimestamp(resolvedStarredAt),
      _updatedTs: parseTimestamp(updatedAt)
    };
  }

  extractCategories(repositories) {
    const langCounts = new Map();
    const topicCounts = new Map();

    for (let i = 0; i < repositories.length; i += 1) {
      const repo = repositories[i];
      const lang = repo.language || 'Others';
      langCounts.set(lang, (langCounts.get(lang) || 0) + 1);
      for (let j = 0; j < repo.topics.length; j += 1) {
        const topic = repo.topics[j];
        topicCounts.set(topic, (topicCounts.get(topic) || 0) + 1);
      }
    }

    const languages = Array.from(langCounts.entries())
      .sort((a, b) => b[1] - a[1] || a[0].localeCompare(b[0]))
      .map(([lang]) => lang);
    const languageCounts = Object.fromEntries(langCounts.entries());

    const focusedTopics = Array.from(topicCounts.entries())
      .sort((a, b) => b[1] - a[1] || a[0].localeCompare(b[0]))
      .filter(([, count]) => count >= this.topicPolicy.minimumRepositoryCount)
      .slice(0, this.topicPolicy.maximumTopics)
      .map(([topic, count]) => ({ topic, count }));

    const focusedTopicNames = new Set(focusedTopics.map(({ topic }) => topic));

    let otherCount = 0;
    for (let i = 0; i < repositories.length; i += 1) {
      const repo = repositories[i];
      let matched = false;
      for (let j = 0; j < repo.topics.length; j += 1) {
        if (focusedTopicNames.has(repo.topics[j])) {
          matched = true;
          break;
        }
      }
      repo._hasFocusedTopic = matched;
      if (!matched) otherCount += 1;
    }

    const topics = [
      ...focusedTopics,
      {
        topic: this.topicPolicy.otherTopic,
        count: otherCount,
        isOther: true
      }
    ];

    return { languages, languageCounts, topics, focusedTopicNames };
  }

  filterAndSort(repositories, filters, { notes = {}, favorites = {} } = {}) {
    const keyword = (filters.keyword || '').trim().toLocaleLowerCase();
    const hasLangMulti = Array.isArray(filters.languages) && filters.languages.length > 0;
    const langSet = hasLangMulti ? new Set(filters.languages) : null;
    const hasTopicMulti = Array.isArray(filters.topics) && filters.topics.length > 0;
    const otherKey = this.topicPolicy.otherTopic;
    const matchAllTopics = filters.topicMatchMode === 'all';
    const archiveMode = filters.archive || 'active';

    const results = [];

    for (let i = 0; i < repositories.length; i += 1) {
      const repo = repositories[i];

      // 1. Cheapest boolean status checks first
      if (archiveMode === 'active' && repo.isArchived) continue;
      if (archiveMode === 'archived' && !repo.isArchived) continue;
      if (archiveMode === 'favorites' && !favorites[repo.fullName]) continue;
      if (archiveMode === 'notes' && !notes[repo.fullName]) continue;

      // 2. Language O(1) Set check
      if (langSet) {
        if (!langSet.has(repo.language || 'Others')) continue;
      } else if (filters.language && filters.language !== 'all') {
        if ((repo.language || 'Others') !== filters.language) continue;
      }

      // 3. Topic O(1) Set / pre-computed _hasFocusedTopic check
      if (hasTopicMulti) {
        const selectedTopics = filters.topics;
        if (matchAllTopics) {
          let allMatched = true;
          for (let j = 0; j < selectedTopics.length; j += 1) {
            const t = selectedTopics[j];
            const ok = t === otherKey ? !repo._hasFocusedTopic : repo._topicSet.has(t);
            if (!ok) {
              allMatched = false;
              break;
            }
          }
          if (!allMatched) continue;
        } else {
          let anyMatched = false;
          for (let j = 0; j < selectedTopics.length; j += 1) {
            const t = selectedTopics[j];
            const ok = t === otherKey ? !repo._hasFocusedTopic : repo._topicSet.has(t);
            if (ok) {
              anyMatched = true;
              break;
            }
          }
          if (!anyMatched) continue;
        }
      } else if (filters.topic && filters.topic !== 'all') {
        const isOtherFilter = filters.topic === otherKey;
        const ok = isOtherFilter
          ? !repo._hasFocusedTopic
          : repo._topicSet.has(filters.topic);
        if (!ok) continue;
      }

      // 4. Keyword match against pre-computed lowercase index + local note
      if (keyword) {
        const inBase = repo._baseSearchIndex.includes(keyword);
        if (!inBase) {
          const note = notes[repo.fullName];
          if (!note || !note.toLocaleLowerCase().includes(keyword)) {
            continue;
          }
        }
      }

      results.push(repo);
    }

    const comparator = this.sortStrategies[filters.sortBy] || this.sortStrategies['starred-desc'];
    results.sort(comparator);
    return results;
  }
}
