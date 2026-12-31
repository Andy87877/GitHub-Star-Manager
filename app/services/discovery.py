"""Interactive discovery, tech radar, star duel, and repository comparison service.

All trails, radar scores, daily picks, duels, and comparisons are strictly derived
from real repository metadata with deterministic, mathematically verifiable rules.
Implements SRP, OCP, and DIP via ``IDiscoveryService``.
"""

from __future__ import annotations

from abc import ABC, abstractmethod
from datetime import datetime, timezone
import hashlib
import random
from typing import Any, Dict, List, Optional

from app.models.repository import Repository
from app.services.analytics import _parse_iso_datetime
from app.services.graph_builder import StarGraphBuilder


RADAR_AXES: List[Dict[str, Any]] = [
    {
        "key": "ai_llm",
        "label": "AI / LLM",
        "languages": set(),
        "topics": {
            "ai", "llm", "openai", "mcp", "ai-agents", "claude-code", "agent",
            "agents", "chatgpt", "machine-learning", "deep-learning", "rag", "copilot",
            "agent-skills", "prompt", "prompts",
        },
        "keywords": ("llm", "agent", "openai", "claude", "copilot", "gpt", "mcp"),
    },
    {
        "key": "web_frontend",
        "label": "Web / 前端",
        "languages": {"TypeScript", "JavaScript", "Vue", "HTML", "CSS", "Astro", "Svelte"},
        "topics": {"react", "vue", "frontend", "nextjs", "web", "tailwindcss", "css", "html", "nodejs"},
        "keywords": (),
    },
    {
        "key": "backend_cli",
        "label": "後端 / 工具 / CLI",
        "languages": {"Python", "Go", "Java", "PHP", "C#"},
        "topics": {"api", "cli", "backend", "server", "docker", "fastapi", "automation", "devtools", "database"},
        "keywords": (),
    },
    {
        "key": "systems_hw",
        "label": "系統 / 硬體 / 嵌入式",
        "languages": {"C", "C++", "Rust", "Verilog", "Cuda", "CMake", "Shell", "PowerShell", "Batchfile", "Lua"},
        "topics": {"embedded", "fpga", "riscv", "hardware", "verilog", "cuda", "robot", "robotics", "systems", "linux", "kernel"},
        "keywords": ("verilog", "fpga", "robot", "kernel", "cuda"),
    },
    {
        "key": "mobile_cross",
        "label": "行動 / 跨平台",
        "languages": {"Dart", "Kotlin"},
        "topics": {"android", "flutter", "ios", "mobile", "react-native"},
        "keywords": ("android", "flutter"),
    },
    {
        "key": "knowledge_docs",
        "label": "知識庫 / 教學 / 文件",
        "languages": {"Markdown", "MDX", "Lean", "Jupyter Notebook"},
        "topics": {"awesome", "awesome-list", "tutorial", "documentation", "education", "learning", "roadmap", "interview", "book"},
        "keywords": ("awesome", "tutorial", "guide", "roadmap"),
    },
]

AI_TOPICS = {"ai", "llm", "openai", "mcp", "ai-agents", "claude-code", "agent", "agent-skills"}
SYSTEMS_LANGUAGES = {"C", "C++", "Rust", "Verilog", "Cuda", "CMake", "Shell", "PowerShell", "Batchfile"}
LOCAL_MARKERS = ("exptechtw", "ntut-npc", "taiwan", "trem", "earthquake-early-warning", "frc8725", "neo-tat", "goodjack", "chingyen06")


def _matches_radar_axis(repo: Repository, axis: Dict[str, Any]) -> bool:
    if (repo.language or "Others") in axis["languages"]:
        return True
    repo_topics = {t.lower() for t in repo.topics}
    if repo_topics & axis["topics"]:
        return True
    if axis["keywords"]:
        hay = f"{repo.full_name} {repo.description}".lower()
        if any(kw in hay for kw in axis["keywords"]):
            return True
    return False


def _is_local_taiwan_repo(repo: Repository) -> bool:
    hay = f"{repo.owner} {repo.full_name} {repo.description} {' '.join(repo.topics)}".lower()
    return any(marker in hay for marker in LOCAL_MARKERS)


