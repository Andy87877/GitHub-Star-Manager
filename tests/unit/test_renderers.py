"""Unit tests for Markdown and JSON renderers."""

from __future__ import annotations

import json
import unittest

from app.models.repository import Repository
from app.services.renderers import (
    JSONDatasetRenderer,
    MarkdownLanguageRenderer,
    MarkdownTopicRenderer,
    SyncMetadataRenderer,
    _anchor,
    _clean_inline_text,
)


def make_repo(full_name: str = "owner/repo", **overrides) -> Repository:
    owner, name = full_name.split("/", 1)
    values = {
        "name": name,
        "owner": owner,
        "full_name": full_name,
        "url": f"https://github.com/{full_name}",
        "description": "High-performance tool",
        "language": "Python",
        "topics": ["python", "ai"],
        "stars": 1500,
        "forks": 120,
        "is_archived": False,
        "created_at": "2022-01-01T00:00:00Z",
        "starred_at": "2026-08-01T00:00:00Z",
        "updated_at": "2026-08-05T00:00:00Z",
    }
    values.update(overrides)
    return Repository(**values)


class TestRenderers(unittest.TestCase):
    def test_clean_inline_text_escapes_markdown_and_truncates(self) -> None:
        raw = "  Use [link](url) | *fast* _safe_ `code`  "
        cleaned = _clean_inline_text(raw)
        self.assertIn(r"\[link\]", cleaned)
        self.assertIn(r"\|", cleaned)
        self.assertIn(r"\*fast\*", cleaned)
        self.assertIn(r"\_safe\_", cleaned)
        self.assertIn(r"\`code\`", cleaned)
        self.assertFalse(cleaned.startswith(" "))

        long_text = "x" * 300
        truncated = _clean_inline_text(long_text, limit=20)
        self.assertEqual(len(truncated), 20)
        self.assertTrue(truncated.endswith("…"))

    def test_anchor_handles_special_language_names(self) -> None:
        self.assertEqual(_anchor("language", "C++"), "language-c-plus-plus")
        self.assertEqual(_anchor("language", "C#"), "language-c-sharp")
        self.assertEqual(_anchor("topic", "AI / Agents"), "topic-ai-agents")
        self.assertEqual(_anchor("topic", "!!!"), "topic-others")

    def test_markdown_topic_renderer_contains_required_sections(self) -> None:
        repo = make_repo("lab/synth", stars=4200, topics=["ai"])
        rendered = MarkdownTopicRenderer().render(
            {"ai": [repo], "other": []},
            metadata={
                "repositoryCount": 1,
                "formattedUpdatedAt": "2026-12-29 12:00:00 (UTC+8)",
                "totalTopicCount": 10,
                "focusedTopicCount": 1,
                "otherRepositoryCount": 0,
                "analytics": {
                    "totalCount": 1,
                    "topTopics": [{"topic": "ai", "count": 1}],
                    "languageBreakdown": {"Python": {"count": 1, "percentage": 100.0}},
                },
            },
        )
        self.assertIn("goodjack/stars", rendered)
        self.assertIn("MIT License", rendered)
        self.assertIn("⭐ 收藏星數最高 Top 10 精選", rendered)
        self.assertIn("```mermaid", rendered)
        self.assertIn("python -m unittest discover -s tests/unit", rendered)
        self.assertIn("python -m unittest discover -s tests/api", rendered)
        self.assertIn("python -m unittest discover -s tests/performance", rendered)
        self.assertIn('<a id="topic-ai"></a>', rendered)

    def test_markdown_language_renderer_marks_archived_and_links_readme(self) -> None:
        archived_repo = make_repo("old/tool", is_archived=True, language="C")
        rendered = MarkdownLanguageRenderer().render({"C": [archived_repo]})
        self.assertIn("[README.md (依 Focus Topic 瀏覽)](README.md)", rendered)
        self.assertIn("`Archived`", rendered)
        self.assertIn('<a id="language-c"></a>', rendered)
        self.assertIn("MIT License", rendered)

    def test_json_dataset_renderer_deduplicates_and_sorts_newest_first(self) -> None:
        older = make_repo("u/older", starred_at="2025-01-01T00:00:00Z")
        newer = make_repo("u/newer", starred_at="2026-09-01T00:00:00Z")
        rendered = JSONDatasetRenderer().render(
            {"Python": [older, newer], "ai": [newer]}
        )
        parsed = json.loads(rendered)
        self.assertEqual([item["fullName"] for item in parsed], ["u/newer", "u/older"])

    def test_sync_metadata_renderer(self) -> None:
        output = SyncMetadataRenderer().render({"username": "Andy87877", "repositoryCount": 5})
        parsed = json.loads(output)
        self.assertEqual(parsed["username"], "Andy87877")
        self.assertEqual(parsed["repositoryCount"], 5)


if __name__ == "__main__":
    unittest.main()
