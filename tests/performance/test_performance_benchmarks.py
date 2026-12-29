"""Performance benchmarks & frontend anti-jank SLA tests.

Verifies:
1. Real dataset snapshot (web/data/stars.json) parse + categorize + analytics latency.
2. High-scale (2,000 and 5,000 repositories) Python ETL pipeline throughput & latency SLAs.
3. Frontend zero-lag CSS & JS performance invariants (no backdrop-filter blur jank,
   no transition: all, CSS content-visibility containment, pre-indexed search/sort,
   cached Intl.DateTimeFormat, dirty-checked rendering, passive scroll, asset size budget).
"""

from __future__ import annotations

import json
from pathlib import Path
import tempfile
import time
import unittest

from app.controllers.sync_controller import SyncController
from app.models.repository import Repository
from app.services.analytics import AnalyticsCalculator
from app.services.categorizers import (
    FocusedTopicPolicy,
    LanguageCategorizer,
    TopicCategorizer,
)
from app.services.github_client import IGitHubClient
from app.services.renderers import (
    JSONDatasetRenderer,
    MarkdownLanguageRenderer,
    MarkdownTopicRenderer,
)

PROJECT_ROOT = Path(__file__).resolve().parents[2]
WEB_DIR = PROJECT_ROOT / "web"
PERF_REPORT_PATH = PROJECT_ROOT / "artifacts" / "perf-reports" / "benchmark.json"

LANGUAGES = [
    "Python",
    "TypeScript",
    "JavaScript",
    "C++",
    "C",
    "Rust",
    "Go",
    "Verilog",
    "Cuda",
    "Java",
    "Shell",
    "Others",
]
TOPIC_POOL = [
    "ai",
    "llm",
    "embedded",
    "fpga",
    "riscv",
    "python",
    "typescript",
    "systems",
    "compiler",
    "networking",
    "robotics",
    "signal-processing",
    "automation",
    "testing",
    "cli",
    "mcp",
    "devtools",
    "performance",
]


def generate_synthetic_repos(count: int) -> list[Repository]:
    repos: list[Repository] = []
    for i in range(count):
        lang = LANGUAGES[i % len(LANGUAGES)]
        topics = [
            TOPIC_POOL[i % len(TOPIC_POOL)],
            TOPIC_POOL[(i * 3 + 5) % len(TOPIC_POOL)],
            f"niche-tag-{i % 400}",
        ]
        year_created = 2014 + (i % 13)
        year_starred = 2021 + (i % 6)
        repos.append(
            Repository(
                name=f"module-{i}",
                owner=f"org-{i % 50}",
                full_name=f"org-{i % 50}/module-{i}",
                url=f"https://github.com/org-{i % 50}/module-{i}",
                description=f"Synthetic EE/CS benchmark repository #{i} for {lang} systems.",
                language=lang,
                topics=topics,
                stars=(i * 37) % 150000,
                forks=(i * 11) % 12000,
                is_archived=(i % 19 == 0),
                created_at=f"{year_created}-{(i % 12) + 1:02d}-{(i % 28) + 1:02d}T00:00:00Z",
                starred_at=f"{year_starred}-{(i % 12) + 1:02d}-{(i % 28) + 1:02d}T08:00:00Z",
                updated_at="2026-12-01T00:00:00Z",
            )
        )
    return repos


class SyntheticClient(IGitHubClient):
    source_name = "Mock fixture"

    def __init__(self, repos: list[Repository]):
        self._repos = repos

    def fetch_starred_repositories(self, username: str, limit=None) -> list[Repository]:
        return self._repos[:limit] if limit else self._repos


