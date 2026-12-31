"""Application service backing the REST API endpoints.

Implements SRP and DIP: loads snapshots from disk with mtime-based caching,
delegates analytics to IAnalyticsCalculator, graph generation to IGraphBuilder,
and OpenAPI schema creation to OpenAPISpecBuilder.
"""

from __future__ import annotations

import json
import math
from pathlib import Path
from typing import Any, Dict, List, Optional

from app.models.repository import Repository
from app.services.analytics import AnalyticsCalculator, IAnalyticsCalculator
from app.services.discovery import IDiscoveryService, StarDiscoveryService
from app.services.graph_builder import IGraphBuilder, StarGraphBuilder
from app.services.openapi_spec import OpenAPISpecBuilder


class StarApiService:
    """Stateless-friendly query & compute facade for Star Manager REST API."""

    def __init__(
        self,
        web_root: Path,
        *,
        analytics_calculator: Optional[IAnalyticsCalculator] = None,
        graph_builder: Optional[IGraphBuilder] = None,
        discovery_service: Optional[IDiscoveryService] = None,
    ) -> None:
        self.web_root = Path(web_root).resolve()
        self.analytics_calculator = analytics_calculator or AnalyticsCalculator()
        self.graph_builder = graph_builder or StarGraphBuilder()
        self.discovery_service = discovery_service or StarDiscoveryService()
        self._cached_mtime: Optional[float] = None
        self._cached_repos: List[Repository] = []
        self._cached_meta: Dict[str, Any] = {}
        self._cached_default_graph: Optional[Dict[str, Any]] = None

    def _ensure_loaded(self) -> None:
        stars_path = self.web_root / "data" / "stars.json"
        meta_path = self.web_root / "data" / "sync-meta.json"
        if not stars_path.is_file():
            self._cached_repos = []
            self._cached_meta = {}
            self._cached_default_graph = None
            return

        mtime = stars_path.stat().st_mtime
        if self._cached_mtime == mtime and self._cached_repos:
            return

        raw_repos = json.loads(stars_path.read_text(encoding="utf-8"))
        self._cached_repos = [Repository.from_dict(item) for item in raw_repos]
        if meta_path.is_file():
            self._cached_meta = json.loads(meta_path.read_text(encoding="utf-8"))
        else:
            self._cached_meta = {}
        self._cached_default_graph = None
        self._cached_mtime = mtime

    def get_health(self) -> Dict[str, Any]:
        self._ensure_loaded()
        return {
            "status": "ok",
            "version": OpenAPISpecBuilder.API_VERSION,
            "repositoryCount": len(self._cached_repos),
            "generatedAt": self._cached_meta.get("generatedAt", ""),
        }

    def get_meta(self) -> Dict[str, Any]:
        self._ensure_loaded()
        return dict(self._cached_meta)

    def get_all_repositories(self) -> List[Dict[str, Any]]:
        self._ensure_loaded()
        return [repo.to_dict() for repo in self._cached_repos]

    def query_repositories(
        self,
        *,
        q: str = "",
        languages: Optional[List[str]] = None,
        topics: Optional[List[str]] = None,
        topic_match: str = "any",
        archive: str = "active",
        sort: str = "starred-desc",
        page: int = 1,
        page_size: int = 20,
    ) -> Dict[str, Any]:
        self._ensure_loaded()
        keyword = q.strip().lower()
        lang_set = {lang.strip() for lang in (languages or []) if lang.strip()}
        topic_list = [t.strip() for t in (topics or []) if t.strip()]
        match_all = topic_match == "all"

        filtered: List[Repository] = []
        for repo in self._cached_repos:
            if archive == "active" and repo.is_archived:
                continue
            if archive == "archived" and not repo.is_archived:
                continue
            if lang_set and (repo.language or "Others") not in lang_set:
                continue
            if topic_list:
                repo_topics = set(repo.topics)
                if match_all:
                    if not all(t in repo_topics for t in topic_list):
                        continue
                else:
                    if not any(t in repo_topics for t in topic_list):
                        continue
            if keyword:
                haystack = " ".join(
                    [
                        repo.name,
                        repo.full_name,
                        repo.description,
                        repo.language,
                        *repo.topics,
                    ]
                ).lower()
                if keyword not in haystack:
                    continue
            filtered.append(repo)

        sort_keys = {
            "stars-desc": lambda r: (-r.stars, r.full_name.lower()),
            "stars-asc": lambda r: (r.stars, r.full_name.lower()),
            "name-asc": lambda r: r.full_name.lower(),
            "created-desc": lambda r: r.created_at or "",
            "created-asc": lambda r: r.created_at or "",
            "updated-desc": lambda r: r.updated_at or "",
            "starred-desc": lambda r: r.starred_at or "",
        }
        reverse_sorts = {"created-desc", "updated-desc", "starred-desc"}
        key_fn = sort_keys.get(sort, sort_keys["starred-desc"])
        filtered.sort(key=key_fn, reverse=sort in reverse_sorts)

        safe_size = max(1, min(200, int(page_size)))
        total = len(filtered)
        total_pages = max(1, math.ceil(total / safe_size)) if total else 1
        safe_page = max(1, min(int(page), total_pages))
        start = (safe_page - 1) * safe_size
        slice_items = filtered[start : start + safe_size]

        return {
            "total": total,
            "page": safe_page,
            "pageSize": safe_size,
            "totalPages": total_pages,
            "items": [repo.to_dict() for repo in slice_items],
        }

    def get_repository_detail(self, full_name: str) -> Optional[Dict[str, Any]]:
        self._ensure_loaded()
        target_lower = full_name.lower()
        match = next(
            (repo for repo in self._cached_repos if repo.full_name.lower() == target_lower),
            None,
        )
        if match is None:
            return None

        graph = self._get_default_graph()
        node = next(
            (n for n in graph["nodes"] if n["fullName"].lower() == target_lower), None
        )
        neighbors: List[Dict[str, Any]] = []
        for edge in graph["edges"]:
            if edge["source"].lower() == target_lower:
                other = edge["target"]
            elif edge["target"].lower() == target_lower:
                other = edge["source"]
            else:
                continue
            neighbors.append(
                {
                    "fullName": other,
                    "weight": edge["weight"],
                    "sharedTopics": edge["sharedTopics"],
                    "sameOwner": edge["sameOwner"],
                    "sameLanguage": edge["sameLanguage"],
                }
            )
        neighbors.sort(key=lambda item: (-item["weight"], item["fullName"].lower()))

        return {
            "repository": match.to_dict(),
            "clusterId": node["clusterId"] if node else 0,
            "degree": node["degree"] if node else 0,
            "neighbors": neighbors,
        }

    def get_analytics(self, *, language: str = "") -> Dict[str, Any]:
        self._ensure_loaded()
        repos = self._cached_repos
        if language.strip():
            lang_target = language.strip().lower()
            repos = [r for r in repos if (r.language or "Others").lower() == lang_target]
        return self.analytics_calculator.compute(repos)

    def get_graph(
        self,
        *,
        min_weight: int = 2,
        include_same_owner: bool = True,
        include_same_language: bool = False,
        max_edges_per_node: int = 8,
        language: str = "",
    ) -> Dict[str, Any]:
        self._ensure_loaded()
        if (
            min_weight == 2
            and include_same_owner is True
            and include_same_language is False
            and max_edges_per_node == 8
            and not language.strip()
        ):
            return self._get_default_graph()

        repos = self._cached_repos
        if language.strip():
            lang_target = language.strip().lower()
            repos = [r for r in repos if (r.language or "Others").lower() == lang_target]

        return self.graph_builder.build(
            repos,
            include_shared_topics=True,
            include_same_owner=include_same_owner,
            include_same_language=include_same_language,
            min_weight=max(1, int(min_weight)),
            max_edges_per_node=max(1, min(30, int(max_edges_per_node))),
        )

    def get_discovery(self) -> Dict[str, Any]:
        self._ensure_loaded()
        return self.discovery_service.compute_discovery(self._cached_repos)

    def get_duel(self, *, seed: Optional[int] = None) -> Optional[Dict[str, Any]]:
        self._ensure_loaded()
        return self.discovery_service.generate_duel(self._cached_repos, seed=seed)

    def compare_repositories(self, full_name_a: str, full_name_b: str) -> Optional[Dict[str, Any]]:
        self._ensure_loaded()
        return self.discovery_service.compare_repositories(
            self._cached_repos, full_name_a, full_name_b
        )

    def get_openapi_spec(self, *, server_url: str = "..") -> Dict[str, Any]:
        self._ensure_loaded()
        username = str(self._cached_meta.get("username") or "Andy87877")
        return OpenAPISpecBuilder.build(
            server_url=server_url,
            username=username,
            extra_servers=[
                {
                    "url": "https://andy87877.github.io/GitHub-Star-Manager",
                    "description": "GitHub Pages 線上靜態站台",
                },
                {
                    "url": "http://127.0.0.1:8000",
                    "description": "本機開發 API 伺服器 (python main.py --serve)",
                },
            ],
        )

    def _get_default_graph(self) -> Dict[str, Any]:
        if self._cached_default_graph is None:
            self._cached_default_graph = self.graph_builder.build(self._cached_repos)
        return self._cached_default_graph
