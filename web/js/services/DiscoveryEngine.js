/**
 * DiscoveryEngine (SRP, OCP)
 * Deterministic frontend mirror of app/services/discovery.py:
 * computes 6 curated real-data trails, 6-axis tech radar, deterministic daily pick,
 * and fair (non-tied) Star Higher-or-Lower duels.
 */

const RADAR_AXES = [
  {
    key: 'ai_llm',
    label: 'AI / LLM',
    languages: new Set(),
    topics: new Set([
      'ai', 'llm', 'openai', 'mcp', 'ai-agents', 'claude-code', 'agent',
      'agents', 'chatgpt', 'machine-learning', 'deep-learning', 'rag', 'copilot',
      'agent-skills', 'prompt', 'prompts'
    ]),
    keywords: ['llm', 'agent', 'openai', 'claude', 'copilot', 'gpt', 'mcp']
  },
  {
    key: 'web_frontend',
    label: 'Web / 前端',
    languages: new Set(['TypeScript', 'JavaScript', 'Vue', 'HTML', 'CSS', 'Astro', 'Svelte']),
    topics: new Set(['react', 'vue', 'frontend', 'nextjs', 'web', 'tailwindcss', 'css', 'html', 'nodejs']),
    keywords: []
  },
  {
    key: 'backend_cli',
    label: '後端 / 工具 / CLI',
    languages: new Set(['Python', 'Go', 'Java', 'PHP', 'C#']),
    topics: new Set(['api', 'cli', 'backend', 'server', 'docker', 'fastapi', 'automation', 'devtools', 'database']),
    keywords: []
  },
  {
    key: 'systems_hw',
    label: '系統 / 硬體 / 嵌入式',
    languages: new Set(['C', 'C++', 'Rust', 'Verilog', 'Cuda', 'CMake', 'Shell', 'PowerShell', 'Batchfile', 'Lua']),
    topics: new Set(['embedded', 'fpga', 'riscv', 'hardware', 'verilog', 'cuda', 'robot', 'robotics', 'systems', 'linux', 'kernel']),
    keywords: ['verilog', 'fpga', 'robot', 'kernel', 'cuda']
  },
  {
    key: 'mobile_cross',
    label: '行動 / 跨平台',
    languages: new Set(['Dart', 'Kotlin']),
    topics: new Set(['android', 'flutter', 'ios', 'mobile', 'react-native']),
    keywords: ['android', 'flutter']
  },
  {
    key: 'knowledge_docs',
    label: '知識庫 / 教學 / 文件',
    languages: new Set(['Markdown', 'MDX', 'Lean', 'Jupyter Notebook']),
    topics: new Set(['awesome', 'awesome-list', 'tutorial', 'documentation', 'education', 'learning', 'roadmap', 'interview', 'book']),
    keywords: ['awesome', 'tutorial', 'guide', 'roadmap']
  }
];

const AI_TOPICS = new Set(['ai', 'llm', 'openai', 'mcp', 'ai-agents', 'claude-code', 'agent', 'agent-skills']);
const SYSTEMS_LANGUAGES = new Set(['C', 'C++', 'Rust', 'Verilog', 'Cuda', 'CMake', 'Shell', 'PowerShell', 'Batchfile']);
const LOCAL_MARKERS = ['exptechtw', 'ntut-npc', 'taiwan', 'trem', 'earthquake-early-warning', 'frc8725', 'neo-tat', 'goodjack', 'chingyen06'];

function matchesAxis(repo, axis) {
  if (axis.languages.has(repo.language || 'Others')) return true;
  for (let i = 0; i < repo.topics.length; i += 1) {
    if (axis.topics.has(repo.topics[i].toLowerCase())) return true;
  }
  if (axis.keywords.length) {
    const hay = `${repo.fullName} ${repo.description}`.toLowerCase();
    for (let i = 0; i < axis.keywords.length; i += 1) {
      if (hay.includes(axis.keywords[i])) return true;
    }
  }
  return false;
}

function isLocalTaiwanRepo(repo) {
  const hay = `${repo.owner} ${repo.fullName} ${repo.description} ${repo.topics.join(' ')}`.toLowerCase();
  return LOCAL_MARKERS.some(marker => hay.includes(marker));
}

function hashDateString(str) {
  let hash = 2166136261;
  for (let i = 0; i < str.length; i += 1) {
    hash ^= str.charCodeAt(i);
    hash = Math.imul(hash, 16777619);
  }
  return hash >>> 0;
}

export class DiscoveryEngine {
  constructor() {
    this._cacheKey = '';
    this._cacheValue = null;
  }

  invalidate() {
    this._cacheKey = '';
    this._cacheValue = null;
  }

