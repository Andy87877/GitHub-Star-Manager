"""Presentation renderers for Markdown and JSON artifacts."""

from __future__ import annotations

from abc import ABC, abstractmethod
from collections.abc import Mapping
from typing import Any, Dict, List, Optional
import json
import re

from app.models.repository import Repository


def _clean_inline_text(value: str, limit: int = 240) -> str:
    """Normalize API text and escape Markdown syntax characters for clean tabular rendering."""
    normalized = " ".join((value or "").split()).replace("|", r"\|")
    normalized = normalized.replace("[", r"\[").replace("]", r"\]")
    normalized = normalized.replace("*", r"\*").replace("_", r"\_")
    normalized = normalized.replace("`", r"\`")
    return normalized if len(normalized) <= limit else f"{normalized[: limit - 1]}…"


def _anchor(prefix: str, category: str) -> str:
    normalized = (
        category.lower()
        .replace("++", "-plus-plus")
        .replace("#", "-sharp")
        .replace("+", "-plus")
    )
    slug = re.sub(r"[^a-z0-9]+", "-", normalized).strip("-") or "others"
    return f"{prefix}-{slug}"


def _build_visualizations(metadata: Mapping[str, Any]) -> List[str]:
    """Generate Markdown Mermaid charts and progress bar tables."""
    analytics = metadata.get("analytics")
    if not analytics or not isinstance(analytics, dict):
        return []

    lines = [
        "## 📊 數據圖表與統計視覺化",
        "",
    ]

    # 1. Mermaid Pie Chart for Top 10 Topics
    top_topics = analytics.get("topTopics", [])
    if top_topics:
        lines.extend([
            "### 熱門 Topic 覆蓋 (Top 10)",
            "",
            "```mermaid",
            "pie title 熱門 Topic 覆蓋 Top 10",
        ])
        for item in top_topics[:10]:
            tpc = item.get("topic", "")
            cnt = item.get("count", 0)
            clean_tpc = tpc.replace('"', "'")
            lines.append(f'    "{clean_tpc}" : {cnt}')
        lines.extend(["```", ""])

    # 2. Mermaid Pie Chart for Top 10 Languages
    breakdown = analytics.get("languageBreakdown", {})
    if breakdown:
        top_langs = list(breakdown.items())[:10]
        lines.extend([
            "### 程式語言分佈 (Top 10)",
            "",
            "```mermaid",
            "pie title 程式語言分佈 Top 10",
        ])
        for lang, data in top_langs:
            cnt = data.get("count", 0)
            clean_lang = lang.replace('"', "'")
            lines.append(f'    "{clean_lang}" : {cnt}')
        lines.extend(["```", ""])

    # 3. Progress Bar Table for Top Topics
    if top_topics:
        total_repos = analytics.get("totalCount") or 1
        lines.extend([
            "### 熱門 Topic 涵蓋專案進度條",
            "",
            "| Topic 標籤 | 涵蓋專案數 | 視覺化進度條 |",
            "| :--- | :---: | :--- |",
        ])
        for item in top_topics[:10]:
            tpc = item.get("topic", "")
            cnt = item.get("count", 0)
            pct = (cnt / total_repos) * 100.0
            bar_len = int(round(pct / 2.5))
            bar_str = "█" * max(1, bar_len) if cnt > 0 else "░"
            lines.append(f"| **#{tpc}** | {cnt} 筆 ({pct:.1f}%) | `{bar_str}` |")
        lines.append("")

    return lines


class IRenderer(ABC):
    """Renderer abstraction used by the synchronization controller."""

    @abstractmethod
    def render(
        self,
        categorized: Dict[str, List[Repository]],
        title: str = "GitHub Stars",
        metadata: Optional[Mapping[str, Any]] = None,
    ) -> str:
        """Render a categorized repository mapping."""


