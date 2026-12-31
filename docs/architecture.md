# GitHub-Star-Manager 架構設計

更新日期：2026-12-31

## 1. 系統定位與資料路徑

GitHub-Star-Manager 是 **靜態 GitHub Pages 應用 + Python ETL 與本地 OpenAPI 3.1 REST API 伺服器**，無資料庫依賴。

1. **瀏覽器即時路徑**：載入頁面對映版本庫快照後，由 `GitHubDataSource`（含 `AbortController`）向 GitHub 公開 REST API 取得 `Andy87877` 最新公開 Stars；失敗時降級保留快照。
2. **版本庫快照與靜態 API 路徑**：Python `SyncController` 原子發布 `README.md`、`language.md`、`web/data/{stars,sync-meta}.json` 與 `web/api/{openapi.json, v1/*.json}`，使 **GitHub Pages 靜態託管環境下也能直接操作 Swagger UI 的 Try it out**。
3. **本機即時查詢 API 路徑**：執行 `python main.py --serve` 啟動 `app/api/server.py`，除提供靜態網站與 `/swagger/`（別名 `/docs`）外，亦動態支援 `/api/v1/repositories`（搜尋／篩選／分頁）、`/api/v1/repositories/{owner}/{name}`（單一專案與星群鄰居）、`/api/v1/analytics` 與 `/api/v1/graph` 參數化即時計算。

## 2. 系統資料流

```mermaid
flowchart LR
    GH["GitHub Stars API"] --> PY["Python SyncController"]
    PY --> ANALYTICS["AnalyticsCalculator (8 維統計)"]
    PY --> GRAPH["StarGraphBuilder (倒排索引圖譜)"]
    PY --> OPENAPI["OpenAPISpecBuilder (OAS 3.1)"]
    PY --> PUBLISH["AtomicFilePublisher"]
    PUBLISH --> MD["README.md / language.md"]
    PUBLISH --> SNAP["web/data/stars.json + sync-meta.json"]
    PUBLISH --> APIJSON["web/api/openapi.json + web/api/v1/*.json"]
    SNAP --> WEB["Web MVC (Table / Canvas 圖譜 / Cards / 8 維分析)"]
    APIJSON --> SWAGGER["web/swagger/ (Swagger UI 5 + 離線測試器)"]
    SNAP --> APISRV["app/api/ (ApiRouter + StarApiService)"]
    APISRV --> SWAGGER
    GH -->|"背景即時同步"| WEB
```

## 3. 目錄與責任

