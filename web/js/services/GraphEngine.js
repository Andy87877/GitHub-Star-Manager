/**
 * GraphEngine (SRP, OCP)
 * Deterministic inverted-index star relationship graph builder.
 * Mirrors app/services/graph_builder.py exactly so frontend graph data
 * and backend /api/v1/graph output are 100% consistent.
 */

export class GraphEngine {
  static TOPIC_WEIGHT = 3;
  static OWNER_WEIGHT = 4;
  static LANGUAGE_WEIGHT = 1;

  constructor() {
    this._cacheKey = '';
    this._cacheValue = null;
  }

  invalidate() {
    this._cacheKey = '';
    this._cacheValue = null;
  }

  build(
    repositories,
    {
      includeSharedTopics = true,
      includeSameOwner = true,
      includeSameLanguage = false,
      minWeight = 2,
      maxEdgesPerNode = 8,
      cacheKey = ''
    } = {}
  ) {
    const fullCacheKey = cacheKey
      ? `${cacheKey}|${includeSharedTopics}|${includeSameOwner}|${includeSameLanguage}|${minWeight}|${maxEdgesPerNode}`
      : '';
    if (fullCacheKey && this._cacheKey === fullCacheKey && this._cacheValue) {
      return this._cacheValue;
    }

    const uniqueRepos = [];
    const seen = new Set();
    for (let i = 0; i < repositories.length; i += 1) {
      const repo = repositories[i];
      if (repo.fullName && !seen.has(repo.fullName)) {
        seen.add(repo.fullName);
        uniqueRepos.push(repo);
      }
    }

    const n = uniqueRepos.length;
    if (n === 0) {
      const empty = {
        nodes: [],
        edges: [],
        clusters: [],
        metrics: {
          nodeCount: 0,
          edgeCount: 0,
          clusterCount: 0,
          totalComponentCount: 0,
          isolatedNodeCount: 0,
          averageDegree: 0,
          density: 0,
          topHubs: []
        }
      };
      if (fullCacheKey) {
        this._cacheKey = fullCacheKey;
        this._cacheValue = empty;
      }
      return empty;
    }

    const topicBuckets = new Map();
    const ownerBuckets = new Map();
    const langBuckets = new Map();

    for (let i = 0; i < n; i += 1) {
      const repo = uniqueRepos[i];
      if (includeSharedTopics && Array.isArray(repo.topics)) {
        const uniqTopics = new Set(repo.topics);
        uniqTopics.forEach(topic => {
          if (!topic) return;
          let list = topicBuckets.get(topic);
          if (!list) {
            list = [];
            topicBuckets.set(topic, list);
          }
          list.push(i);
        });
      }
      if (includeSameOwner && repo.owner) {
        const key = repo.owner.toLowerCase();
        let list = ownerBuckets.get(key);
        if (!list) {
          list = [];
          ownerBuckets.set(key, list);
        }
        list.push(i);
      }
      if (includeSameLanguage && repo.language && repo.language !== 'Others') {
        let list = langBuckets.get(repo.language);
        if (!list) {
          list = [];
          langBuckets.set(repo.language, list);
        }
        list.push(i);
      }
    }

    const pairMap = new Map();
    const getOrCreatePair = (u, v) => {
      const a = u < v ? u : v;
      const b = u < v ? v : u;
      const key = `${a}:${b}`;
      let entry = pairMap.get(key);
      if (!entry) {
        entry = { u: a, v: b, sharedTopics: [], sameOwner: false, sameLanguage: false };
        pairMap.set(key, entry);
      }
      return entry;
    };

    if (includeSharedTopics) {
      topicBuckets.forEach((indices, topic) => {
        if (indices.length < 2) return;
        if (indices.length <= 80) {
          for (let a = 0; a < indices.length; a += 1) {
            for (let b = a + 1; b < indices.length; b += 1) {
              getOrCreatePair(indices[a], indices[b]).sharedTopics.push(topic);
            }
          }
        } else {
          const ordered = [...indices].sort(
            (i1, i2) =>
              uniqueRepos[i2].stars - uniqueRepos[i1].stars ||
              uniqueRepos[i1].fullName.localeCompare(uniqueRepos[i2].fullName)
          );
          const windowSize = Math.max(6, Math.min((maxEdgesPerNode || 8) + 2, 12));
          for (let pos = 0; pos < ordered.length; pos += 1) {
            for (let off = 1; off <= windowSize && pos + off < ordered.length; off += 1) {
              getOrCreatePair(ordered[pos], ordered[pos + off]).sharedTopics.push(topic);
            }
          }
        }
      });
    }

    if (includeSameOwner) {
      ownerBuckets.forEach(indices => {
        if (indices.length < 2) return;
        if (indices.length <= 80) {
          for (let a = 0; a < indices.length; a += 1) {
            for (let b = a + 1; b < indices.length; b += 1) {
              getOrCreatePair(indices[a], indices[b]).sameOwner = true;
            }
          }
        } else {
          const ordered = [...indices].sort(
            (i1, i2) =>
              uniqueRepos[i2].stars - uniqueRepos[i1].stars ||
              uniqueRepos[i1].fullName.localeCompare(uniqueRepos[i2].fullName)
          );
          const windowSize = Math.max(6, Math.min((maxEdgesPerNode || 8) + 2, 12));
          for (let pos = 0; pos < ordered.length; pos += 1) {
            for (let off = 1; off <= windowSize && pos + off < ordered.length; off += 1) {
              getOrCreatePair(ordered[pos], ordered[pos + off]).sameOwner = true;
            }
          }
        }
      });
    }

    if (includeSameLanguage) {
      langBuckets.forEach(indices => {
        if (indices.length < 2) return;
        if (indices.length <= 120) {
          for (let a = 0; a < indices.length; a += 1) {
            for (let b = a + 1; b < indices.length; b += 1) {
              getOrCreatePair(indices[a], indices[b]).sameLanguage = true;
            }
          }
        } else {
          const ordered = [...indices].sort(
            (i1, i2) =>
              uniqueRepos[i2].stars - uniqueRepos[i1].stars ||
              uniqueRepos[i1].fullName.localeCompare(uniqueRepos[i2].fullName)
          );
          const windowSize = Math.max(3, Math.min(maxEdgesPerNode || 6, 8));
          for (let pos = 0; pos < ordered.length; pos += 1) {
            for (let off = 1; off <= windowSize && pos + off < ordered.length; off += 1) {
              getOrCreatePair(ordered[pos], ordered[pos + off]).sameLanguage = true;
            }
          }
        }
      });
    }

    const candidates = new Map();
    pairMap.forEach((entry, key) => {
      entry.sharedTopics.sort();
      const weight =
        entry.sharedTopics.length * GraphEngine.TOPIC_WEIGHT +
        (entry.sameOwner ? GraphEngine.OWNER_WEIGHT : 0) +
        (entry.sameLanguage ? GraphEngine.LANGUAGE_WEIGHT : 0);
      if (weight < minWeight) return;
      const reasons = [];
      if (entry.sharedTopics.length) reasons.push('shared_topics');
      if (entry.sameOwner) reasons.push('same_owner');
      if (entry.sameLanguage) reasons.push('same_language');
      candidates.set(key, { ...entry, weight, reasons });
    });

    let selectedKeys;
    if (maxEdgesPerNode > 0) {
      const perNode = new Map();
      candidates.forEach((edge, key) => {
        if (!perNode.has(edge.u)) perNode.set(edge.u, []);
        if (!perNode.has(edge.v)) perNode.set(edge.v, []);
        perNode.get(edge.u).push({ key, weight: edge.weight, topics: edge.sharedTopics.length, other: uniqueRepos[edge.v].fullName });
        perNode.get(edge.v).push({ key, weight: edge.weight, topics: edge.sharedTopics.length, other: uniqueRepos[edge.u].fullName });
      });
      selectedKeys = new Set();
      perNode.forEach(list => {
        list.sort(
          (a, b) =>
            b.weight - a.weight ||
            b.topics - a.topics ||
            a.other.localeCompare(b.other)
        );
        const cap = Math.min(maxEdgesPerNode, list.length);
        for (let i = 0; i < cap; i += 1) {
          selectedKeys.add(list[i].key);
        }
      });
    } else {
      selectedKeys = new Set(candidates.keys());
    }

    const adjacency = Array.from({ length: n }, () => []);
    const weightedDegree = new Array(n).fill(0);
    const orderedKeys = Array.from(selectedKeys).sort((k1, k2) => {
      const e1 = candidates.get(k1);
      const e2 = candidates.get(k2);
      return (
        e2.weight - e1.weight ||
        uniqueRepos[e1.u].fullName.localeCompare(uniqueRepos[e2.u].fullName) ||
        uniqueRepos[e1.v].fullName.localeCompare(uniqueRepos[e2.v].fullName)
      );
    });

    const edges = [];
    for (let i = 0; i < orderedKeys.length; i += 1) {
      const edge = candidates.get(orderedKeys[i]);
      adjacency[edge.u].push(edge.v);
      adjacency[edge.v].push(edge.u);
      weightedDegree[edge.u] += edge.weight;
      weightedDegree[edge.v] += edge.weight;
      edges.push({
        source: uniqueRepos[edge.u].fullName,
        target: uniqueRepos[edge.v].fullName,
        sourceIdx: edge.u,
        targetIdx: edge.v,
        weight: edge.weight,
        sharedTopics: edge.sharedTopics,
        sameOwner: edge.sameOwner,
        sameLanguage: edge.sameLanguage,
        reasons: edge.reasons
      });
    }

    // BFS connected component detection
    const visited = new Uint8Array(n);
    const components = [];
    for (let i = 0; i < n; i += 1) {
      if (visited[i]) continue;
      const comp = [];
      const queue = [i];
      visited[i] = 1;
      for (let head = 0; head < queue.length; head += 1) {
        const curr = queue[head];
        comp.push(curr);
        const neighbors = adjacency[curr];
        for (let k = 0; k < neighbors.length; k += 1) {
          const nxt = neighbors[k];
          if (!visited[nxt]) {
            visited[nxt] = 1;
            queue.push(nxt);
          }
        }
      }
      components.push(comp);
    }

    components.sort((a, b) => {
      if (b.length !== a.length) return b.length - a.length;
      const minA = a.reduce((m, idx) => (uniqueRepos[idx].fullName < m ? uniqueRepos[idx].fullName : m), uniqueRepos[a[0]].fullName);
      const minB = b.reduce((m, idx) => (uniqueRepos[idx].fullName < m ? uniqueRepos[idx].fullName : m), uniqueRepos[b[0]].fullName);
      return minA.localeCompare(minB);
    });

    const nodeClusterId = new Int32Array(n);
    const clusters = [];
    for (let cid = 0; cid < components.length; cid += 1) {
      const comp = components[cid];
      for (let i = 0; i < comp.length; i += 1) {
        nodeClusterId[comp[i]] = cid;
      }
      if (comp.length >= 2) {
        const langCount = new Map();
        const topicCount = new Map();
        for (let i = 0; i < comp.length; i += 1) {
          const repo = uniqueRepos[comp[i]];
          const lang = repo.language || 'Others';
          langCount.set(lang, (langCount.get(lang) || 0) + 1);
          for (let j = 0; j < repo.topics.length; j += 1) {
            const t = repo.topics[j];
            topicCount.set(t, (topicCount.get(t) || 0) + 1);
          }
        }
        const dominantLanguage = Array.from(langCount.entries()).sort(
          (a, b) => b[1] - a[1] || a[0].localeCompare(b[0])
        )[0][0];
        const topTopics = Array.from(topicCount.entries())
          .sort((a, b) => b[1] - a[1] || a[0].localeCompare(b[0]))
          .slice(0, 3)
          .map(([t]) => t);
        const topMembers = [...comp]
          .sort((i1, i2) => adjacency[i2].length - adjacency[i1].length || uniqueRepos[i2].stars - uniqueRepos[i1].stars)
          .slice(0, 4)
          .map(idx => uniqueRepos[idx].fullName);
        clusters.push({
          clusterId: cid,
          size: comp.length,
          dominantLanguage,
          topTopics,
          sampleRepos: topMembers
        });
      }
    }

    const nodes = uniqueRepos.map((repo, idx) => ({
      id: repo.fullName,
      index: idx,
      name: repo.name,
      owner: repo.owner,
      fullName: repo.fullName,
      url: repo.url,
      description: repo.description,
      language: repo.language || 'Others',
      topics: repo.topics,
      stars: repo.stars,
      forks: repo.forks,
      isArchived: repo.isArchived,
      createdAt: repo.createdAt,
      starredAt: repo.starredAt,
      updatedAt: repo.updatedAt,
      degree: adjacency[idx].length,
      weightedDegree: weightedDegree[idx],
      clusterId: nodeClusterId[idx]
    }));

    const edgeCount = edges.length;
    const isolatedNodeCount = nodes.filter(node => node.degree === 0).length;
    const averageDegree = n ? Number(((2 * edgeCount) / n).toFixed(2)) : 0;
    const density = n > 1 ? Number(((2 * edgeCount) / (n * (n - 1))).toFixed(4)) : 0;
    const topHubs = nodes
      .filter(node => node.degree > 0)
      .sort(
        (a, b) =>
          b.degree - a.degree ||
          b.weightedDegree - a.weightedDegree ||
          b.stars - a.stars ||
          a.fullName.localeCompare(b.fullName)
      )
      .slice(0, 10)
      .map(node => ({
        id: node.id,
        fullName: node.fullName,
        language: node.language,
        stars: node.stars,
        degree: node.degree,
        weightedDegree: node.weightedDegree,
        clusterId: node.clusterId
      }));

    const result = {
      nodes,
      edges,
      clusters,
      metrics: {
        nodeCount: n,
        edgeCount,
        clusterCount: clusters.length,
        totalComponentCount: components.length,
        isolatedNodeCount,
        averageDegree,
        density,
        topHubs
      }
    };

    if (fullCacheKey) {
      this._cacheKey = fullCacheKey;
      this._cacheValue = result;
    }
    return result;
  }
}
