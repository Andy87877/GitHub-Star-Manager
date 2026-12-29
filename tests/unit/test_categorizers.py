"""Unit tests for categorization strategies and FocusedTopicPolicy."""

from __future__ import annotations

import unittest

from app.models.repository import Repository
from app.services.categorizers import (
    FocusedTopicPolicy,
    ICategorizer,
    ITopicSelectionPolicy,
    LanguageCategorizer,
    TopicCategorizer,
)


def make_repo(
    full_name: str,
    language: str = "Python",
    topics: list[str] | None = None,
) -> Repository:
    owner, name = full_name.split("/", 1)
    return Repository(
        name=name,
        owner=owner,
        full_name=full_name,
        url=f"https://github.com/{full_name}",
        language=language,
        topics=list(topics or []),
    )


class TestCategorizers(unittest.TestCase):
    def test_language_categorizer_sorts_case_insensitively_and_falls_back(self) -> None:
        categorizer = LanguageCategorizer(sort_categories=True)
        self.assertIsInstance(categorizer, ICategorizer)
        repos = [
            make_repo("u/r1", language="TypeScript"),
            make_repo("u/r2", language=""),
            make_repo("u/r3", language="c"),
            make_repo("u/r4", language="Python"),
            make_repo("u/r5", language="Python"),
        ]
        result = categorizer.categorize(repos)
        self.assertEqual(list(result.keys()), ["c", "Others", "Python", "TypeScript"])
        self.assertEqual(len(result["Python"]), 2)
        self.assertEqual(len(result["Others"]), 1)

    def test_topic_categorizer_without_policy(self) -> None:
        categorizer = TopicCategorizer(sort_categories=True)
        repos = [
            make_repo("u/r1", topics=["verilog", "fpga"]),
            make_repo("u/r2", topics=["fpga"]),
            make_repo("u/r3", topics=[]),
        ]
        result = categorizer.categorize(repos)
        self.assertEqual(list(result.keys()), ["fpga", "others", "verilog"])
        self.assertEqual(len(result["fpga"]), 2)
        self.assertEqual(len(result["others"]), 1)

    def test_focused_topic_policy_validation(self) -> None:
        with self.assertRaises(ValueError):
            FocusedTopicPolicy(minimum_repository_count=0)
        with self.assertRaises(ValueError):
            FocusedTopicPolicy(maximum_categories=0)
        with self.assertRaises(ValueError):
            FocusedTopicPolicy(other_category="   ")

    def test_focused_topic_policy_caps_sorts_and_deduplicates_other(self) -> None:
        policy = FocusedTopicPolicy(minimum_repository_count=2, maximum_categories=2)
        self.assertIsInstance(policy, ITopicSelectionPolicy)
        categorizer = TopicCategorizer(sort_categories=False, selection_policy=policy)

        repos = [
            make_repo("u/r1", topics=["ai", "embedded"]),
            make_repo("u/r2", topics=["ai", "embedded"]),
            make_repo("u/r3", topics=["ai", "zebra"]),
            make_repo("u/r4", topics=["zebra", "one-off"]),
            make_repo("u/r5", topics=["rare-a", "rare-b"]),
            make_repo("u/r5", topics=["rare-a", "rare-b"]),  # duplicate full_name
            make_repo("u/r6", topics=[]),
        ]
        result = categorizer.categorize(repos)
        # ai has 3, embedded and zebra tied at 2 -> embedded wins alphabetically
        self.assertEqual(list(result.keys()), ["ai", "embedded", "other"])
        other_names = [r.full_name for r in result["other"]]
        # r4 only matched zebra (dropped by cap) + r5 (deduped) + r6 (no topics)
        self.assertEqual(other_names, ["u/r4", "u/r5", "u/r6"])

    def test_focused_topic_policy_recovers_unique_repos_when_source_omitted(self) -> None:
        policy = FocusedTopicPolicy(minimum_repository_count=2, maximum_categories=1)
        r1 = make_repo("u/r1", topics=["ai"])
        r2 = make_repo("u/r2", topics=["ai"])
        r3 = make_repo("u/r3", topics=["solo-a", "solo-b"])
        selected = policy.select({"ai": [r1, r2], "solo-a": [r3], "solo-b": [r3]})
        self.assertEqual(list(selected.keys()), ["ai", "other"])
        self.assertEqual([r.full_name for r in selected["other"]], ["u/r3"])


if __name__ == "__main__":
    unittest.main()