```text
GitHub-Star-Manager/
├── LICENSE                                  # CC0-1.0 Universal 授權全文
├── README.md                                # Focus Topic 總覽（含 Mermaid 圖表與 Top 10 Showcase）
├── language.md                              # 主要程式語言分類清單
├── main.py                                  # CLI 與整合 Web + Swagger API 預覽入口
├── app/
│   ├── models/repository.py                 # Repository 領域 Model
│   ├── services/
│   │   ├── github_client.py                 # IGitHubClient + REST / GraphQL / Mock / Factory
│   │   ├── categorizers.py                  # ICategorizer + ITopicSelectionPolicy + FocusedTopicPolicy
│   │   ├── analytics.py                     # IAnalyticsCalculator + 8 維精確統計引擎
│   │   ├── graph_builder.py                 # IGraphBuilder + StarGraphBuilder（倒排索引 + BFS 分群）
│   │   ├── openapi_spec.py                  # OpenAPI 3.1.0 單一真相規格產生器
│   │   ├── renderers.py                     # Markdown / JSON / Metadata 渲染器
│   │   └── publisher.py                     # IOutputPublisher + AtomicFilePublisher
│   ├── api/
│   │   ├── service.py                       # StarApiService（mtime 快取、查詢、圖譜與統計服務）
│   │   ├── router.py                        # ApiRouter（與 HTTP 解耦之路由控制器）
│   │   └── server.py                        # 整合靜態檔、CORS、/docs 與 /api/* 之 HTTP 伺服器
│   └── controllers/sync_controller.py       # SyncController（全建構子 DIP 注入）
├── web/
│   ├── index.html                           # 亮色工程工作台入口（Table / 關聯圖譜 / Cards）
│   ├── css/style.css                        # 亮色精準草圖與深色副主題（零 backdrop-filter）
│   ├── swagger/
│   │   ├── index.html                       # Swagger UI 5 入口頁
│   │   └── explorer.js                      # 線上載入 + 離線零依賴 OpenAPI 3.1 互動測試器
│   ├── api/
│   │   ├── openapi.json                     # OpenAPI 3.1.0 規格書
│   │   └── v1/{repositories,analytics,graph,meta}.json
│   ├── data/{stars,sync-meta}.json
│   └── js/
│       ├── app.js                           # Composition Root（前端 DIP 組裝）
│       ├── models/StarModel.js              # 領域狀態 Store 與版本計數器
│       ├── services/
│       │   ├── StorageService.js            # IStorageService / LocalStorageService / MemoryStorageService
│       │   ├── GitHubDataSource.js          # Snapshot + Live REST API（AbortController）
│       │   ├── RepositoryQueryEngine.js     # 預先索引查詢與 OCP 排序策略
│       │   ├── AnalyticsEngine.js           # 記憶化 8 維多維統計引擎
│       │   ├── GraphEngine.js               # 與後端演算法完全一致之前端星群圖譜引擎
│       │   ├── CsvExportService.js          # 公式防禦 RFC-4180 CSV 匯出
│       │   └── PerformanceMonitor.js        # 高精度計時與 rAF 合併排程
│       ├── views/
│       │   ├── ViewHelpers.js               # 模組級快取 Intl.DateTimeFormat 與 XSS 轉義
│       │   ├── RepositoryRenderer.js        # TableViewRenderer / CardViewRenderer 策略
│       │   ├── AnalyticsRenderer.js         # 8 維統計與多指標互動視覺化
│       │   ├── GraphCanvasView.js           # HiDPI HTML5 Canvas 力導向星群圖譜 + 右側檢視器
│       │   └── StarView.js                  # 分區髒檢查 View 協調器
│       └── controllers/StarController.js    # 事件委派、rAF 渲染、被動捲動與快捷鍵
├── docs/{AGENT,architecture,iterate,task}.md
├── config/requirements.txt
├── tests/
│   ├── unit/                                # 31 項 Python 單元測試
│   ├── performance/                         # 9 項高規模壓測與防卡頓 SLA 測試
│   └── *.robot                              # 45 項 Robot Framework 驗收測試
└── .github/workflows/{ci-pages,schedules}.yml
```

## 4. 星群關聯圖譜演算法與資料正確性

前後端（`StarGraphBuilder` 與 `GraphEngine.js`）採用完全一致之確定性倒排索引演算法，所有邊均源自真實專案中繼資料：

- **權重計分**：共同 GitHub Topic 每個 `+3`、同作者／組織 `+4`、同主要程式語言（可選，排除 `Others`）`+1`。
- **防過度稠密與 O(N log N) 擴展**：對單桶超過 80 筆之極端高密度資料採星數排序滑動視窗配對；所有候選邊採每節點 Top-K 聯集修剪（預設 8 條），保留每個節點最強關聯且維持嚴格無向對稱。
- **數學不變量（單元與 Robot 雙重驗證）**：
  - 握手定理：`sum(node.degree) == 2 * len(edges)`。
  - 無自環、無重複無向邊、無幽靈節點，且每條邊之 `sharedTopics`、`sameOwner`、`weight` 皆與原始 `stars.json` 精確相符。
  - BFS 連通分量計算 `clusterId`，任一邊之兩端點必定屬於同一群集。