  compute(repositories, { versionKey = '', referenceNow = Date.now() } = {}) {
    if (versionKey && this._cacheKey === versionKey && this._cacheValue) {
      return this._cacheValue;
    }

    const total = repositories.length;
    const dateStr = new Date(referenceNow).toISOString().slice(0, 10);
    if (!total) {
      return { date: dateStr, totalCount: 0, dailyPick: null, radar: [], trails: [] };
    }

    const activeRepos = repositories.filter(r => !r.isArchived);
    const pool = (activeRepos.length ? activeRepos : repositories)
      .slice()
      .sort((a, b) => a.fullName.toLowerCase().localeCompare(b.fullName.toLowerCase()));
    const dailyPick = pool[hashDateString(dateStr) % pool.length];

    // 6-Axis Tech Radar
    const axisMatches = RADAR_AXES.map(axis => {
      const matched = repositories.filter(repo => matchesAxis(repo, axis));
      return { axis, matched };
    });
    const maxCount = Math.max(1, ...axisMatches.map(x => x.matched.length));
    const radar = axisMatches.map(({ axis, matched }) => ({
      key: axis.key,
      label: axis.label,
      count: matched.length,
      percentage: Number(((matched.length / total) * 100).toFixed(1)),
      score: Math.round((matched.length / maxCount) * 100),
      fullNames: matched.map(r => r.fullName)
    }));

    // 6 Real Curated Discovery Trails
    const DAY_MS = 86_400_000;
    const withinDays = (ts, maxDays) => {
      if (!ts || Number.isNaN(ts)) return false;
      const diff = (referenceNow - ts) / DAY_MS;
      return diff >= 0 && diff <= maxDays;
    };

    const sortStarsDesc = (a, b) => b.stars - a.stars || a.fullName.localeCompare(b.fullName);
    const hiddenGems = activeRepos
      .filter(r => r.stars >= 10 && r.stars < 1000 && withinDays(r._updatedTs || Date.parse(r.updatedAt || ''), 180))
      .sort(sortStarsDesc);
    const hallOfFame = activeRepos.filter(r => r.stars >= 50000).sort(sortStarsDesc);
    const aiTooling = activeRepos
      .filter(r => r.topics.some(t => AI_TOPICS.has(t.toLowerCase())))
      .sort(sortStarsDesc);
    const systemsHardware = activeRepos
      .filter(r => SYSTEMS_LANGUAGES.has(r.language || 'Others'))
      .sort(sortStarsDesc);
    const localTaiwan = repositories.filter(isLocalTaiwanRepo).sort(sortStarsDesc);
    const freshFinds = activeRepos
      .filter(r => withinDays(r._starredTs || Date.parse(r.starredAt || ''), 45))
      .sort((a, b) => (b._starredTs || 0) - (a._starredTs || 0));

    const trails = [
      { id: 'hidden_gems', title: '低調實用寶藏', description: '10–999 Stars 且近半年持續維護的活躍工具', items: hiddenGems },
      { id: 'hall_of_fame', title: '高星經典專案', description: '50,000 Stars 以上的重量級開源代表', items: hallOfFame },
      { id: 'ai_tooling', title: 'AI Agent 與工具鏈', description: '涵蓋 AI、LLM、MCP、OpenAI 與 Claude Code 生態', items: aiTooling },
      { id: 'systems_hardware', title: '系統與硬體底層', description: 'C / C++ / Rust / Verilog / CUDA / Shell 等硬派專案', items: systemsHardware },
      { id: 'local_taiwan', title: '台灣與校園開源足跡', description: '地震防災、校園社群與在地開發者專案', items: localTaiwan },
      { id: 'fresh_finds', title: '近期新收錄', description: '最近 45 天內加入收藏的新發現', items: freshFinds }
    ].map(trail => ({
      id: trail.id,
      title: trail.title,
      description: trail.description,
      count: trail.items.length,
      fullNames: trail.items.map(r => r.fullName),
      preview: trail.items.slice(0, 3)
    }));

    const result = {
      date: dateStr,
      totalCount: total,
      dailyPick,
      radar,
      trails
    };

    if (versionKey) {
      this._cacheKey = versionKey;
      this._cacheValue = result;
    }
    return result;
  }

  pickDuelPair(repositories) {
    if (repositories.length < 2) return null;
    for (let attempt = 0; attempt < 30; attempt += 1) {
      const i = Math.floor(Math.random() * repositories.length);
      let j = Math.floor(Math.random() * (repositories.length - 1));
      if (j >= i) j += 1;
      const left = repositories[i];
      const right = repositories[j];
      if (left.stars !== right.stars) {
        return {
          left,
          right,
          winnerFullName: left.stars > right.stars ? left.fullName : right.fullName,
          starDiff: Math.abs(left.stars - right.stars)
        };
      }
    }
    return null;
  }
}