class IDiscoveryService(ABC):
    """Abstract interface for curated discovery trails, radar, duel, and comparison."""

    @abstractmethod
    def compute_discovery(
        self,
        repositories: List[Repository],
        reference_time: Optional[datetime] = None,
    ) -> Dict[str, Any]:
        """Compute curated trails, 6-axis tech radar, and deterministic daily pick."""

    @abstractmethod
    def generate_duel(
        self,
        repositories: List[Repository],
        *,
        seed: Optional[int] = None,
    ) -> Optional[Dict[str, Any]]:
        """Generate a fair star-count duel pair with strictly distinct star counts."""

    @abstractmethod
    def compare_repositories(
        self,
        repositories: List[Repository],
        full_name_a: str,
        full_name_b: str,
    ) -> Optional[Dict[str, Any]]:
        """Compare two repositories side-by-side on real metadata and graph weight."""


class StarDiscoveryService(IDiscoveryService):
    """Deterministic discovery engine backed strictly by real repository data."""

    def compute_discovery(
        self,
        repositories: List[Repository],
        reference_time: Optional[datetime] = None,
    ) -> Dict[str, Any]:
        ref_dt = reference_time or datetime.now(timezone.utc)
        if ref_dt.tzinfo is None:
            ref_dt = ref_dt.replace(tzinfo=timezone.utc)
        date_str = ref_dt.strftime("%Y-%m-%d")

        if not repositories:
            return {
                "date": date_str,
                "totalCount": 0,
                "dailyPick": None,
                "radar": [
                    {"key": a["key"], "label": a["label"], "count": 0, "percentage": 0.0, "score": 0}
                    for a in RADAR_AXES
                ],
                "trails": [],
            }

        total = len(repositories)
        active_repos = [r for r in repositories if not r.is_archived]

        # 1. Deterministic Daily Featured Pick (seeded by YYYY-MM-DD)
        pool = active_repos or repositories
        ordered_pool = sorted(pool, key=lambda r: r.full_name.lower())
        digest = int(hashlib.sha256(date_str.encode("utf-8")).hexdigest(), 16)
        pick_repo = ordered_pool[digest % len(ordered_pool)]
        daily_pick = {
            "date": date_str,
            "repository": pick_repo.to_dict(),
        }

        # 2. 6-Axis Tech Radar (exact count, % of total, and normalized 0-100 polygon score)
        axis_matches: List[tuple[Dict[str, Any], List[Repository]]] = []
        for axis in RADAR_AXES:
            matched = [r for r in repositories if _matches_radar_axis(r, axis)]
            axis_matches.append((axis, matched))
        max_axis_count = max(1, *(len(m) for _, m in axis_matches))

        radar = []
        for axis, matched in axis_matches:
            cnt = len(matched)
            radar.append(
                {
                    "key": axis["key"],
                    "label": axis["label"],
                    "count": cnt,
                    "percentage": round((cnt / total) * 100.0, 1),
                    "score": round((cnt / max_axis_count) * 100),
                    "topRepos": [
                        r.full_name for r in sorted(matched, key=lambda r: (-r.stars, r.full_name))[:4]
                    ],
                }
            )

        # 3. Curated Discovery Trails (100% real filters over actual repositories)
        def within_days(ts: str, max_days: float) -> bool:
            dt = _parse_iso_datetime(ts)
            if dt is None:
                return False
            return 0.0 <= (ref_dt - dt).total_seconds() / 86400.0 <= max_days

        hidden_gems = sorted(
            [
                r
                for r in active_repos
                if 10 <= r.stars < 1000 and within_days(r.updated_at, 180.0)
            ],
            key=lambda r: (-r.stars, r.full_name),
        )
        hall_of_fame = sorted(
            [r for r in active_repos if r.stars >= 50000],
            key=lambda r: (-r.stars, r.full_name),
        )
        fresh_finds = sorted(
            [r for r in active_repos if within_days(r.starred_at, 45.0)],
            key=lambda r: (r.starred_at or "", r.full_name),
            reverse=True,
        )
        local_taiwan = sorted(
            [r for r in repositories if _is_local_taiwan_repo(r)],
            key=lambda r: (-r.stars, r.full_name),
        )
        ai_tooling = sorted(
            [r for r in active_repos if set(t.lower() for t in r.topics) & AI_TOPICS],
            key=lambda r: (-r.stars, r.full_name),
        )
        systems_hardware = sorted(
            [r for r in active_repos if (r.language or "Others") in SYSTEMS_LANGUAGES],
            key=lambda r: (-r.stars, r.full_name),
        )

        trail_specs = [
            (
                "hidden_gems",
                "低調實用寶藏",
                "10–999 Stars 且近半年持續維護的活躍工具",
                hidden_gems,
            ),
            (
                "hall_of_fame",
                "高星經典專案",
                "50,000 Stars 以上的重量級開源代表",
                hall_of_fame,
            ),
            (
                "ai_tooling",
                "AI Agent 與工具鏈",
                "涵蓋 AI、LLM、MCP、OpenAI 與 Claude Code 生態",
                ai_tooling,
            ),
            (
                "systems_hardware",
                "系統與硬體底層",
                "C / C++ / Rust / Verilog / CUDA / Shell 等硬派專案",
                systems_hardware,
            ),
            (
                "local_taiwan",
                "台灣與校園開源足跡",
                "地震防災、校園社群與在地開發者專案",
                local_taiwan,
            ),
            (
                "fresh_finds",
                "近期新收錄",
                "最近 45 天內加入收藏的新發現",
                fresh_finds,
            ),
        ]

        trails = [
            {
                "id": trail_id,
                "title": title,
                "description": desc,
                "count": len(items),
                "repositories": [r.full_name for r in items],
                "preview": [
                    {
                        "fullName": r.full_name,
                        "url": r.url,
                        "language": r.language or "Others",
                        "stars": r.stars,
                        "description": r.description,
                    }
                    for r in items[:4]
                ],
            }
            for trail_id, title, desc, items in trail_specs
        ]

        return {
            "date": date_str,
            "totalCount": total,
            "dailyPick": daily_pick,
            "radar": radar,
            "trails": trails,
        }

    def generate_duel(
        self,
        repositories: List[Repository],
        *,
        seed: Optional[int] = None,
    ) -> Optional[Dict[str, Any]]:
        candidates = [r for r in repositories if r.full_name and r.stars >= 0]
        if len(candidates) < 2:
            return None

        ordered = sorted(candidates, key=lambda r: r.full_name.lower())
        rng = random.Random(seed) if seed is not None else random.SystemRandom()

        for _ in range(30):
            left, right = rng.sample(ordered, 2)
            if left.stars != right.stars:
                winner = left if left.stars > right.stars else right
                return {
                    "left": left.to_dict(),
                    "right": right.to_dict(),
                    "winnerFullName": winner.full_name,
                    "starDiff": abs(left.stars - right.stars),
                }

        # Fallback deterministic scan if random picks collided
        for i in range(len(ordered)):
            for j in range(i + 1, len(ordered)):
                if ordered[i].stars != ordered[j].stars:
                    left, right = ordered[i], ordered[j]
                    winner = left if left.stars > right.stars else right
                    return {
                        "left": left.to_dict(),
                        "right": right.to_dict(),
                        "winnerFullName": winner.full_name,
                        "starDiff": abs(left.stars - right.stars),
                    }
        return None

    def compare_repositories(
        self,
        repositories: List[Repository],
        full_name_a: str,
        full_name_b: str,
    ) -> Optional[Dict[str, Any]]:
        lookup = {r.full_name.lower(): r for r in repositories}
        repo_a = lookup.get(full_name_a.strip().lower())
        repo_b = lookup.get(full_name_b.strip().lower())
        if repo_a is None or repo_b is None:
            return None

        shared_topics = sorted(set(repo_a.topics) & set(repo_b.topics))
        same_owner = bool(
            repo_a.owner and repo_b.owner and repo_a.owner.lower() == repo_b.owner.lower()
        )
        same_language = bool(
            repo_a.language
            and repo_b.language
            and repo_a.language != "Others"
            and repo_a.language == repo_b.language
        )
        direct_weight = (
            len(shared_topics) * StarGraphBuilder.TOPIC_WEIGHT
            + (StarGraphBuilder.OWNER_WEIGHT if same_owner else 0)
            + (StarGraphBuilder.LANGUAGE_WEIGHT if same_language else 0)
        )

        dt_a = _parse_iso_datetime(repo_a.created_at)
        dt_b = _parse_iso_datetime(repo_b.created_at)
        age_diff_days: Optional[int] = None
        if dt_a and dt_b:
            age_diff_days = abs(round((dt_a - dt_b).total_seconds() / 86400.0))

        min_stars = min(repo_a.stars, repo_b.stars)
        max_stars = max(repo_a.stars, repo_b.stars)
        stars_ratio = round(max_stars / min_stars, 2) if min_stars > 0 else None

        return {
            "left": repo_a.to_dict(),
            "right": repo_b.to_dict(),
            "comparison": {
                "starsDiff": repo_a.stars - repo_b.stars,
                "forksDiff": repo_a.forks - repo_b.forks,
                "starsRatio": stars_ratio,
                "ageDiffDays": age_diff_days,
                "sharedTopics": shared_topics,
                "sameLanguage": same_language,
                "sameOwner": same_owner,
                "directRelationWeight": direct_weight,
            },
        }
