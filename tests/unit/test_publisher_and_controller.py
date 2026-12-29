"""Unit tests for AtomicFilePublisher, GitHub clients, and SyncController."""

from __future__ import annotations

import json
from pathlib import Path
import tempfile
import unittest

from app.controllers.sync_controller import EmptyDatasetError, SyncController
from app.models.repository import Repository
from app.services.analytics import IAnalyticsCalculator
from app.services.github_client import (
    GitHubClientError,
    GitHubClientFactory,
    GitHubGraphQLClient,
    GitHubRESTClient,
    IGitHubClient,
    MockGitHubClient,
)
from app.services.publisher import AtomicFilePublisher, PublicationError


class StubResponse:
    def __init__(self, payload, status_code: int = 200, headers: dict | None = None):
        self._payload = payload
        self.status_code = status_code
        self.headers = headers or {"X-RateLimit-Remaining": "50"}

    def json(self):
        if isinstance(self._payload, Exception):
            raise self._payload
        return self._payload


class StubSession:
    def __init__(self, responses):
        self._responses = list(responses)
        self.calls = []

    def get(self, url, params=None, headers=None, timeout=None):
        self.calls.append({"method": "GET", "url": url, "params": params, "headers": headers})
        return self._responses.pop(0)

    def post(self, url, json=None, headers=None, timeout=None):
        self.calls.append({"method": "POST", "url": url, "json": json, "headers": headers})
        return self._responses.pop(0)


class StubAnalytics(IAnalyticsCalculator):
    def compute(self, repositories):
        return {
            "totalCount": len(repositories),
            "totalStars": 999,
            "totalForks": 11,
            "archivedCount": 0,
            "activeCount": len(repositories),
            "languageBreakdown": {"CustomLang": {"count": len(repositories), "percentage": 100.0}},
            "topTopics": [],
            "starredByYear": {},
            "createdByYear": {},
        }


class EmptyClient(IGitHubClient):
    source_name = "Empty test client"

    def fetch_starred_repositories(self, username: str, limit=None):
        return []