- **Canvas 零卡頓設計（`GraphCanvasView.js`）**：
  - 依群集決定性初始分佈 + 50 步同步暖機（首次顯示即具結構）；物理計算採空間網格加速並在 `alpha <= 0.004` 自動停止 rAF（靜止 CPU 0%）；標籤採螢幕空間碰撞盒去重防疊字；離開圖譜模式自動 `unmount()` 釋放迴圈。

## 5. 多維精確統計分析（8 大維度）

前後端（`AnalyticsCalculator` 與 `AnalyticsEngine.js`）同步計算 8 大維度，所有分桶總和嚴格等於 `totalCount`：

1. **核心分佈指標**：專案數、活躍／封存率、累計 Stars、平均／**中位數（Median）**／**P90 Stars**、**平均 Fork/Star 比率**、獨立作者數。
2. **程式語言多指標分析**：支援即時切換「專案數」、「累計 Stars」與「平均 Stars」，點擊直接篩選。
3. **星等對數規模區間**：`< 100`、`100–999`、`1k–9.9k`、`10k–49.9k`、`50k+`。
4. **維護活躍度健康分層**：近 30 天、31–90 天、3–12 個月、逾 1 年未更新、已封存。
5. **收藏距創建年齡分佈**：計算 `starredAt - createdAt` 中位天數與 5 階段（新星發掘至經典專案）。
6. **常收錄作者／組織排行**：點擊直接搜尋該作者所有收藏專案。
7. **Topic 覆蓋與共現配對矩陣**：列出最常同時出現的 Topic 雙標籤，點擊直接套用 `AND` 篩選。
8. **雙軸年度與近期月度直方圖 + 星群樞紐排行**：點擊樞紐節點直接切換至關聯圖譜定位檢視。

## 6. Swagger OpenAPI 3.1 與 REST API

- 規格書：`web/api/openapi.json`（OpenAPI `3.1.0`），由 `OpenAPISpecBuilder` 統一產生。
- 互動介面：`web/swagger/index.html`（本機別名 `/docs`、`/swagger/`），線上載入 Swagger UI 5，離線自動降級為內建零依賴 OpenAPI 3.1 互動測試器。
- 端點涵蓋 **Static Snapshot API**（`/api/v1/{meta,repositories,analytics,graph}.json`，GitHub Pages 可直接實測）與 **Live Query API**（`/api/v1/health`, `/api/v1/meta`, `/api/v1/repositories`, `/api/v1/repositories/{owner}/{name}`, `/api/v1/analytics`, `/api/v1/graph`）。

## 7. 三層自動化測試與 CI/CD 管線

| 層級 | 數量 | 涵蓋範圍與最新實測 |
|---|---|---|
| **單元測試 (`tests/unit/`)** | 31 項 | Model、Categorizers、8 維 Analytics 數學不變量、StarGraphBuilder 握手定理與真實邊驗證、Renderers、AtomicFilePublisher、REST/GraphQL Clients、OpenAPI 3.1、ApiRouter 與真實 HTTP 伺服器 |
| **效能測試 (`tests/performance/`)** | 9 項 | 184 筆真實全管線（`8.62ms`）、1,000 節點圖譜（`144.74ms`）、5,000 筆分類（`4.32ms`）與 8 維分析（`36.69ms`）、2,000 筆完整同步（`521.86ms`）、API 路由 100 次混合查詢平均（`1.43ms/req`）、前端防卡頓紅線與 gzip 體積預算（`44.8 KB < 50 KB`） |
| **Robot Framework (`tests/*.robot`)** | 45 項 | 分類、渲染、CLI、根目錄不變量、CI 權限隔離、Web 契約、星群圖譜、8 維分析、Swagger/OpenAPI 靜態快照一致性、去 AI 味契約與單元／效能測試整合 |

`ci-pages.yml` 與 `schedules.yml` 均於部署或自動同步前完整執行 Unit → Performance → Robot → 快照與 OpenAPI 一致性驗證。
