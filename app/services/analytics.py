"""
Analytics calculator service for GitHub Star Manager.
Implements SRP (Single Responsibility Principle) and DIP (Dependency Inversion Principle)
for computing exact, mathematically verifiable multi-dimensional repository dataset metrics.
"""

from __future__ import annotations

from abc import ABC, abstractmethod
from collections import Counter, defaultdict
from datetime import datetime, timezone
from typing import Any, Dict, List, Optional

from app.models.repository import Repository


def _parse_iso_datetime(value: str) -> Optional[datetime]:
    """Parse an ISO-8601 UTC timestamp cleanly, returning None if malformed."""
    if not value or not isinstance(value, str):
        return None
    normalized = value.strip()
    if normalized.endswith("Z"):
        normalized = normalized[:-1] + "+00:00"
    try:
        dt = datetime.fromisoformat(normalized)
        if dt.tzinfo is None:
            dt = dt.replace(tzinfo=timezone.utc)
        return dt.astimezone(timezone.utc)
    except ValueError:
        return None


def _exact_median(sorted_values: List[int | float]) -> float:
    n = len(sorted_values)
    if n == 0:
        return 0.0
    mid = n // 2
    if n % 2 == 1:
        return float(sorted_values[mid])
    return (sorted_values[mid - 1] + sorted_values[mid]) / 2.0


def _exact_percentile(sorted_values: List[int | float], percentile: float) -> int:
    n = len(sorted_values)
    if n == 0:
        return 0
    if n == 1:
        return int(sorted_values[0])
    index = int(round((percentile / 100.0) * (n - 1)))
    index = max(0, min(n - 1, index))
    return int(sorted_values[index])


class IAnalyticsCalculator(ABC):
    """Abstract interface for repository analytics computation."""

    @abstractmethod
    def compute(
        self,
        repositories: List[Repository],
        reference_time: Optional[datetime] = None,
    ) -> Dict[str, Any]:
        """Compute statistical metrics for a repository collection."""