class TestPerformanceBenchmarks(unittest.TestCase):
    metrics: dict[str, float | int] = {}

    @classmethod
    def tearDownClass(cls) -> None:
        PERF_REPORT_PATH.parent.mkdir(parents=True, exist_ok=True)
        PERF_REPORT_PATH.write_text(
            json.dumps(cls.metrics, indent=2, ensure_ascii=False) + "\n",
            encoding="utf-8",
        )

    def test_real_snapshot_end_to_end_latency(self) -> None:
        raw = json.loads((WEB_DIR / "data" / "stars.json").read_text(encoding="utf-8"))
        start = time.perf_counter()
        repos = [Repository.from_dict(item) for item in raw]
        LanguageCategorizer().categorize(repos)
        TopicCategorizer(
            sort_categories=False, selection_policy=FocusedTopicPolicy()
        ).categorize(repos)
        AnalyticsCalculator.calculate(repos)
        elapsed_ms = (time.perf_counter() - start) * 1000.0
        self.metrics["realSnapshotCount"] = len(repos)
        self.metrics["realSnapshotPipelineMs"] = round(elapsed_ms, 2)
        self.assertLess(elapsed_ms, 150.0, f"Real snapshot pipeline too slow: {elapsed_ms:.2f}ms")

    def test_categorization_5000_repos_sla(self) -> None:
        repos = generate_synthetic_repos(5000)
        start = time.perf_counter()
        by_lang = LanguageCategorizer().categorize(repos)
        by_topic = TopicCategorizer(
            sort_categories=False, selection_policy=FocusedTopicPolicy()
        ).categorize(repos)
        elapsed_ms = (time.perf_counter() - start) * 1000.0
        self.metrics["categorize5000ReposMs"] = round(elapsed_ms, 2)
        self.assertGreater(len(by_lang), 5)
        self.assertIn("other", by_topic)
        self.assertLess(elapsed_ms, 400.0, f"5k categorization exceeded SLA: {elapsed_ms:.2f}ms")

    def test_analytics_5000_repos_sla(self) -> None:
        repos = generate_synthetic_repos(5000)
        start = time.perf_counter()
        stats = AnalyticsCalculator.calculate(repos)
        elapsed_ms = (time.perf_counter() - start) * 1000.0
        self.metrics["analytics5000ReposMs"] = round(elapsed_ms, 2)
        self.assertEqual(stats["totalCount"], 5000)
        self.assertLess(elapsed_ms, 300.0, f"5k analytics exceeded SLA: {elapsed_ms:.2f}ms")

    def test_renderers_2000_repos_sla(self) -> None:
        repos = generate_synthetic_repos(2000)
        by_lang = LanguageCategorizer().categorize(repos)
        by_topic = TopicCategorizer(
            sort_categories=False, selection_policy=FocusedTopicPolicy()
        ).categorize(repos)
        analytics = AnalyticsCalculator.calculate(repos)
        metadata = {"repositoryCount": len(repos), "analytics": analytics}

        start = time.perf_counter()
        json_out = JSONDatasetRenderer().render(by_lang)
        md_topic = MarkdownTopicRenderer().render(by_topic, metadata=metadata)
        md_lang = MarkdownLanguageRenderer().render(by_lang, metadata=metadata)
        elapsed_ms = (time.perf_counter() - start) * 1000.0
        self.metrics["renderers2000ReposMs"] = round(elapsed_ms, 2)
        self.assertTrue(json_out and md_topic and md_lang)
        self.assertLess(elapsed_ms, 1000.0, f"2k renderers exceeded SLA: {elapsed_ms:.2f}ms")

    def test_full_sync_controller_2000_repos_sla(self) -> None:
        repos = generate_synthetic_repos(2000)
        with tempfile.TemporaryDirectory() as tmp:
            controller = SyncController(client=SyntheticClient(repos))
            start = time.perf_counter()
            result = controller.sync(username="PerfUser", output_dir=tmp)
            elapsed_ms = (time.perf_counter() - start) * 1000.0
            self.metrics["fullSync2000ReposMs"] = round(elapsed_ms, 2)
            self.assertEqual(result["count"], 2000)
            self.assertLess(elapsed_ms, 1500.0, f"2k full sync exceeded SLA: {elapsed_ms:.2f}ms")

    def test_frontend_zero_lag_css_and_asset_budgets(self) -> None:
        css = (WEB_DIR / "css" / "style.css").read_text(encoding="utf-8")
        # Anti-jank guards: no GPU-thrashing backdrop blur or blanket transition: all
        self.assertNotIn("backdrop-filter:", css)
        self.assertNotIn("transition: all", css)
        # Containment & virtualization-lite CSS rules for smooth scrolling
        self.assertIn("content-visibility: auto", css)
        self.assertIn("contain: layout style", css)

        # Total frontend CSS + JS source footprint & gzipped transfer budget
        import gzip

        raw_chunks = [css.encode("utf-8")]
        for js_file in sorted((WEB_DIR / "js").rglob("*.js")):
            raw_chunks.append(js_file.read_bytes())
        total_bytes = sum(len(chunk) for chunk in raw_chunks)
        gzip_bytes = len(gzip.compress(b"".join(raw_chunks)))
        self.metrics["frontendSourceBytes"] = total_bytes
        self.metrics["frontendGzippedBytes"] = gzip_bytes
        self.assertLess(total_bytes, 180 * 1024, f"Frontend source too heavy: {total_bytes}B")
        self.assertLess(gzip_bytes, 35 * 1024, f"Frontend gzipped payload too heavy: {gzip_bytes}B")

    def test_frontend_zero_lag_js_invariants(self) -> None:
        query_engine = (WEB_DIR / "js" / "services" / "RepositoryQueryEngine.js").read_text(
            encoding="utf-8"
        )
        helpers = (WEB_DIR / "js" / "views" / "ViewHelpers.js").read_text(encoding="utf-8")
        perf_mon = (WEB_DIR / "js" / "services" / "PerformanceMonitor.js").read_text(
            encoding="utf-8"
        )
        view = (WEB_DIR / "js" / "views" / "StarView.js").read_text(encoding="utf-8")
        controller = (WEB_DIR / "js" / "controllers" / "StarController.js").read_text(
            encoding="utf-8"
        )

        # Pre-indexed search and cached timestamps
        self.assertIn("_baseSearchIndex", query_engine)
        self.assertIn("_starredTs", query_engine)
        self.assertIn("_topicSet", query_engine)

        # Cached Intl.DateTimeFormat at module scope (not inside hot formatShortDate loop)
        self.assertIn("const SHORT_DATE_FORMATTER = new Intl.DateTimeFormat", helpers)
        self.assertIn("const DATE_TIME_FORMATTER = new Intl.DateTimeFormat", helpers)

        # rAF coalescing, section dirty-checking, passive scroll
        self.assertIn("requestAnimationFrame", perf_mon)
        self.assertIn("this._signatures", view)
        self.assertIn("passive: true", controller)


if __name__ == "__main__":
    unittest.main()
