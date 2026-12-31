"""Application controller for the GitHub Stars ETL pipeline."""

from __future__ import annotations

from datetime import datetime, timezone, timedelta
from typing import Any, Dict, Optional
import json
import os

from app.services.analytics import AnalyticsCalculator, IAnalyticsCalculator
from app.services.categorizers import (
    FocusedTopicPolicy,
    ICategorizer,
    ITopicSelectionPolicy,
    LanguageCategorizer,
    TopicCategorizer,
)
from app.services.discovery import IDiscoveryService, StarDiscoveryService
from app.services.github_client import GitHubClientFactory, IGitHubClient
from app.services.graph_builder import IGraphBuilder, StarGraphBuilder
from app.services.openapi_spec import OpenAPISpecBuilder
from app.services.publisher import AtomicFilePublisher, IOutputPublisher
from app.services.renderers import (
    IRenderer,
    JSONDatasetRenderer,
    MarkdownLanguageRenderer,
    MarkdownTopicRenderer,
    SyncMetadataRenderer,
)


class EmptyDatasetError(RuntimeError):
    """Raised to prevent an empty or failed fetch from replacing valid output."""


class SyncController:
    """Coordinate fetching, transforming, rendering, and safe publication."""

    def __init__(
        self,
        client: Optional[IGitHubClient] = None,
        client_type: str = "auto",
        publisher: Optional[IOutputPublisher] = None,
        language_categorizer: Optional[ICategorizer] = None,
        topic_categorizer: Optional[ICategorizer] = None,
        topic_policy: Optional[ITopicSelectionPolicy] = None,
        analytics_calculator: Optional[IAnalyticsCalculator] = None,
        graph_builder: Optional[IGraphBuilder] = None,
        discovery_service: Optional[IDiscoveryService] = None,
        language_renderer: Optional[IRenderer] = None,
        topic_renderer: Optional[IRenderer] = None,
        dataset_renderer: Optional[IRenderer] = None,
        metadata_renderer: Optional[SyncMetadataRenderer] = None,
    ) -> None:
        token = os.environ.get("GITHUB_TOKEN")
        self.client = client or GitHubClientFactory.create_client(
            client_type=client_type, token=token
        )
        self.publisher = publisher or AtomicFilePublisher()
        self.language_categorizer = language_categorizer or LanguageCategorizer(
            sort_categories=True
        )
        self.topic_policy = topic_policy or FocusedTopicPolicy(
            minimum_repository_count=2,
            maximum_categories=30,
        )
        self.topic_categorizer = topic_categorizer or TopicCategorizer(
            sort_categories=False,
            selection_policy=self.topic_policy,
        )
        self.analytics_calculator = analytics_calculator or AnalyticsCalculator()
        self.graph_builder = graph_builder or StarGraphBuilder()
        self.discovery_service = discovery_service or StarDiscoveryService()
        self.language_renderer = language_renderer or MarkdownLanguageRenderer()
        self.topic_renderer = topic_renderer or MarkdownTopicRenderer()
        self.dataset_renderer = dataset_renderer or JSONDatasetRenderer()
        self.metadata_renderer = metadata_renderer or SyncMetadataRenderer()

    def sync(
        self,
        username: str = "Andy87877",
        output_dir: str = ".",
        readme_file: str = "README.md",
        language_file: str = "language.md",
        data_file: str = "web/data/stars.json",
        metadata_file: str = "web/data/sync-meta.json",
        allow_empty: bool = False,
    ) -> Dict[str, Any]:
        """Run the complete sync and publish only a validated dataset."""

        print(f"[*] Starting GitHub Star sync for '{username}'...")
        repositories = self.client.fetch_starred_repositories(username)
        if not repositories and not allow_empty:
            raise EmptyDatasetError(
                "GitHub returned zero repositories; existing outputs were preserved."
            )

        now_utc = datetime.now(timezone.utc)
        generated_at = now_utc.replace(microsecond=0).isoformat()
        taipei_tz = timezone(timedelta(hours=8))
        now_taipei = now_utc.astimezone(taipei_tz)
        formatted_updated_at = now_taipei.strftime("%Y-%m-%d %H:%M:%S (UTC+8)")

        # Read existing metadata for delta calculation
        previous_count = None
        target_meta_path = os.path.join(output_dir, metadata_file)
        if os.path.exists(target_meta_path):
            try:
                with open(target_meta_path, "r", encoding="utf-8") as f:
                    old_meta = json.load(f)
                    if isinstance(old_meta, dict) and "repositoryCount" in old_meta:
                        previous_count = int(old_meta["repositoryCount"])
            except Exception:
                previous_count = None

        current_count = len(repositories)
        if previous_count is not None:
            delta_count = current_count - previous_count
            if delta_count > 0:
                formatted_delta = f"+{delta_count}"
            elif delta_count < 0:
                formatted_delta = str(delta_count)
            else:
                formatted_delta = "0"
        else:
            previous_count = current_count
            delta_count = 0
            formatted_delta = "0"

        analytics_data = self.analytics_calculator.compute(repositories)
        graph_data = self.graph_builder.build(repositories)
        discovery_data = self.discovery_service.compute_discovery(
            repositories, reference_time=now_utc
        )
        metadata: Dict[str, Any] = {
            "username": username,
            "profileUrl": f"https://github.com/{username}?tab=stars",
            "generatedAt": generated_at,
            "formattedUpdatedAt": formatted_updated_at,
            "repositoryCount": current_count,
            "previousRepositoryCount": previous_count,
            "deltaCount": delta_count,
            "formattedDelta": formatted_delta,
            "source": self.client.source_name,
            "isLiveSnapshot": self.client.source_name != "Mock fixture",
            "totalTopicCount": len(
                {
                    topic
                    for repository in repositories
                    for topic in repository.topics
                }
            ),
            "focusedTopicCount": 0,
            "otherRepositoryCount": 0,
            "topicMinimumRepositoryCount": getattr(
                self.topic_policy, "minimum_repository_count", 2
            ),
            "topicMaximumCategories": getattr(
                self.topic_policy, "maximum_categories", 30
            ),
            "topicOtherCategory": getattr(
                self.topic_policy, "other_category", "other"
            ),
            "analytics": analytics_data,
            "graphMetrics": graph_data["metrics"],
        }

        by_language = self.language_categorizer.categorize(repositories)
        by_topic = self.topic_categorizer.categorize(repositories)
        other_category = metadata["topicOtherCategory"]
        metadata["focusedTopicCount"] = sum(
            topic != other_category for topic in by_topic
        )
        metadata["otherRepositoryCount"] = len(
            by_topic.get(other_category, [])
        )

        dataset_json = self.dataset_renderer.render(by_language)
        metadata_json = self.metadata_renderer.render(metadata)
        analytics_json = json.dumps(analytics_data, indent=2, ensure_ascii=False)
        graph_json = json.dumps(graph_data, indent=2, ensure_ascii=False)
        discovery_json = json.dumps(discovery_data, indent=2, ensure_ascii=False)
        openapi_spec = OpenAPISpecBuilder.build(
            server_url="..",
            username=username,
            extra_servers=[
                {
                    "url": "https://andy87877.github.io/GitHub-Star-Manager",
                    "description": "GitHub Pages 線上靜態站台",
                },
                {
                    "url": "http://127.0.0.1:8000",
                    "description": "本機開發 API 伺服器 (python main.py --serve)",
                },
            ],
        )
        openapi_json = json.dumps(openapi_spec, indent=2, ensure_ascii=False)

        # README.md displays Topic data; language.md displays Language data
        # Static API snapshots under web/api/ power Swagger UI on GitHub Pages
        generated_files = {
            readme_file: self.topic_renderer.render(
                by_topic,
                title=f"{username} 的 GitHub Stars",
                metadata=metadata,
            ),
            language_file: self.language_renderer.render(
                by_language,
                title=f"{username} 的 GitHub Stars（依主要語言）",
                metadata=metadata,
            ),
            data_file: dataset_json,
            metadata_file: metadata_json,
            "web/api/openapi.json": openapi_json,
            "web/api/v1/repositories.json": dataset_json,
            "web/api/v1/meta.json": metadata_json,
            "web/api/v1/analytics.json": analytics_json,
            "web/api/v1/graph.json": graph_json,
            "web/api/v1/discovery.json": discovery_json,
        }
        published_paths = self.publisher.publish(output_dir, generated_files)

        # Remove legacy topic.md if present in output_dir
        old_topic_file = os.path.join(output_dir, "topic.md")
        if os.path.exists(old_topic_file):
            try:
                os.remove(old_topic_file)
            except OSError:
                pass

        print(
            f"[OK] Published {len(repositories)} repositories from "
            f"{self.client.source_name}."
        )
        return {
            **published_paths,
            "count": len(repositories),
            "generatedAt": generated_at,
            "source": self.client.source_name,
        }
