"""Unit & integration tests for OpenAPISpecBuilder, ApiRouter, StarApiService, and HTTP server."""

from __future__ import annotations

import json
from pathlib import Path
import threading
import unittest
from urllib.request import urlopen

from app.api.router import ApiRouter
from app.api.server import create_api_server
from app.api.service import StarApiService
from app.services.openapi_spec import OpenAPISpecBuilder

PROJECT_ROOT = Path(__file__).resolve().parents[2]
WEB_ROOT = PROJECT_ROOT / "web"


class TestSwaggerApiAndOpenAPI(unittest.TestCase):
    def setUp(self) -> None:
        self.service = StarApiService(WEB_ROOT)
        self.router = ApiRouter(self.service)
        self.raw_stars = json.loads(
            (WEB_ROOT / "data" / "stars.json").read_text(encoding="utf-8")
        )

    def test_openapi_spec_is_valid_3_1_document(self) -> None:
        spec = OpenAPISpecBuilder.build(server_url="..", username="Andy87877")
        self.assertEqual(spec["openapi"], "3.1.0")
        self.assertIn("paths", spec)
        self.assertIn("components", spec)
        for required_path in (
            "/api/v1/repositories.json",
            "/api/v1/analytics.json",
            "/api/v1/graph.json",
            "/api/v1/meta.json",
            "/api/v1/health",
            "/api/v1/repositories",
            "/api/v1/repositories/{owner}/{name}",
            "/api/v1/analytics",
            "/api/v1/graph",
        ):
            self.assertIn(required_path, spec["paths"])

    def test_router_health_meta_and_method_guard(self) -> None:
        status, health = self.router.dispatch("GET", "/api/v1/health")
        self.assertEqual(status, 200)
        self.assertEqual(health["status"], "ok")
        self.assertEqual(health["repositoryCount"], len(self.raw_stars))

        status, meta = self.router.dispatch("GET", "/api/v1/meta")
        self.assertEqual(status, 200)
        self.assertEqual(meta["username"], "Andy87877")

        status, err = self.router.dispatch("POST", "/api/v1/health")
        self.assertEqual(status, 405)
        self.assertEqual(err["status"], 405)

        status, missing = self.router.dispatch("GET", "/api/v1/does-not-exist")
        self.assertEqual(status, 404)
        self.assertEqual(missing["status"], 404)

    def test_router_repositories_filtering_sorting_and_detail(self) -> None:
        # Query all repositories (active + archived)
        status, all_res = self.router.dispatch(
            "GET",
            "/api/v1/repositories",
            {"archive": ["all"], "page": ["1"], "page_size": ["200"], "sort": ["stars-desc"]},
        )
        self.assertEqual(status, 200)
        self.assertEqual(all_res["total"], len(self.raw_stars))
        stars_seq = [r["stars"] for r in all_res["items"]]
        self.assertEqual(stars_seq, sorted(stars_seq, reverse=True))

        # Language filter matches ground truth count
        expected_python = sum(
            1
            for r in self.raw_stars
            if (r.get("language") or "Others") == "Python" and not r.get("isArchived")
        )
        status, py_res = self.router.dispatch(
            "GET",
            "/api/v1/repositories",
            {"language": ["Python"], "archive": ["active"], "page_size": ["200"]},
        )
        self.assertEqual(status, 200)
        self.assertEqual(py_res["total"], expected_python)

        # Single repository detail + neighbors
        sample_slug = self.raw_stars[0]["fullName"]
        status, detail = self.router.dispatch("GET", f"/api/v1/repositories/{sample_slug}")
        self.assertEqual(status, 200)
        self.assertEqual(detail["repository"]["fullName"], sample_slug)
        self.assertIsInstance(detail["neighbors"], list)

        status, not_found = self.router.dispatch("GET", "/api/v1/repositories/nobody/nonexistent")
        self.assertEqual(status, 404)
        self.assertEqual(not_found["status"], 404)

    def test_router_analytics_and_graph_exact_consistency(self) -> None:
        status, analytics = self.router.dispatch("GET", "/api/v1/analytics")
        self.assertEqual(status, 200)
        total = analytics["totalCount"]
        self.assertEqual(total, len(self.raw_stars))
        self.assertEqual(analytics["activeCount"] + analytics["archivedCount"], total)
        self.assertEqual(sum(t["count"] for t in analytics["starTiers"]), total)
        self.assertEqual(sum(h["count"] for h in analytics["maintenanceHealth"]), total)
        self.assertEqual(sum(b["count"] for b in analytics["discoveryAge"]["buckets"]), total)
        self.assertEqual(
            sum(info["count"] for info in analytics["languageBreakdown"].values()), total
        )
        self.assertEqual(sum(analytics["starredByYear"].values()), total)
        self.assertEqual(
            analytics["totalStars"], sum(int(r.get("stars", 0)) for r in self.raw_stars)
        )

        status, graph = self.router.dispatch(
            "GET",
            "/api/v1/graph",
            {"min_weight": ["3"], "include_same_language": ["true"]},
        )
        self.assertEqual(status, 200)
        self.assertEqual(graph["metrics"]["nodeCount"], len(self.raw_stars))
        for edge in graph["edges"]:
            self.assertGreaterEqual(edge["weight"], 3)

    def test_live_http_server_serves_openapi_and_swagger_ui(self) -> None:
        server = create_api_server("127.0.0.1", 0, WEB_ROOT)
        port = server.server_address[1]
        thread = threading.Thread(target=server.serve_forever, daemon=True)
        thread.start()
        try:
            with urlopen(f"http://127.0.0.1:{port}/api/v1/health", timeout=5) as resp:
                self.assertEqual(resp.status, 200)
                body = json.loads(resp.read().decode("utf-8"))
                self.assertEqual(body["status"], "ok")

            with urlopen(f"http://127.0.0.1:{port}/api/openapi.json", timeout=5) as resp:
                self.assertEqual(resp.status, 200)
                spec = json.loads(resp.read().decode("utf-8"))
                self.assertEqual(spec["openapi"], "3.1.0")

            with urlopen(f"http://127.0.0.1:{port}/docs", timeout=5) as resp:
                self.assertEqual(resp.status, 200)
                html = resp.read().decode("utf-8")
                self.assertIn("swagger-ui", html)
        finally:
            server.shutdown()
            server.server_close()
            thread.join(timeout=2)


if __name__ == "__main__":
    unittest.main()
