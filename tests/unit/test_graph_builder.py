"""Unit tests for StarGraphBuilder and real-dataset graph mathematical invariants."""

from __future__ import annotations

import json
from pathlib import Path
import unittest

from app.models.repository import Repository
from app.services.graph_builder import IGraphBuilder, StarGraphBuilder

PROJECT_ROOT = Path(__file__).resolve().parents[2]


def make_repo(
    full_name: str,
    *,
    language: str = "Python",
    topics: list[str] | None = None,
    stars: int = 100,
) -> Repository:
    owner, name = full_name.split("/", 1)
    return Repository(
        name=name,
        owner=owner,
        full_name=full_name,
        url=f"https://github.com/{full_name}",
        language=language,
        topics=list(topics or []),
        stars=stars,
    )


class TestStarGraphBuilder(unittest.TestCase):
    def test_implements_interface_and_handles_empty(self) -> None:
        builder = StarGraphBuilder()
        self.assertIsInstance(builder, IGraphBuilder)
        graph = builder.build([])
        self.assertEqual(graph["nodes"], [])
        self.assertEqual(graph["edges"], [])
        self.assertEqual(graph["metrics"]["nodeCount"], 0)
        self.assertEqual(graph["metrics"]["edgeCount"], 0)

    def test_edge_weights_shared_topics_same_owner_and_language(self) -> None:
        repos = [
            make_repo("lab/a", language="Python", topics=["ai", "llm"], stars=500),
            make_repo("lab/b", language="Python", topics=["ai", "llm"], stars=300),
            make_repo("other/c", language="Python", topics=["ai"], stars=200),
            make_repo("solo/d", language="Rust", topics=["embedded"], stars=50),
        ]
        graph = StarGraphBuilder().build(
            repos,
            include_shared_topics=True,
            include_same_owner=True,
            include_same_language=False,
            min_weight=2,
        )
        edges_by_pair = {
            frozenset((e["source"], e["target"])): e for e in graph["edges"]
        }
        # lab/a <-> lab/b: 2 shared topics (6) + same_owner (4) = 10
        ab = edges_by_pair[frozenset(("lab/a", "lab/b"))]
        self.assertEqual(ab["weight"], 10)
        self.assertEqual(ab["sharedTopics"], ["ai", "llm"])
        self.assertTrue(ab["sameOwner"])
        self.assertFalse(ab["sameLanguage"])

        # lab/a <-> other/c: 1 shared topic (3)
        ac = edges_by_pair[frozenset(("lab/a", "other/c"))]
        self.assertEqual(ac["weight"], 3)
        self.assertEqual(ac["sharedTopics"], ["ai"])
        self.assertFalse(ac["sameOwner"])

        # solo/d is isolated
        self.assertEqual(graph["metrics"]["isolatedNodeCount"], 1)
        self.assertEqual(graph["metrics"]["clusterCount"], 1)

        # Enabling same-language adds +1 to Python pairs
        graph_with_lang = StarGraphBuilder().build(
            repos,
            include_shared_topics=True,
            include_same_owner=True,
            include_same_language=True,
            min_weight=1,
        )
        edges_lang = {
            frozenset((e["source"], e["target"])): e for e in graph_with_lang["edges"]
        }
        self.assertEqual(edges_lang[frozenset(("lab/a", "lab/b"))]["weight"], 11)
        self.assertTrue(edges_lang[frozenset(("lab/a", "lab/b"))]["sameLanguage"])

    def test_real_dataset_graph_mathematical_invariants(self) -> None:
        raw = json.loads(
            (PROJECT_ROOT / "web" / "data" / "stars.json").read_text(encoding="utf-8")
        )
        repos = [Repository.from_dict(item) for item in raw]
        repo_map = {r.full_name: r for r in repos}
        graph = StarGraphBuilder().build(repos)

        nodes = graph["nodes"]
        edges = graph["edges"]
        metrics = graph["metrics"]

        self.assertEqual(len(nodes), len(repo_map))
        self.assertEqual(metrics["nodeCount"], len(nodes))
        self.assertEqual(metrics["edgeCount"], len(edges))

        # Handshaking lemma: sum(degree) == 2 * |E|
        self.assertEqual(sum(n["degree"] for n in nodes), 2 * len(edges))
        self.assertEqual(
            metrics["isolatedNodeCount"],
            sum(1 for n in nodes if n["degree"] == 0),
        )

        node_by_id = {n["id"]: n for n in nodes}
        seen_pairs: set[frozenset[str]] = set()
        for edge in edges:
            src, dst = edge["source"], edge["target"]
            self.assertNotEqual(src, dst)
            self.assertIn(src, node_by_id)
            self.assertIn(dst, node_by_id)

            pair = frozenset((src, dst))
            self.assertNotIn(pair, seen_pairs)
            seen_pairs.add(pair)

            # Endpoints of any edge MUST be in the same connected component
            self.assertEqual(node_by_id[src]["clusterId"], node_by_id[dst]["clusterId"])

            # Verify edge reasons are 100% factual against source repositories
            r_src = repo_map[src]
            r_dst = repo_map[dst]
            expected_shared = sorted(set(r_src.topics) & set(r_dst.topics))
            self.assertEqual(edge["sharedTopics"], expected_shared)
            expected_same_owner = bool(
                r_src.owner and r_dst.owner and r_src.owner.lower() == r_dst.owner.lower()
            )
            self.assertEqual(edge["sameOwner"], expected_same_owner)
            expected_weight = (
                len(expected_shared) * StarGraphBuilder.TOPIC_WEIGHT
                + (StarGraphBuilder.OWNER_WEIGHT if expected_same_owner else 0)
            )
            self.assertEqual(edge["weight"], expected_weight)


if __name__ == "__main__":
    unittest.main()
