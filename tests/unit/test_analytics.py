"""Unit tests for AnalyticsCalculator and IAnalyticsCalculator interface."""

from __future__ import annotations

import unittest

from app.models.repository import Repository
from app.services.analytics import AnalyticsCalculator, IAnalyticsCalculator


def make_repo(**overrides) -> Repository:
    defaults = {
        "name": "repo",
        "owner": "owner",
        "full_name": "owner/repo",
        "url": "https://github.com/owner/repo",
        "language": "Python",
        "topics": ["ai", "python"],
        "stars": 100,
        "forks": 10,
        "is_archived": False,
        "created_at": "2023-05-01T00:00:00Z",
        "starred_at": "2026-01-15T00:00:00Z",
        "updated_at": "2026-08-01T00:00:00Z",
    }
    defaults.update(overrides)
    return Repository(**defaults)


class TestAnalyticsCalculator(unittest.TestCase):
    def test_implements_interface_and_empty_dataset(self) -> None:
        calc = AnalyticsCalculator()
        self.assertIsInstance(calc, IAnalyticsCalculator)
        empty = calc.compute([])
        self.assertEqual(empty["totalCount"], 0)
        self.assertEqual(empty["totalStars"], 0)
        self.assertEqual(empty["languageBreakdown"], {})
        self.assertEqual(empty["topTopics"], [])
        self.assertEqual(empty["starredByYear"], {})
        self.assertEqual(empty["createdByYear"], {})

    def test_computes_metrics_distributions_and_timelines(self) -> None:
        repos = [
            make_repo(
                full_name="a/1",
                language="Python",
                topics=["ai", "ml"],
                stars=500,
                forks=50,
                is_archived=False,
                created_at="2020-02-01T00:00:00Z",
                starred_at="2025-03-01T00:00:00Z",
            ),
            make_repo(
                full_name="a/2",
                language="Python",
                topics=["ai", "cli"],
                stars=300,
                forks=30,
                is_archived=True,
                created_at="2020-07-01T00:00:00Z",
                starred_at="2026-03-01T00:00:00Z",
            ),
            make_repo(
                full_name="a/3",
                language="C++",
                topics=["embedded", "ai"],
                stars=200,
                forks=20,
                is_archived=False,
                created_at="",
                starred_at="invalid",
            ),
            make_repo(
                full_name="a/4",
                language="",
                topics=["cli"],
                stars=100,
                forks=5,
                is_archived=False,
                created_at="2024-01-01T00:00:00Z",
                starred_at="2026-06-01T00:00:00Z",
            ),
        ]

        stats = AnalyticsCalculator().compute(repos)
        self.assertEqual(stats, AnalyticsCalculator.calculate(repos))
        self.assertEqual(stats["totalCount"], 4)
        self.assertEqual(stats["totalStars"], 1100)
        self.assertEqual(stats["totalForks"], 105)
        self.assertEqual(stats["archivedCount"], 1)
        self.assertEqual(stats["activeCount"], 3)

        self.assertEqual(
            stats["languageBreakdown"]["Python"],
            {
                "count": 2,
                "percentage": 50.0,
                "totalStars": 800,
                "avgStars": 400,
                "totalForks": 80,
                "starShare": 72.7,
            },
        )
        self.assertEqual(stats["languageBreakdown"]["C++"]["count"], 1)
        self.assertEqual(stats["languageBreakdown"]["C++"]["percentage"], 25.0)
        self.assertEqual(stats["languageBreakdown"]["Others"]["count"], 1)
        self.assertEqual(stats["languageBreakdown"]["Others"]["percentage"], 25.0)

        self.assertEqual(stats["topTopics"][0], {"topic": "ai", "count": 3})
        self.assertEqual(stats["topTopics"][1], {"topic": "cli", "count": 2})

        self.assertEqual(stats["starredByYear"], {"2025": 1, "2026": 2, "Unknown": 1})
        self.assertEqual(stats["createdByYear"], {"2020": 2, "2024": 1, "Unknown": 1})

        # Multi-dimensional exact invariants
        # Sorted stars: [100, 200, 300, 500] -> exact median = (200 + 300) / 2 = 250
        self.assertEqual(stats["medianStars"], 250)
        self.assertEqual(stats["avgStars"], 275)
        self.assertEqual(stats["maxStarsRepo"]["fullName"], "a/1")
        self.assertEqual(sum(t["count"] for t in stats["starTiers"]), 4)
        self.assertEqual(sum(h["count"] for h in stats["maintenanceHealth"]), 4)
        self.assertEqual(sum(b["count"] for b in stats["discoveryAge"]["buckets"]), 4)
        self.assertEqual(stats["uniqueOwnersCount"], 1)
        self.assertEqual(stats["topOwners"][0]["owner"], "owner")
        self.assertEqual(stats["languageBreakdown"]["Python"]["totalStars"], 800)
        self.assertEqual(stats["languageBreakdown"]["Python"]["avgStars"], 400)

    def test_top_topics_capped_at_15(self) -> None:
        topics = [f"topic-{i:02d}" for i in range(25)]
        repos = [make_repo(full_name="u/many", topics=topics)]
        stats = AnalyticsCalculator.calculate(repos)
        self.assertEqual(len(stats["topTopics"]), 15)


if __name__ == "__main__":
    unittest.main()