class MarkdownTopicRenderer(IRenderer):
    """Render project README grouped by Topic (Topic-focused main overview)."""

    def render(
        self,
        categorized: Dict[str, List[Repository]],
        title: str = "Andy87877 的 GitHub Stars",
        metadata: Optional[Mapping[str, Any]] = None,
    ) -> str:
        metadata = metadata or {}
        count = int(metadata.get("repositoryCount") or sum(map(len, categorized.values())))
        generated_at = metadata.get("generatedAt", "尚未同步")
        formatted_updated_at = metadata.get("formattedUpdatedAt", generated_at)
        profile_url = metadata.get(
            "profileUrl", "https://github.com/Andy87877?tab=stars"
        )
        total_topics = int(metadata.get("totalTopicCount") or len(categorized))
        other_category = str(metadata.get("topicOtherCategory") or "other")
        focused_topics = int(
            metadata.get(
                "focusedTopicCount",
                sum(category != other_category for category in categorized),
            )
        )
        other_count = int(
            metadata.get(
                "otherRepositoryCount",
                len(categorized.get(other_category, [])),
            )
        )

        lines = [
            f"# {title}",
            "",
            (
                f"> 收錄 **{count}** 個公開 Star；"
                f"資料快照：`{formatted_updated_at}`。"
                f"來源：[Andy87877 的 GitHub Stars]({profile_url})。"
            ),
            "",
            "無資料庫的 GitHub Star 整理工具：Python 同步器抓取公開 Stars 並產出靜態資料與 OpenAPI 3.1 快照，"
            "網頁端提供 Table（預設）／星群關聯圖譜／Cards 三種檢視、預先索引即時搜尋、"
            "語言與聚焦 Topic 多選篩選（OR / AND）、多維統計分析、本機研究筆記、CSV 匯出與互動式 Swagger API 文件。",
            "",
        ]

        # Add visual diagrams and progress bar tables
        lines.extend(_build_visualizations(metadata))

        # Collect top 10 starred repositories for Showcase section
        seen_names: set[str] = set()
        all_repos: List[Repository] = []
        for repos in categorized.values():
            for repo in repos:
                if repo.full_name not in seen_names:
                    seen_names.add(repo.full_name)
                    all_repos.append(repo)
        top_starred = sorted(all_repos, key=lambda r: r.stars, reverse=True)[:10]

        if top_starred:
            lines.extend([
                "### ⭐ 收藏星數最高 Top 10 精選",
                "",
                "| 專案名稱 | 主要語言 | Stars ⭐ | 描述摘要 |",
                "| :--- | :---: | :---: | :--- |",
            ])
            for repo in top_starred:
                clean_desc = _clean_inline_text(repo.description, limit=120)
                lang_str = repo.language or "Others"
                lines.append(
                    f"| [{repo.full_name}]({repo.url}) | **{lang_str}** | `{repo.stars:,}` | {clean_desc} |"
                )
            lines.append("")

        lines.extend([
            "## 資料即時性與數據分析",
            "",
            "- 網站開啟時先顯示版本庫快照，再讀取 GitHub 公開 REST API 更新畫面；"
            "若 API 暫時不可用，會清楚標示目前仍是快照。",
            "- 點擊導覽列「📊 數據分析」可開啟數據 Dashboard，以視覺化圖表與進度條檢視"
            "程式語言分佈 (Top 10)、熱門 Topics (Top 15) 與 Star 年度收藏趨勢。",
            "- `Refresh GitHub Stars snapshot` workflow 每日 03:00（Asia/Taipei）及"
            "手動觸發同步本 README、`language.md` 與 `web/data/stars.json`。",
            "- 每次 push／pull request 都先執行 Robot 驗收；`main` 驗證成功"
            "後才打包純靜態網站並部署 GitHub Pages。",
            "- 同步採失敗關閉策略：API 錯誤、分頁不完整或取得 0 筆時，不會覆寫"
            "上一份有效資料。",
            f"- 原始資料共有 **{total_topics}** 個 Topics；本 README 依 Focus Topic 原則精選 "
            f"**{focused_topics}** 個高頻標籤，未命中聚焦標籤的專案收進最底下的 `{other_category}` "
            f"（**{other_count}** 個 repositories）。",
            "",
            "## 特別感謝",
            "",
            "特別感謝 [goodjack/stars](https://github.com/goodjack/stars) 提供 "
            "GitHub Stars 自動擷取、分類並產生 Markdown 清單的實作靈感，讓我有"
            "這個專案的寫法；本專案再延伸為 OOP／SOLID／MVC 架構、Table 優先"
            "網站、數據分析 Dashboard、即時資料狀態與 Robot Framework 驗收。",
            "",
            "## 使用方式",
            "",
            "```powershell",
            "python -m pip install -r config/requirements.txt",
            "python main.py --username Andy87877",
            "python main.py --serve",
            "python main.py --analytics",
            "python main.py --export csv",
            "```",
            "",
            "瀏覽 `http://127.0.0.1:8000`（互動式 Swagger API 文件位於 `http://127.0.0.1:8000/swagger/` 或 `/docs`）。執行三層自動化測試（單元測試、效能基準測試與 Robot Framework 驗收測試）：",
            "",
            "```powershell",
            "python -m unittest discover -s tests/unit -v",
            "python -m unittest discover -s tests/api -v",
            "python -m unittest discover -s tests/performance -v",
            "python -m robot --outputdir artifacts/robot-reports tests",
            "```",
            "",
            "## 架構摘要",
            "",
            "- Python：`Repository` Model、`IAnalyticsCalculator`（8 維統計）、`IGraphBuilder`（倒排索引星群圖譜與 BFS 分群）、`OpenAPISpecBuilder`（OpenAPI 3.1）、`app/api/`（REST API 與 Swagger 伺服器）、可替換 GitHub Client／分類／渲染策略、`SyncController`、原子檔案發布器。",
            "- JavaScript：`StarModel`、`StarView`、`StarController` 前端 MVC，搭配 `web/js/services/`（`StorageService`、`GitHubDataSource`、`RepositoryQueryEngine`、`AnalyticsEngine`、`GraphEngine`、`CsvExportService`、`PerformanceMonitor`）與 `web/js/views/`（Table / Canvas 關聯圖譜 / Cards / 8 維分析），以及 `web/swagger/` 雙模式 Swagger UI。",
            "- 詳細設計、演進、待辦與協作規範分別見 `docs/architecture.md`、"
            "`docs/iterate.md`、`docs/task.md`、`docs/AGENT.md`。",
            "",
            "## 📄 授權條款 (License)",
            "",
            "本專案採用 [MIT License](LICENSE) 授權（Copyright (c) 2026 Andy87877 (Andy Hsieh)）。您可以自由使用、複製、修改與商業應用，但散布或再發布時須保留原作者版權聲明與授權條款。",
            "",
            "## 依 Focus Topic 瀏覽",
            "",
            "👉 **另有以主要程式語言分類的專屬文件**：[按主要程式語言瀏覽 (language.md)](language.md)",
            "",
        ])

        for category, repositories in categorized.items():
            anchor = _anchor("topic", category)
            lines.append(f"- [{category}（{len(repositories)}）](#{anchor})")

        lines.extend(["", "---", ""])
        for category, repositories in categorized.items():
            anchor = _anchor("topic", category)
            lines.extend([f'<a id="{anchor}"></a>', "", f"## {category}", ""])
            for repo in repositories:
                description = _clean_inline_text(repo.description)
                suffix = f" — {description}" if description else ""
                lines.append(f"- [{repo.full_name}]({repo.url}){suffix}")
            lines.append("")
        return "\n".join(lines)