class TestPublisherAndController(unittest.TestCase):
    def test_atomic_publisher_writes_files_and_blocks_traversal(self) -> None:
        publisher = AtomicFilePublisher()
        with tempfile.TemporaryDirectory() as tmp:
            paths = publisher.publish(tmp, {"nested/data.json": '{"ok": true}'})
            target = Path(paths["nested/data.json"])
            self.assertTrue(target.is_file())
            self.assertEqual(target.read_text(encoding="utf-8"), '{"ok": true}\n')

            with self.assertRaises(PublicationError):
                publisher.publish(tmp, {"../escape.txt": "bad"})

    def test_github_client_factory(self) -> None:
        self.assertIsInstance(GitHubClientFactory.create_client("mock"), MockGitHubClient)
        self.assertIsInstance(GitHubClientFactory.create_client("rest"), GitHubRESTClient)
        self.assertIsInstance(
            GitHubClientFactory.create_client("auto", token=None), GitHubRESTClient
        )
        self.assertIsInstance(
            GitHubClientFactory.create_client("auto", token="tok"), GitHubGraphQLClient
        )
        with self.assertRaises(ValueError):
            GitHubClientFactory.create_client("graphql", token=None)
        with self.assertRaises(ValueError):
            GitHubClientFactory.create_client("invalid")

    def test_rest_client_fetches_star_media_and_handles_errors(self) -> None:
        session = StubSession(
            [
                StubResponse(
                    [
                        {
                            "starred_at": "2026-08-01T00:00:00Z",
                            "repo": {
                                "name": "alpha",
                                "full_name": "u/alpha",
                                "html_url": "https://github.com/u/alpha",
                                "owner": {"login": "u"},
                                "language": "Rust",
                                "topics": ["systems"],
                                "stargazers_count": 42,
                                "forks_count": 3,
                                "archived": False,
                                "created_at": "2024-01-01T00:00:00Z",
                                "updated_at": "2026-07-01T00:00:00Z",
                            },
                        }
                    ]
                )
            ]
        )
        repos = GitHubRESTClient(session=session).fetch_starred_repositories("Andy87877")
        self.assertEqual(len(repos), 1)
        self.assertEqual(repos[0].created_at, "2024-01-01T00:00:00Z")
        self.assertEqual(session.calls[0]["headers"]["Accept"], "application/vnd.github.star+json")

        err_session = StubSession([StubResponse({"message": "error"}, status_code=500)])
        with self.assertRaises(GitHubClientError):
            GitHubRESTClient(session=err_session).fetch_starred_repositories("Andy87877")

    def test_graphql_client_pagination_and_errors(self) -> None:
        with self.assertRaises(ValueError):
            GitHubGraphQLClient(token="")

        session = StubSession(
            [
                StubResponse(
                    {
                        "data": {
                            "user": {
                                "starredRepositories": {
                                    "edges": [
                                        {
                                            "starredAt": "2026-08-10T00:00:00Z",
                                            "node": {
                                                "name": "g1",
                                                "nameWithOwner": "o/g1",
                                                "owner": {"login": "o"},
                                                "url": "https://github.com/o/g1",
                                                "description": "GQL repo",
                                                "stargazerCount": 10,
                                                "forkCount": 1,
                                                "isArchived": False,
                                                "createdAt": "2023-01-01T00:00:00Z",
                                                "updatedAt": "2026-08-01T00:00:00Z",
                                                "primaryLanguage": {"name": "Go"},
                                                "repositoryTopics": {
                                                    "nodes": [{"topic": {"name": "go"}}]
                                                },
                                            },
                                        }
                                    ],
                                    "pageInfo": {"hasNextPage": False, "endCursor": None},
                                }
                            }
                        }
                    }
                )
            ]
        )
        repos = GitHubGraphQLClient(token="tok", session=session).fetch_starred_repositories(
            "Andy87877"
        )
        self.assertEqual(len(repos), 1)
        self.assertEqual(repos[0].language, "Go")
        self.assertEqual(repos[0].topics, ["go"])

        bad_session = StubSession([StubResponse({"errors": [{"message": "boom"}]})])
        with self.assertRaises(GitHubClientError):
            GitHubGraphQLClient(token="tok", session=bad_session).fetch_starred_repositories(
                "Andy87877"
            )

    def test_sync_controller_dip_delta_and_legacy_cleanup(self) -> None:
        with tempfile.TemporaryDirectory() as tmp:
            root = Path(tmp)
            legacy_topic = root / "topic.md"
            legacy_topic.write_text("legacy", encoding="utf-8")

            meta_path = root / "web" / "data" / "sync-meta.json"
            meta_path.parent.mkdir(parents=True, exist_ok=True)
            meta_path.write_text(json.dumps({"repositoryCount": 1}), encoding="utf-8")

            controller = SyncController(
                client=MockGitHubClient(),
                analytics_calculator=StubAnalytics(),
            )
            result = controller.sync(username="Andy87877", output_dir=str(root))
            self.assertEqual(result["count"], 3)
            self.assertFalse(legacy_topic.exists())

            meta = json.loads(meta_path.read_text(encoding="utf-8"))
            self.assertEqual(meta["deltaCount"], 2)
            self.assertEqual(meta["formattedDelta"], "+2")
            self.assertEqual(meta["analytics"]["totalStars"], 999)

    def test_sync_controller_empty_dataset_preserves_existing_output(self) -> None:
        with tempfile.TemporaryDirectory() as tmp:
            root = Path(tmp)
            readme = root / "README.md"
            readme.write_text("existing-good-snapshot\n", encoding="utf-8")

            controller = SyncController(client=EmptyClient())
            with self.assertRaises(EmptyDatasetError):
                controller.sync(output_dir=str(root))

            self.assertEqual(readme.read_text(encoding="utf-8"), "existing-good-snapshot\n")


if __name__ == "__main__":
    unittest.main()