class AnalyticsCalculator(IAnalyticsCalculator):
    """Computes exact multi-dimensional metrics and distributions."""

    def compute(
        self,
        repositories: List[Repository],
        reference_time: Optional[datetime] = None,
    ) -> Dict[str, Any]:
        """Instance method implementing IAnalyticsCalculator."""
        return self.calculate(repositories, reference_time=reference_time)

    @staticmethod
    def calculate(
        repositories: List[Repository],
        reference_time: Optional[datetime] = None,
    ) -> Dict[str, Any]:
        """Calculates comprehensive, mathematically verified analytics."""
        if not repositories:
            return {
                "totalCount": 0,
                "totalStars": 0,
                "totalForks": 0,
                "avgStars": 0,
                "medianStars": 0,
                "p90Stars": 0,
                "avgForkRatio": 0.0,
                "maxStarsRepo": None,
                "archivedCount": 0,
                "activeCount": 0,
                "uniqueLanguagesCount": 0,
                "uniqueTopicsCount": 0,
                "uniqueOwnersCount": 0,
                "languageBreakdown": {},
                "topTopics": [],
                "topicCooccurrences": [],
                "topOwners": [],
                "starTiers": [],
                "maintenanceHealth": [],
                "discoveryAge": {
                    "sampledCount": 0,
                    "avgDays": 0,
                    "medianDays": 0,
                    "buckets": [],
                },
                "starredByYear": {},
                "starredByMonth": {},
                "createdByYear": {},
            }

        ref_dt = reference_time or datetime.now(timezone.utc)
        if ref_dt.tzinfo is None:
            ref_dt = ref_dt.replace(tzinfo=timezone.utc)

        total_count = len(repositories)
        total_stars = sum(repo.stars for repo in repositories)
        total_forks = sum(repo.forks for repo in repositories)
        archived_count = sum(1 for repo in repositories if repo.is_archived)
        active_count = total_count - archived_count

        sorted_stars = sorted(repo.stars for repo in repositories)
        avg_stars = round(total_stars / total_count)
        median_stars = round(_exact_median(sorted_stars), 1)
        if median_stars.is_integer():
            median_stars = int(median_stars)
        p90_stars = _exact_percentile(sorted_stars, 90.0)

        top_star_repo = max(repositories, key=lambda r: (r.stars, r.full_name))
        max_stars_repo = {
            "fullName": top_star_repo.full_name,
            "stars": top_star_repo.stars,
            "language": top_star_repo.language or "Others",
            "url": top_star_repo.url,
        }

        fork_ratios = [
            (repo.forks / repo.stars) * 100.0 for repo in repositories if repo.stars > 0
        ]
        avg_fork_ratio = (
            round(sum(fork_ratios) / len(fork_ratios), 2) if fork_ratios else 0.0
        )

        # Language multi-metric breakdown (count, percentage, totalStars, avgStars, totalForks, starShare)
        lang_groups: Dict[str, List[Repository]] = defaultdict(list)
        for repo in repositories:
            lang_groups[repo.language or "Others"].append(repo)

        language_breakdown: Dict[str, Dict[str, Any]] = {}
        for lang, repos in sorted(
            lang_groups.items(), key=lambda x: (-len(x[1]), x[0])
        ):
            cnt = len(repos)
            lang_stars = sum(r.stars for r in repos)
            lang_forks = sum(r.forks for r in repos)
            language_breakdown[lang] = {
                "count": cnt,
                "percentage": round((cnt / total_count) * 100.0, 1),
                "totalStars": lang_stars,
                "avgStars": round(lang_stars / cnt),
                "totalForks": lang_forks,
                "starShare": round((lang_stars / total_stars) * 100.0, 1)
                if total_stars > 0
                else 0.0,
            }

        # Topics & Topic Co-occurrence Pairs (exact undirected pairs)
        topic_counter: Counter[str] = Counter()
        pair_counter: Counter[tuple[str, str]] = Counter()
        for repo in repositories:
            unique_topics = sorted({t for t in repo.topics if t})
            for t in unique_topics:
                topic_counter[t] += 1
            for i in range(len(unique_topics)):
                for j in range(i + 1, len(unique_topics)):
                    pair_counter[(unique_topics[i], unique_topics[j])] += 1

        top_topics = [
            {"topic": topic, "count": count}
            for topic, count in sorted(
                topic_counter.items(), key=lambda x: (-x[1], x[0])
            )[:15]
        ]

        topic_cooccurrences = [
            {"topicA": a, "topicB": b, "count": count}
            for (a, b), count in sorted(
                pair_counter.items(), key=lambda x: (-x[1], x[0][0], x[0][1])
            )
            if count >= 2
        ][:15]

        # Top Owners / Organizations
        owner_groups: Dict[str, List[Repository]] = defaultdict(list)
        for repo in repositories:
            owner_key = repo.owner or (
                repo.full_name.split("/", 1)[0] if "/" in repo.full_name else "Unknown"
            )
            owner_groups[owner_key].append(repo)

        top_owners = []
        for owner, repos in sorted(
            owner_groups.items(),
            key=lambda x: (-len(x[1]), -sum(r.stars for r in x[1]), x[0].lower()),
        )[:12]:
            top_owners.append(
                {
                    "owner": owner,
                    "count": len(repos),
                    "totalStars": sum(r.stars for r in repos),
                    "languages": sorted({r.language or "Others" for r in repos}),
                    "repos": [r.full_name for r in sorted(repos, key=lambda r: -r.stars)[:5]],
                }
            )

        # Star Scale Tiers (Log buckets; exact sum == total_count)
        tier_defs = [
            ("lt_100", "< 100", lambda s: s < 100),
            ("100_999", "100 – 999", lambda s: 100 <= s < 1000),
            ("1k_10k", "1k – 9.9k", lambda s: 1000 <= s < 10000),
            ("10k_50k", "10k – 49.9k", lambda s: 10000 <= s < 50000),
            ("50k_plus", "50k+", lambda s: s >= 50000),
        ]
        star_tiers = []
        for key, label, predicate in tier_defs:
            cnt = sum(1 for r in repositories if predicate(r.stars))
            star_tiers.append(
                {
                    "key": key,
                    "label": label,
                    "count": cnt,
                    "percentage": round((cnt / total_count) * 100.0, 1),
                }
            )

        # Maintenance Health (exact partition of total_count)
        health_counts = {
            "active_30d": 0,
            "active_90d": 0,
            "active_365d": 0,
            "stale": 0,
            "archived": 0,
        }
        for repo in repositories:
            if repo.is_archived:
                health_counts["archived"] += 1
                continue
            updated_dt = _parse_iso_datetime(repo.updated_at)
            if updated_dt is None:
                health_counts["stale"] += 1
                continue
            age_days = max(0.0, (ref_dt - updated_dt).total_seconds() / 86400.0)
            if age_days <= 30.0:
                health_counts["active_30d"] += 1
            elif age_days <= 90.0:
                health_counts["active_90d"] += 1
            elif age_days <= 365.0:
                health_counts["active_365d"] += 1
            else:
                health_counts["stale"] += 1

        health_labels = [
            ("active_30d", "近 30 天內更新"),
            ("active_90d", "31 – 90 天內更新"),
            ("active_365d", "3 – 12 個月內更新"),
            ("stale", "超過 1 年未更新"),
            ("archived", "已封存 (Archived)"),
        ]
        maintenance_health = [
            {
                "key": key,
                "label": label,
                "count": health_counts[key],
                "percentage": round((health_counts[key] / total_count) * 100.0, 1),
            }
            for key, label in health_labels
        ]

        # Discovery Age (starred_at - created_at)
        age_days_list: List[float] = []
        age_bucket_counts = {
            "lt_30d": 0,
            "1m_6m": 0,
            "6m_1y": 0,
            "1y_3y": 0,
            "gt_3y": 0,
            "unknown": 0,
        }
        for repo in repositories:
            created_dt = _parse_iso_datetime(repo.created_at)
            starred_dt = _parse_iso_datetime(repo.starred_at)
            if created_dt is None or starred_dt is None:
                age_bucket_counts["unknown"] += 1
                continue
            delta_days = max(0.0, (starred_dt - created_dt).total_seconds() / 86400.0)
            age_days_list.append(delta_days)
            if delta_days < 30.0:
                age_bucket_counts["lt_30d"] += 1
            elif delta_days < 180.0:
                age_bucket_counts["1m_6m"] += 1
            elif delta_days < 365.0:
                age_bucket_counts["6m_1y"] += 1
            elif delta_days < 1095.0:
                age_bucket_counts["1y_3y"] += 1
            else:
                age_bucket_counts["gt_3y"] += 1

        age_days_list.sort()
        age_bucket_defs = [
            ("lt_30d", "新星發掘 (< 30 天)"),
            ("1m_6m", "早期採用 (1–6 個月)"),
            ("6m_1y", "成長期 (6–12 個月)"),
            ("1y_3y", "成熟期 (1–3 年)"),
            ("gt_3y", "經典專案 (3 年以上)"),
            ("unknown", "時間不完整"),
        ]
        discovery_age = {
            "sampledCount": len(age_days_list),
            "avgDays": round(sum(age_days_list) / len(age_days_list))
            if age_days_list
            else 0,
            "medianDays": round(_exact_median(age_days_list))
            if age_days_list
            else 0,
            "buckets": [
                {
                    "key": key,
                    "label": label,
                    "count": age_bucket_counts[key],
                    "percentage": round((age_bucket_counts[key] / total_count) * 100.0, 1),
                }
                for key, label in age_bucket_defs
                if key != "unknown" or age_bucket_counts[key] > 0
            ],
        }

        # Starred by Year & by Month
        year_counter: Counter[str] = Counter()
        month_counter: Counter[str] = Counter()
        for repo in repositories:
            starred_at = repo.starred_at or ""
            if len(starred_at) >= 4 and starred_at[:4].isdigit():
                year_counter[starred_at[:4]] += 1
                if len(starred_at) >= 7 and starred_at[4] == "-" and starred_at[5:7].isdigit():
                    month_counter[starred_at[:7]] += 1
            else:
                year_counter["Unknown"] += 1

        starred_by_year = dict(sorted(year_counter.items(), key=lambda x: x[0]))
        starred_by_month = dict(sorted(month_counter.items(), key=lambda x: x[0]))

        # Created by Year
        created_year_counter: Counter[str] = Counter()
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
            "avgStars": avg_stars,
            "medianStars": median_stars,
            "p90Stars": p90_stars,
            "avgForkRatio": avg_fork_ratio,
            "maxStarsRepo": max_stars_repo,
            "archivedCount": archived_count,
            "activeCount": active_count,
            "uniqueLanguagesCount": len(language_breakdown),
            "uniqueTopicsCount": len(topic_counter),
            "uniqueOwnersCount": len(owner_groups),
            "languageBreakdown": language_breakdown,
            "topTopics": top_topics,
            "topicCooccurrences": topic_cooccurrences,
            "topOwners": top_owners,
            "starTiers": star_tiers,
            "maintenanceHealth": maintenance_health,
            "discoveryAge": discovery_age,
            "starredByYear": starred_by_year,
            "starredByMonth": starred_by_month,
            "createdByYear": created_by_year,
        }
