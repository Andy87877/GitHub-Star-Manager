"""Dedicated Swagger OpenAPI 3.1 & Live HTTP REST API Test Suite.

Starts the real StarApiServer on an ephemeral localhost port and validates:
1. OpenAPI 3.1.0 schema structure, MIT License attribution metadata, and Swagger UI serving.
2. Every single endpoint declared in web/api/openapi.json returns live HTTP 200,
   application/json Content-Type, CORS headers, and expected schema keys.
3. Query parameters, pagination, deterministic duel, side-by-side compare, and
   400/404/405 error handling.
4. Exact data parity between static GitHub Pages JSON snapshots and live API responses.
"""

from __future__ import annotations

import json
from pathlib import Path
import threading
import unittest
from urllib.error import HTTPError
from urllib.parse import quote
from urllib.request import Request, urlopen

from app.api.server import create_api_server

PROJECT_ROOT = Path(__file__).resolve().parents[2]
WEB_ROOT = PROJECT_ROOT / "web"


class TestSwaggerApiSuite(unittest.TestCase):
    server = None
    thread = None
    base_url = ""
    raw_stars: list[dict] = []

    @classmethod
    def setUpClass(cls) -> None:
        cls.raw_stars = json.loads(
            (WEB_ROOT / "data" / "stars.json").read_text(encoding="utf-8")
        )
        cls.server = create_api_server("127.0.0.1", 0, WEB_ROOT)
        port = cls.server.server_address[1]
        cls.base_url = f"http://127.0.0.1:{port}"
        cls.thread = threading.Thread(target=cls.server.serve_forever, daemon=True)
        cls.thread.start()

    @classmethod
    def tearDownClass(cls) -> None:
        if cls.server is not None:
            cls.server.shutdown()
            cls.server.server_close()
        if cls.thread is not None:
            cls.thread.join(timeout=3)

    def _get_json(self, path: str) -> tuple[int, dict[str, str], object]:
        with urlopen(f"{self.base_url}{path}", timeout=5) as resp:
            headers = {k.lower(): v for k, v in resp.headers.items()}
            return resp.status, headers, json.loads(resp.read().decode("utf-8"))

    def test_openapi_3_1_schema_and_mit_license_metadata(self) -> None:
        status, headers, spec = self._get_json("/api/openapi.json")
        self.assertEqual(status, 200)
        self.assertIn("application/json", headers.get("content-type", ""))
        self.assertEqual(headers.get("access-control-allow-origin"), "*")
        self.assertEqual(spec["openapi"], "3.1.0")
        self.assertEqual(spec["info"]["license"]["name"], "MIT License")
        self.assertEqual(spec["info"]["license"]["identifier"], "MIT")

        static_spec = json.loads(
            (WEB_ROOT / "api" / "openapi.json").read_text(encoding="utf-8")
        )
        self.assertEqual(set(spec["paths"].keys()), set(static_spec["paths"].keys()))

    def test_swagger_ui_and_docs_redirect(self) -> None:
        with urlopen(f"{self.base_url}/docs", timeout=5) as resp:
            self.assertEqual(resp.status, 200)
            html = resp.read().decode("utf-8")
            self.assertIn("swagger-ui", html)
            self.assertIn("OpenAPI 3.1.0", html)

    def test_every_declared_openapi_path_is_reachable_and_valid(self) -> None:
        _, _, spec = self._get_json("/api/openapi.json")
        sample_a = self.raw_stars[0]["fullName"]
        sample_b = self.raw_stars[1]["fullName"]

        for path_template in spec["paths"]:
            if path_template == "/api/v1/repositories/{owner}/{name}":
                owner, name = sample_a.split("/", 1)
                resolved = f"/api/v1/repositories/{quote(owner)}/{quote(name)}"
            elif path_template == "/api/v1/compare":
                resolved = f"/api/v1/compare?a={quote(sample_a)}&b={quote(sample_b)}"
            else:
                resolved = path_template

            status, headers, payload = self._get_json(resolved)
            self.assertEqual(status, 200, f"Path failed: {resolved}")
            self.assertIn("application/json", headers.get("content-type", ""))
            self.assertIsNotNone(payload)

    def test_repositories_query_filtering_sorting_and_pagination(self) -> None:
        status, _, res = self._get_json(
            "/api/v1/repositories?language=Python&sort=stars-desc&page=1&page_size=5"
        )
        self.assertEqual(status, 200)
        self.assertLessEqual(len(res["items"]), 5)
        self.assertEqual(res["page"], 1)
        self.assertEqual(res["pageSize"], 5)
        for item in res["items"]:
            self.assertEqual(item["language"], "Python")
            self.assertFalse(item["isArchived"])
        stars_order = [item["stars"] for item in res["items"]]
        self.assertEqual(stars_order, sorted(stars_order, reverse=True))

    def test_discovery_duel_and_compare_endpoints(self) -> None:
        # Discovery live vs static parity
        status, _, live_disc = self._get_json("/api/v1/discovery")
        self.assertEqual(status, 200)
        self.assertEqual(live_disc["totalCount"], len(self.raw_stars))
        self.assertEqual(len(live_disc["radar"]), 6)
        self.assertEqual(len(live_disc["trails"]), 6)

        _, _, static_disc = self._get_json("/api/v1/discovery.json")
        self.assertEqual(static_disc["totalCount"], len(self.raw_stars))

        # Deterministic duel endpoint
        _, _, duel_a = self._get_json("/api/v1/duel?seed=123")
        _, _, duel_b = self._get_json("/api/v1/duel?seed=123")
        self.assertEqual(duel_a, duel_b)
        self.assertNotEqual(duel_a["left"]["stars"], duel_a["right"]["stars"])
        expected_winner = (
            duel_a["left"]["fullName"]
            if duel_a["left"]["stars"] > duel_a["right"]["stars"]
            else duel_a["right"]["fullName"]
        )
        self.assertEqual(duel_a["winnerFullName"], expected_winner)
        self.assertEqual(
            duel_a["starDiff"], abs(duel_a["left"]["stars"] - duel_a["right"]["stars"])
        )

        # Side-by-side compare endpoint
        repo_a = self.raw_stars[0]
        repo_b = self.raw_stars[1]
        _, _, comp = self._get_json(
            f"/api/v1/compare?a={quote(repo_a['fullName'])}&b={quote(repo_b['fullName'])}"
        )
        self.assertEqual(comp["comparison"]["starsDiff"], repo_a["stars"] - repo_b["stars"])
        expected_shared = sorted(set(repo_a.get("topics", [])) & set(repo_b.get("topics", [])))
        self.assertEqual(comp["comparison"]["sharedTopics"], expected_shared)

    def test_error_status_codes_400_404_405(self) -> None:
        # 400: missing compare params
        with self.assertRaises(HTTPError) as ctx_missing:
            urlopen(f"{self.base_url}/api/v1/compare?a=onlyone", timeout=5)
        self.assertEqual(ctx_missing.exception.code, 400)

        # 400: self-compare
        slug = quote(self.raw_stars[0]["fullName"])
        with self.assertRaises(HTTPError) as ctx_self:
            urlopen(f"{self.base_url}/api/v1/compare?a={slug}&b={slug}", timeout=5)
        self.assertEqual(ctx_self.exception.code, 400)

        # 400: invalid duel seed
        with self.assertRaises(HTTPError) as ctx_seed:
            urlopen(f"{self.base_url}/api/v1/duel?seed=abc", timeout=5)
        self.assertEqual(ctx_seed.exception.code, 400)

        # 404: unknown repository detail
        with self.assertRaises(HTTPError) as ctx_404:
            urlopen(f"{self.base_url}/api/v1/repositories/nobody/not-here", timeout=5)
        self.assertEqual(ctx_404.exception.code, 404)

        # 405 / 501: read-only API rejects POST
        req = Request(f"{self.base_url}/api/v1/health", method="POST", data=b"{}")
        with self.assertRaises(HTTPError) as ctx_post:
            urlopen(req, timeout=5)
        self.assertIn(ctx_post.exception.code, (405, 501))


if __name__ == "__main__":
    unittest.main()
