"""Unit tests for StarDiscoveryService (trails, 6-axis tech radar, duel, compare)."""

from __future__ import annotations

from datetime import datetime, timezone
import json
from pathlib import Path
import unittest

from app.models.repository import Repository
from app.services.discovery import IDiscoveryService, StarDiscoveryService

PROJECT_ROOT = Path(__file__).resolve().parents[2]


def make_repo(full_name: str, **overrides) -> Repository:
    owner, name = full_name.split("/", 1)
    defaults = {
        "name": name,
        "owner": owner,
        "full_name": full_name,
        "url": f"https://github.com/{full_name}",
        "description": "Repo description",
        "language": "Python",
        "topics": [],
        "stars": 100,
        "forks": 10,
        "is_archived": False,
        "created_at": "2024-01-01T00:00:00Z",
        "starred_at": "2026-12-20T00:00:00Z",
        "updated_at": "2026-12-25T00:00:00Z",
    }
    defaults.update(overrides)
    return Repository(**defaults)


class TestStarDiscoveryService(unittest.TestCase):
    def test_implements_interface_and_handles_empty(self) -> None:
        svc = StarDiscoveryService()
        self.assertIsInstance(svc, IDiscoveryService)
        empty = svc.compute_discovery([])
        self.assertEqual(empty["totalCount"], 0)
        self.assertIsNone(empty["dailyPick"])
        self.assertEqual(len(empty["radar"]), 6)
        self.assertEqual(empty["trails"], [])
        self.assertIsNone(svc.generate_duel([]))

    def test_discovery_trails_radar_and_daily_pick_are_deterministic(self) -> None:
        svc = StarDiscoveryService()
        ref = datetime(2026, 12, 31, 0, 0, 0, tzinfo=timezone.utc)
        repos = [
            make_repo("lab/gem", language="C++", stars=250, topics=["embedded"], updated_at="2026-12-01T00:00:00Z"),
            make_repo("org/mega", language="TypeScript", stars=80000, topics=["ai", "mcp"], updated_at="2026-12-20T00:00:00Z"),
            make_repo("ExpTechTW/trem", language="JavaScript", stars=300, topics=["trem"], updated_at="2026-12-10T00:00:00Z"),
        ]
        d1 = svc.compute_discovery(repos, reference_time=ref)
        d2 = svc.compute_discovery(repos, reference_time=ref)
        self.assertEqual(d1, d2)
        self.assertEqual(d1["dailyPick"]["date"], "2026-12-31")
        trails_by_id = {t["id"]: t for t in d1["trails"]}
        self.assertIn("lab/gem", trails_by_id["hidden_gems"]["repositories"])
        self.assertIn("org/mega", trails_by_id["hall_of_fame"]["repositories"])
        self.assertIn("org/mega", trails_by_id["ai_tooling"]["repositories"])
        self.assertIn("lab/gem", trails_by_id["systems_hardware"]["repositories"])
        self.assertIn("ExpTechTW/trem", trails_by_id["local_taiwan"]["repositories"])

    def test_duel_and_compare_exactness(self) -> None:
        svc = StarDiscoveryService()
        repos = [
            make_repo("acme/one", language="Python", topics=["ai", "cli"], stars=1000, forks=100, created_at="2022-01-01T00:00:00Z"),
            make_repo("acme/two", language="Python", topics=["ai", "web"], stars=250, forks=25, created_at="2023-01-01T00:00:00Z"),
        ]
        duel = svc.generate_duel(repos, seed=7)
        self.assertIsNotNone(duel)
        self.assertEqual(duel["winnerFullName"], "acme/one")
        self.assertEqual(duel["starDiff"], 750)
        self.assertNotEqual(duel["left"]["stars"], duel["right"]["stars"])

        comp = svc.compare_repositories(repos, "acme/one", "acme/two")
        self.assertIsNotNone(comp)
        c = comp["comparison"]
        self.assertEqual(c["starsDiff"], 750)
        self.assertEqual(c["forksDiff"], 75)
        self.assertEqual(c["starsRatio"], 4.0)
        self.assertEqual(c["sharedTopics"], ["ai"])
        self.assertTrue(c["sameOwner"])
        self.assertTrue(c["sameLanguage"])
        # 1 shared topic (+3) + same owner (+4) + same language (+1) = 8
        self.assertEqual(c["directRelationWeight"], 8)
        self.assertEqual(c["ageDiffDays"], 365)

    def test_real_dataset_discovery_integrity(self) -> None:
        raw = json.loads(
            (PROJECT_ROOT / "web" / "data" / "stars.json").read_text(encoding="utf-8")
        )
        repos = [Repository.from_dict(item) for item in raw]
        repo_names = {r.full_name for r in repos}
        disc = StarDiscoveryService().compute_discovery(repos)
        self.assertEqual(disc["totalCount"], len(repos))
        self.assertEqual(len(disc["radar"]), 6)
        for axis in disc["radar"]:
            self.assertGreaterEqual(axis["score"], 0)
            self.assertLessEqual(axis["score"], 100)
        for trail in disc["trails"]:
            self.assertEqual(trail["count"], len(trail["repositories"]))
            for name in trail["repositories"]:
                self.assertIn(name, repo_names)


if __name__ == "__main__":
    unittest.main()
