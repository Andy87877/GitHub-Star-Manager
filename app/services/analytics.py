"""
Analytics calculator service for GitHub Star Manager.
Implements SRP (Single Responsibility Principle) and DIP (Dependency Inversion Principle)
for computing repository dataset metrics.
"""

from abc import ABC, abstractmethod
from collections import Counter
from typing import Any, Dict, List
from app.models.repository import Repository


class IAnalyticsCalculator(ABC):
    """Abstract interface for repository analytics computation."""

    @abstractmethod
    def compute(self, repositories: List[Repository]) -> Dict[str, Any]:
        """Compute statistical metrics for a repository collection."""


class AnalyticsCalculator(IAnalyticsCalculator):
    """Computes statistical metrics and distributions for repository collections."""

    def compute(self, repositories: List[Repository]) -> Dict[str, Any]:
        """Instance method implementing IAnalyticsCalculator."""
        return self.calculate(repositories)

    @staticmethod
    def calculate(repositories: List[Repository]) -> Dict[str, Any]:
        """Calculates comprehensive analytics for the given repository list."""
        if not repositories:
            return {
                "totalCount": 0,
                "totalStars": 0,
                "totalForks": 0,
                "archivedCount": 0,
                "activeCount": 0,
                "languageBreakdown": {},
                "topTopics": [],
                "starredByYear": {},
                "createdByYear": {},
            }

        total_count = len(repositories)
        total_stars = sum(repo.stars for repo in repositories)
        total_forks = sum(repo.forks for repo in repositories)
        archived_count = sum(1 for repo in repositories if repo.is_archived)
        active_count = total_count - archived_count

        # Language distribution
        lang_counter = Counter(repo.language or "Others" for repo in repositories)
        language_breakdown = {
            lang: {
                "count": count,
                "percentage": round((count / total_count) * 100, 1),
            }
            for lang, count in sorted(lang_counter.items(), key=lambda x: (-x[1], x[0]))
        }

        # Top Topics
        topic_counter: Counter = Counter()
        for repo in repositories:
            for topic in repo.topics:
                topic_counter[topic] += 1

        top_topics = [
            {"topic": topic, "count": count}
            for topic, count in sorted(topic_counter.items(), key=lambda x: (-x[1], x[0]))[:15]
        ]

        # Starred by Year
        year_counter: Counter = Counter()
        for repo in repositories:
            starred_at = repo.starred_at or ""
            if len(starred_at) >= 4 and starred_at[:4].isdigit():
                year_counter[starred_at[:4]] += 1
            else:
                year_counter["Unknown"] += 1

        starred_by_year = dict(sorted(year_counter.items(), key=lambda x: x[0]))

        # Created by Year
        created_year_counter: Counter = Counter()
        for repo in repositories:
            created_at = repo.created_at or ""
            if len(created_at) >= 4 and created_at[:4].isdigit():
                created_year_counter[created_at[:4]] += 1
            else:
                created_year_counter["Unknown"] += 1

        created_by_year = dict(sorted(created_year_counter.items(), key=lambda x: x[0]))

        return {
            "totalCount": total_count,
            "totalStars": total_stars,
            "totalForks": total_forks,
            "archivedCount": archived_count,
            "activeCount": active_count,
            "languageBreakdown": language_breakdown,
            "topTopics": top_topics,
            "starredByYear": starred_by_year,
            "createdByYear": created_by_year,
        }