class MarkdownLanguageRenderer(IRenderer):
    """Render language.md grouped by Primary Programming Language."""

    def render(
        self,
        categorized: Dict[str, List[Repository]],
        title: str = "Andy87877 的 GitHub Stars（依主要語言）",
        metadata: Optional[Mapping[str, Any]] = None,
    ) -> str:
        metadata = metadata or {}
        count = int(metadata.get("repositoryCount") or sum(map(len, categorized.values())))
        generated_at = metadata.get("generatedAt", "尚未同步")
        formatted_updated_at = metadata.get("formattedUpdatedAt", generated_at)
        profile_url = metadata.get(
            "profileUrl", "https://github.com/Andy87877?tab=stars"
        )

        lines = [
            f"# {title}",
            "",
            (
                f"> 收錄 **{count}** 個公開 Star；資料快照：`{formatted_updated_at}`。"
                f"來源：[Andy87877 的 GitHub Stars]({profile_url})。"
            ),
            "",
            "⬅ **回到 Topic 聚焦總覽**：[README.md (依 Focus Topic 瀏覽)](README.md)",
            "",
            "## 依主要語言瀏覽",
            "",
        ]

        for category, repositories in categorized.items():
            anchor = _anchor("language", category)
            lines.append(
                f"- [{category}（{len(repositories)}）](#{anchor})"
            )

        lines.extend(["", "---", ""])
        for category, repositories in categorized.items():
            anchor = _anchor("language", category)
            lines.extend([f'<a id="{anchor}"></a>', "", f"## {category}", ""])
            for repo in repositories:
                description = _clean_inline_text(repo.description)
                suffix = f" — {description}" if description else ""
                archived = " `Archived`" if repo.is_archived else ""
                lines.append(
                    f"- [{repo.full_name}]({repo.url}){archived}{suffix}"
                )
            lines.append("")

        lines.extend([
            "---",
            "",
            "## 📄 授權條款 (License)",
            "",
            "本專案採用 [MIT License](LICENSE) 授權（Copyright (c) 2026 Andy87877 (Andy Hsieh)）；散布與修改時請保留原作者版權聲明與授權條款。",
            "",
        ])

        return "\n".join(lines)


class JSONDatasetRenderer(IRenderer):
    """Render a de-duplicated repository array for the Web application."""

    def render(
        self,
        categorized: Dict[str, List[Repository]],
        title: str = "",
        metadata: Optional[Mapping[str, Any]] = None,
    ) -> str:
        seen_full_names: set[str] = set()
        unique_repositories: List[Repository] = []
        for repositories in categorized.values():
            for repository in repositories:
                if repository.full_name not in seen_full_names:
                    seen_full_names.add(repository.full_name)
                    unique_repositories.append(repository)
        unique_repositories.sort(
            key=lambda repository: repository.starred_at or "", reverse=True
        )
        return json.dumps(
            [repository.to_dict() for repository in unique_repositories],
            indent=2,
            ensure_ascii=False,
        )


class SyncMetadataRenderer:
    """Render synchronization provenance consumed by the website."""

    def render(self, metadata: Mapping[str, Any]) -> str:
        return json.dumps(dict(metadata), indent=2, ensure_ascii=False)
