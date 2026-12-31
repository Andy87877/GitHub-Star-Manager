"""Transport-independent API Router (MVC Controller layer for REST API).

Dispatches HTTP path & query parameters to StarApiService and returns
``(status_code, payload)`` tuples, allowing fast socket-free unit testing
as well as clean integration with any WSGI/HTTP server.
"""

from __future__ import annotations

from typing import Any, Dict, List, Optional, Tuple
from urllib.parse import unquote

from app.api.service import StarApiService


def _parse_bool(value: Optional[str], default: bool) -> bool:
    if value is None or value == "":
        return default
    lowered = value.strip().lower()
    if lowered in {"1", "true", "yes", "on"}:
        return True
    if lowered in {"0", "false", "no", "off"}:
        return False
    return default


def _parse_int(value: Optional[str], default: int) -> int:
    if value is None or value == "":
        return default
    try:
        return int(value)
    except ValueError:
        return default


def _first(query: Dict[str, List[str]], key: str, default: str = "") -> str:
    values = query.get(key)
    return values[0] if values else default


class ApiRouter:
    """Routes ``/api/*`` requests to StarApiService."""

    def __init__(self, service: StarApiService) -> None:
        self.service = service

    def dispatch(
        self, method: str, path: str, query: Optional[Dict[str, List[str]]] = None
    ) -> Optional[Tuple[int, Any]]:
        """Dispatch an API request. Returns None if the path is not an API route."""
        normalized_path = path.rstrip("/") or "/"
        if not normalized_path.startswith("/api/"):
            return None

        if method.upper() != "GET":
            return (405, {"error": f"Method {method} not allowed; read-only API.", "status": 405})

        params = query or {}

        if normalized_path in {"/api/openapi.json", "/api/v1/openapi.json"}:
            return (200, self.service.get_openapi_spec(server_url=".."))

        if normalized_path == "/api/v1/health":
            return (200, self.service.get_health())

        if normalized_path in {"/api/v1/meta", "/api/v1/meta.json"}:
            return (200, self.service.get_meta())

        if normalized_path == "/api/v1/repositories.json":
            return (200, self.service.get_all_repositories())

        if normalized_path == "/api/v1/repositories":
            lang_raw = _first(params, "language")
            topic_raw = _first(params, "topic")
            return (
                200,
                self.service.query_repositories(
                    q=_first(params, "q"),
                    languages=[x for x in lang_raw.split(",") if x.strip()] if lang_raw else None,
                    topics=[x for x in topic_raw.split(",") if x.strip()] if topic_raw else None,
                    topic_match=_first(params, "topic_match", "any"),
                    archive=_first(params, "archive", "active"),
                    sort=_first(params, "sort", "starred-desc"),
                    page=_parse_int(_first(params, "page"), 1),
                    page_size=_parse_int(_first(params, "page_size"), 20),
                ),
            )

        if normalized_path.startswith("/api/v1/repositories/"):
            slug = normalized_path[len("/api/v1/repositories/") :]
            parts = [unquote(p) for p in slug.split("/") if p]
            if len(parts) == 2:
                full_name = f"{parts[0]}/{parts[1]}"
                detail = self.service.get_repository_detail(full_name)
                if detail is None:
                    return (
                        404,
                        {"error": f"Repository '{full_name}' not found.", "status": 404},
                    )
                return (200, detail)
            return (400, {"error": "Expected /api/v1/repositories/{owner}/{name}.", "status": 400})

        if normalized_path in {"/api/v1/analytics", "/api/v1/analytics.json"}:
            return (200, self.service.get_analytics(language=_first(params, "language")))

        if normalized_path in {"/api/v1/graph", "/api/v1/graph.json"}:
            return (
                200,
                self.service.get_graph(
                    min_weight=_parse_int(_first(params, "min_weight"), 2),
                    include_same_owner=_parse_bool(_first(params, "include_same_owner"), True),
                    include_same_language=_parse_bool(
                        _first(params, "include_same_language"), False
                    ),
                    max_edges_per_node=_parse_int(_first(params, "max_edges_per_node"), 8),
                    language=_first(params, "language"),
                ),
            )

        if normalized_path in {"/api/v1/discovery", "/api/v1/discovery.json"}:
            return (200, self.service.get_discovery())

        if normalized_path == "/api/v1/duel":
            seed_raw = _first(params, "seed")
            seed_val: Optional[int] = None
            if seed_raw != "":
                try:
                    seed_val = int(seed_raw)
                except ValueError:
                    return (400, {"error": "Query parameter 'seed' must be an integer.", "status": 400})
            duel = self.service.get_duel(seed=seed_val)
            if duel is None:
                return (404, {"error": "Not enough distinct repositories for a duel.", "status": 404})
            return (200, duel)

        if normalized_path == "/api/v1/compare":
            a = _first(params, "a").strip()
            b = _first(params, "b").strip()
            if not a or not b:
                return (400, {"error": "Query parameters 'a' and 'b' are required.", "status": 400})
            if a.lower() == b.lower():
                return (400, {"error": "Cannot compare a repository with itself.", "status": 400})
            result = self.service.compare_repositories(a, b)
            if result is None:
                return (404, {"error": "One or both repositories were not found.", "status": 404})
            return (200, result)

        return (404, {"error": f"Unknown API endpoint: {normalized_path}", "status": 404})
