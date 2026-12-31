"""Star relationship graph builder for GitHub Star Manager.

Constructs a deterministic, mathematically verifiable undirected similarity graph
among starred repositories using inverted indices (avoiding naive O(N^2) scans).
Implements SRP, OCP, and DIP via ``IGraphBuilder``.
"""

from __future__ import annotations

from abc import ABC, abstractmethod
from collections import Counter, defaultdict, deque
from typing import Any, Dict, List, Optional, Tuple

from app.models.repository import Repository


class IGraphBuilder(ABC):
    """Abstract interface for building repository relationship graphs."""

    @abstractmethod
    def build(
        self,
        repositories: List[Repository],
        *,
        include_shared_topics: bool = True,
        include_same_owner: bool = True,
        include_same_language: bool = False,
        min_weight: int = 2,
        max_edges_per_node: int = 8,
    ) -> Dict[str, Any]:
        """Build nodes, symmetric weighted edges, clusters, and topology metrics."""


class StarGraphBuilder(IGraphBuilder):
    """Deterministic inverted-index graph builder connecting related repositories.

    Edge scoring rules (all strictly derived from real repository metadata):
    - Each shared GitHub topic contributes ``+3`` weight.
    - Sharing the same GitHub owner/organization contributes ``+4`` weight.
    - Sharing the same primary language (when enabled, excluding ``Others``)
      contributes ``+1`` weight.
    """

    TOPIC_WEIGHT = 3
    OWNER_WEIGHT = 4
    LANGUAGE_WEIGHT = 1

    def build(
        self,
        repositories: List[Repository],
        *,
        include_shared_topics: bool = True,
        include_same_owner: bool = True,
        include_same_language: bool = False,
        min_weight: int = 2,
        max_edges_per_node: int = 8,
    ) -> Dict[str, Any]:
        unique_repos: List[Repository] = []
        seen_names: set[str] = set()
        for repo in repositories:
            if repo.full_name and repo.full_name not in seen_names:
                seen_names.add(repo.full_name)
                unique_repos.append(repo)

        node_count = len(unique_repos)
        if node_count == 0:
            return {
                "nodes": [],
                "edges": [],
                "clusters": [],
                "metrics": {
                    "nodeCount": 0,
                    "edgeCount": 0,
                    "clusterCount": 0,
                    "totalComponentCount": 0,
                    "isolatedNodeCount": 0,
                    "averageDegree": 0.0,
                    "density": 0.0,
                    "topHubs": [],
                },
                "config": {
                    "includeSharedTopics": include_shared_topics,
                    "includeSameOwner": include_same_owner,
                    "includeSameLanguage": include_same_language,
                    "minWeight": min_weight,
                    "maxEdgesPerNode": max_edges_per_node,
                },
            }

        # Inverted indices for fast candidate pair discovery
        topic_buckets: Dict[str, List[int]] = defaultdict(list)
        owner_buckets: Dict[str, List[int]] = defaultdict(list)
        lang_buckets: Dict[str, List[int]] = defaultdict(list)

        for idx, repo in enumerate(unique_repos):
            if include_shared_topics:
                for topic in set(repo.topics):
                    if topic:
                        topic_buckets[topic].append(idx)
            if include_same_owner and repo.owner:
                owner_buckets[repo.owner.lower()].append(idx)
            if include_same_language and repo.language and repo.language != "Others":
                lang_buckets[repo.language].append(idx)

        pair_topics: Dict[Tuple[int, int], List[str]] = defaultdict(list)
        pair_same_owner: set[Tuple[int, int]] = set()
        pair_same_lang: set[Tuple[int, int]] = set()

        if include_shared_topics:
            for topic, indices in topic_buckets.items():
                bucket_len = len(indices)
                if bucket_len < 2:
                    continue
                if bucket_len <= 80:
                    for a_pos in range(bucket_len):
                        u = indices[a_pos]
                        for b_pos in range(a_pos + 1, bucket_len):
                            v = indices[b_pos]
                            key = (u, v) if u < v else (v, u)
                            pair_topics[key].append(topic)
                else:
                    ordered = sorted(
                        indices,
                        key=lambda idx: (-unique_repos[idx].stars, unique_repos[idx].full_name),
                    )
                    window = max(6, min((max_edges_per_node or 8) + 2, 12))
                    for pos, u in enumerate(ordered):
                        for offset in range(1, min(window + 1, bucket_len - pos)):
                            v = ordered[pos + offset]
                            key = (u, v) if u < v else (v, u)
                            pair_topics[key].append(topic)

        if include_same_owner:
            for indices in owner_buckets.values():
                bucket_len = len(indices)
                if bucket_len < 2:
                    continue
                if bucket_len <= 80:
                    for a_pos in range(bucket_len):
                        u = indices[a_pos]
                        for b_pos in range(a_pos + 1, bucket_len):
                            v = indices[b_pos]
                            pair_same_owner.add((u, v) if u < v else (v, u))
                else:
                    ordered = sorted(
                        indices,
                        key=lambda idx: (-unique_repos[idx].stars, unique_repos[idx].full_name),
                    )
                    window = max(6, min((max_edges_per_node or 8) + 2, 12))
                    for pos, u in enumerate(ordered):
                        for offset in range(1, min(window + 1, bucket_len - pos)):
                            v = ordered[pos + offset]
                            pair_same_owner.add((u, v) if u < v else (v, u))

        if include_same_language:
            for indices in lang_buckets.values():
                bucket_len = len(indices)
                if bucket_len < 2:
                    continue
                if bucket_len <= 120:
                    for a_pos in range(bucket_len):
                        u = indices[a_pos]
                        for b_pos in range(a_pos + 1, bucket_len):
                            v = indices[b_pos]
                            pair_same_lang.add((u, v) if u < v else (v, u))
                else:
                    # Keep large synthetic language buckets O(N log N) by linking star-proximate peers
                    ordered = sorted(indices, key=lambda idx: (-unique_repos[idx].stars, unique_repos[idx].full_name))
                    window = max(3, min(max_edges_per_node or 6, 8))
                    for pos, u in enumerate(ordered):
                        for offset in range(1, min(window + 1, bucket_len - pos)):
                            v = ordered[pos + offset]
                            pair_same_lang.add((u, v) if u < v else (v, u))

        all_pairs = set(pair_topics.keys()) | pair_same_owner | pair_same_lang
        candidate_edges: Dict[Tuple[int, int], Dict[str, Any]] = {}

        for key in all_pairs:
            u, v = key
            shared_topics = sorted(pair_topics.get(key, []))
            same_owner = key in pair_same_owner
            same_language = key in pair_same_lang

            weight = (
                len(shared_topics) * self.TOPIC_WEIGHT
                + (self.OWNER_WEIGHT if same_owner else 0)
                + (self.LANGUAGE_WEIGHT if same_language else 0)
            )
            if weight < min_weight:
                continue

            reasons: List[str] = []
            if shared_topics:
                reasons.append("shared_topics")
            if same_owner:
                reasons.append("same_owner")
            if same_language:
                reasons.append("same_language")

            candidate_edges[key] = {
                "u": u,
                "v": v,
                "weight": weight,
                "sharedTopics": shared_topics,
                "sameOwner": same_owner,
                "sameLanguage": same_language,
                "reasons": reasons,
            }

        # Top-K per-node union pruning: avoids dense hairball while ensuring
        # every node retains its strongest real connections.
        if max_edges_per_node > 0:
            per_node: Dict[int, List[Tuple[int, int, str, Tuple[int, int]]]] = defaultdict(list)
            for key, edge in candidate_edges.items():
                u, v = key
                per_node[u].append((-edge["weight"], -len(edge["sharedTopics"]), unique_repos[v].full_name, key))
                per_node[v].append((-edge["weight"], -len(edge["sharedTopics"]), unique_repos[u].full_name, key))

            selected_keys: set[Tuple[int, int]] = set()
            for neighbors in per_node.values():
                neighbors.sort()
                for item in neighbors[:max_edges_per_node]:
                    selected_keys.add(item[3])
        else:
            selected_keys = set(candidate_edges.keys())

        adjacency: Dict[int, List[int]] = defaultdict(list)
        weighted_degree: Dict[int, int] = defaultdict(int)
        edges: List[Dict[str, Any]] = []

        ordered_keys = sorted(
            selected_keys,
            key=lambda k: (
                -candidate_edges[k]["weight"],
                unique_repos[k[0]].full_name,
                unique_repos[k[1]].full_name,
            ),
        )

        for key in ordered_keys:
            edge = candidate_edges[key]
            u, v = edge["u"], edge["v"]
            adjacency[u].append(v)
            adjacency[v].append(u)
            weighted_degree[u] += edge["weight"]
            weighted_degree[v] += edge["weight"]
            edges.append(
                {
                    "source": unique_repos[u].full_name,
                    "target": unique_repos[v].full_name,
                    "weight": edge["weight"],
                    "sharedTopics": edge["sharedTopics"],
                    "sameOwner": edge["sameOwner"],
                    "sameLanguage": edge["sameLanguage"],
                    "reasons": edge["reasons"],
                }
            )

        # Connected component detection via BFS
        visited = [False] * node_count
        raw_components: List[List[int]] = []
        for idx in range(node_count):
            if visited[idx]:
                continue
            comp: List[int] = []
            queue: deque[int] = deque([idx])
            visited[idx] = True
            while queue:
                curr = queue.popleft()
                comp.append(curr)
                for nxt in adjacency.get(curr, []):
                    if not visited[nxt]:
                        visited[nxt] = True
                        queue.append(nxt)
            raw_components.append(comp)

        raw_components.sort(
            key=lambda comp: (-len(comp), min(unique_repos[i].full_name for i in comp))
        )

        node_cluster_id: Dict[int, int] = {}
        clusters: List[Dict[str, Any]] = []
        for cluster_id, comp in enumerate(raw_components):
            for idx in comp:
                node_cluster_id[idx] = cluster_id
            if len(comp) >= 2:
                topic_counter: Counter[str] = Counter()
                lang_counter: Counter[str] = Counter()
                for idx in comp:
                    repo = unique_repos[idx]
                    lang_counter[repo.language or "Others"] += 1
                    for t in repo.topics:
                        topic_counter[t] += 1
                dominant_lang = sorted(
                    lang_counter.items(), key=lambda x: (-x[1], x[0])
                )[0][0]
                top_topics = [
                    topic
                    for topic, _ in sorted(
                        topic_counter.items(), key=lambda x: (-x[1], x[0])
                    )[:3]
                ]
                top_members = sorted(
                    comp, key=lambda idx: (-len(adjacency[idx]), -unique_repos[idx].stars)
                )[:4]
                clusters.append(
                    {
                        "clusterId": cluster_id,
                        "size": len(comp),
                        "dominantLanguage": dominant_lang,
                        "topTopics": top_topics,
                        "sampleRepos": [unique_repos[idx].full_name for idx in top_members],
                    }
                )

        nodes: List[Dict[str, Any]] = []
        for idx, repo in enumerate(unique_repos):
            deg = len(adjacency.get(idx, []))
            nodes.append(
                {
                    "id": repo.full_name,
                    "name": repo.name,
                    "owner": repo.owner,
                    "fullName": repo.full_name,
                    "url": repo.url,
                    "description": repo.description,
                    "language": repo.language or "Others",
                    "topics": list(repo.topics),
                    "stars": repo.stars,
                    "forks": repo.forks,
                    "isArchived": repo.is_archived,
                    "createdAt": repo.created_at,
                    "starredAt": repo.starred_at,
                    "updatedAt": repo.updated_at,
                    "degree": deg,
                    "weightedDegree": weighted_degree.get(idx, 0),
                    "clusterId": node_cluster_id[idx],
                }
            )

        edge_count = len(edges)
        isolated_count = sum(1 for n in nodes if n["degree"] == 0)
        average_degree = round((2 * edge_count) / node_count, 2) if node_count else 0.0
        density = (
            round((2 * edge_count) / (node_count * (node_count - 1)), 4)
            if node_count > 1
            else 0.0
        )

        top_hubs = [
            {
                "id": n["id"],
                "fullName": n["fullName"],
                "language": n["language"],
                "stars": n["stars"],
                "degree": n["degree"],
                "weightedDegree": n["weightedDegree"],
                "clusterId": n["clusterId"],
            }
            for n in sorted(
                (item for item in nodes if item["degree"] > 0),
                key=lambda item: (-item["degree"], -item["weightedDegree"], -item["stars"], item["fullName"]),
            )[:10]
        ]

        return {
            "nodes": nodes,
            "edges": edges,
            "clusters": clusters,
            "metrics": {
                "nodeCount": node_count,
                "edgeCount": edge_count,
                "clusterCount": len(clusters),
                "totalComponentCount": len(raw_components),
                "isolatedNodeCount": isolated_count,
                "averageDegree": average_degree,
                "density": density,
                "topHubs": top_hubs,
            },
            "config": {
                "includeSharedTopics": include_shared_topics,
                "includeSameOwner": include_same_owner,
                "includeSameLanguage": include_same_language,
                "minWeight": min_weight,
                "maxEdgesPerNode": max_edges_per_node,
            },
        }
