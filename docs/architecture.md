# GitHub-Star-Manager 架構設計

更新日期：2026-12-31

## 1. 系統定位與資料路徑

GitHub-Star-Manager 是 **靜態 GitHub Pages 互動知識庫 + Python ETL 與本機 OpenAPI 3.1 REST API 伺服器**，無資料庫依賴，採 **MIT License** 授權（`Copyright (c) 2026 Andy87877 (Andy Hsieh)`，使用與散布時須保留作者署名與授權條款）。

1. **瀏覽器即時路徑**：載入頁面先顯示版本庫快照，再透過 `GitHubDataSource`（含 `AbortController`）向 GitHub 公開 REST API 取得最新公開 Stars；失敗時保留快照並降級標示。
2. **版本庫快照與靜態 API 路徑**：Python `SyncController` 原子發布 `README.md`、`language.md`、`web/data/{stars,sync-meta}.json` 與 `web/api/{openapi.json, v1/{repositories,analytics,graph,discovery,meta}.json}`，讓 GitHub Pages 上開啟 Swagger UI 即可直接執行 **Try it out**。
3. **本機即時查詢 API 路徑**：`python main.py --serve` 啟動 `app/api/server.py`，除提供靜態網站與 `/swagger/`（別名 `/docs`）外，亦支援動態查詢 `/api/v1/health`、`/api/v1/meta`、`/api/v1/repositories`、`/api/v1/repositories/{owner}/{name}`、`/api/v1/analytics`、`/api/v1/graph`、`/api/v1/discovery`、`/api/v1/duel` 與 `/api/v1/compare`。

## 2. 系統資料流

```mermaid
flowchart LR
    GH["GitHub Stars API"] --> PY["Python SyncController"]
    PY --> ANALYTICS["AnalyticsCalculator (8 維統計)"]
    PY --> GRAPH["StarGraphBuilder (倒排索引圖譜)"]
    PY --> DISC["StarDiscoveryService (尋寶/雷達/對決/比較)"]
    PY --> OPENAPI["OpenAPISpecBuilder (OAS 3.1 / MIT)"]
    PY --> PUBLISH["AtomicFilePublisher"]
    PUBLISH --> MD["README.md / language.md"]
    PUBLISH --> SNAP["web/data/stars.json + sync-meta.json"]
    PUBLISH --> APIJSON["web/api/openapi.json + web/api/v1/*.json"]
    SNAP --> WEB["Web MVC (Table / 關聯圖譜 / 探索遊樂場 / Cards / 8 維分析)"]
    APIJSON --> SWAGGER["web/swagger/ (Swagger UI 5 + 離線測試器)"]
    SNAP --> APISRV["app/api/ (ApiRouter + StarApiService)"]
    APISRV --> SWAGGER
    GH -->|"背景即時同步"| WEB
```

## 3. 目錄與責任

```text
GitHub-Star-Manager/
├── LICENSE                                  # MIT License (Copyright (c) 2026 Andy87877 (Andy Hsieh))
├── README.md                                # Focus Topic 總覽（Mermaid 圖表 + Top 10 Showcase）
├── language.md                              # 主要程式語言分類清單
├── main.py                                  # CLI 與整合 Web + Swagger API 伺服器入口
├── app/
│   ├── models/repository.py                 # Repository 領域 Model
│   ├── services/
│   │   ├── github_client.py                 # IGitHubClient + REST / GraphQL / Mock / Factory
│   │   ├── categorizers.py                  # ICategorizer + ITopicSelectionPolicy + FocusedTopicPolicy
│   │   ├── analytics.py                     # IAnalyticsCalculator + 8 維精確統計引擎
│   │   ├── graph_builder.py                 # IGraphBuilder + StarGraphBuilder（倒排索引 + BFS）
│   │   ├── discovery.py                     # IDiscoveryService + StarDiscoveryService（尋寶/雷達/對決/比較）
│   │   ├── openapi_spec.py                  # OpenAPI 3.1.0 單一真相規格產生器（MIT）
│   │   ├── renderers.py                     # Markdown / JSON / Metadata 渲染器
│   │   └── publisher.py                     # IOutputPublisher + AtomicFilePublisher
│   ├── api/
│   │   ├── service.py                       # StarApiService（mtime 快取 + 查詢/圖譜/統計/探索）
│   │   ├── router.py                        # ApiRouter（與 HTTP 解耦之路由控制器）
│   │   └── server.py                        # 整合靜態網站、CORS、/docs 與 /api/* 之 HTTP 伺服器
│   └── controllers/sync_controller.py       # SyncController（全建構子 DIP 注入）
├── web/
│   ├── index.html                           # 亮色工作台（含初次訪客快速引導條與 MIT 頁尾）
│   ├── css/style.css                        # 亮色草圖紙與深色副主題（零 backdrop-filter）
│   ├── swagger/{index.html,explorer.js}     # Swagger UI 5 + 離線互動測試器
│   ├── api/
│   │   ├── openapi.json                     # OpenAPI 3.1.0 規格書（14 條路徑）
│   │   └── v1/{repositories,analytics,graph,discovery,meta}.json
│   ├── data/{stars,sync-meta}.json
│   └── js/
│       ├── app.js                           # Composition Root（前端 DIP 組裝）
│       ├── models/StarModel.js              # 領域狀態 Store、Trail 篩選與版本計數器
│       ├── services/
│       │   ├── StorageService.js            # IStorageService / LocalStorageService / MemoryStorageService
│       │   ├── GitHubDataSource.js          # Snapshot + Live REST API（AbortController）
│       │   ├── RepositoryQueryEngine.js     # 預先索引查詢與 OCP 排序策略
│       │   ├── AnalyticsEngine.js           # 記憶化 8 維多維統計引擎
│       │   ├── GraphEngine.js               # 與後端一致之前端星群圖譜引擎
│       │   ├── DiscoveryEngine.js           # 6 大主題尋寶路線、6 軸雷達、每日精選與星數對決
│       │   ├── CsvExportService.js          # 公式防禦 RFC-4180 CSV 匯出
│       │   └── PerformanceMonitor.js        # 高精度計時與 rAF 合併排程
│       ├── views/
│       │   ├── ViewHelpers.js               # 模組級快取 Intl.DateTimeFormat 與 XSS 轉義
│       │   ├── RepositoryRenderer.js        # TableViewRenderer / CardViewRenderer 策略
│       │   ├── AnalyticsRenderer.js         # 8 維統計與多指標互動視覺化
│       │   ├── GraphCanvasView.js           # HiDPI Canvas 力導向星群圖譜 + 右側檢視器
│       │   ├── ExplorePlaygroundView.js     # 互動對決、純 SVG 6 軸雷達圖、每日盲盒與主題尋寶
│       │   └── StarView.js                  # 分區髒檢查 View 協調器
│       └── controllers/StarController.js    # 事件委派、rAF 渲染、被動捲動與快捷鍵
├── docs/{AGENT,architecture,iterate,task}.md
├── config/requirements.txt
├── tests/
│   ├── unit/                                # 35 項 Python 單元測試
│   ├── api/                                 # 6 項獨立 Swagger OpenAPI 3.1 真實 HTTP 測試
│   ├── performance/                         # 10 項高規模壓測與防卡頓 SLA 測試
│   └── *.robot                              # 46 項 Robot Framework 驗收測試
└── .github/workflows/{ci-pages,schedules}.yml
```

## 4. 互動模組與初次訪客體驗

- **初次訪客 10 秒導覽條（`#onboardingBanner`）**：新訪客進站立即理解 4 種玩法（探索遊樂場、星群關聯圖譜、挖掘低調寶藏、8 維深度分析），一鍵直達核心功能；可隨時收合並以 `localStorage` 記憶偏好，也可從導覽列「快速導覽」再次展開。
- **探索遊樂場（`ExplorePlaygroundView.js` + `DiscoveryEngine.js`）**：
  - **誰的星星比較多（Star Duel）**：自真實收藏抽出星數絕不相同的兩筆專案猜高低，即時揭曉真實星數差、記錄連勝與歷史最高分，並可直接跳至星群圖檢視關聯。
  - **6 軸技術領域 SVG 雷達圖**：純內聯 SVG 繪製 `AI / LLM`、`Web / 前端`、`後端 / 工具 / CLI`、`系統 / 硬體 / 嵌入式`、`行動 / 跨平台`、`知識庫 / 教學 / 文件`，點擊任一維度立即篩選出對應專案。
  - **今日精選盲盒（Daily Pick）**：依當日日期（`YYYY-MM-DD`）決定性抽出每日焦點專案，支援再抽與星圖跳轉。
  - **6 大主題尋寶路線**：低調實用寶藏、高星經典專案、AI Agent 工具鏈、系統與硬體底層、台灣與校園開源足跡、近期新收錄，一鍵套用到 Table 清單。
- **星群關聯圖譜（`GraphCanvasView.js`）**：60fps HiDPI Canvas、物理收斂自動休眠（CPU 0%）、螢幕空間標籤防碰撞、拖曳／縮放／右側節點鄰居檢視器。

## 5. 四層自動化測試與 CI/CD 管線

| 測試層級 | 數量 | 驗證重點與最新實測 |
|---|---|---|
| **單元測試 (`tests/unit/`)** | 35 項 | Model、Categorizers、8 維 Analytics 數學不變量、StarGraphBuilder 握手定理與真實邊驗證、StarDiscoveryService（尋寶/雷達/對決/比較）、Renderers、Publisher、Clients、Router |
| **Swagger API 測試 (`tests/api/`)** | 6 項 | 啟動真實 HTTP 伺服器動態遍歷 `openapi.json` 全數 14 條端點，驗證 HTTP 200、JSON MIME、CORS、MIT 授權中繼資料、`/docs` 重導、篩選分頁、對決／比較、400/404/405 錯誤碼與靜態快照一致性 |
| **效能測試 (`tests/performance/`)** | 10 項 | 184 筆真實全管線（`8.21ms`）、1,000 筆圖譜（`133.65ms`）與探索（`10.20ms`）、5,000 筆分類（`4.37ms`）與分析（`36.69ms`）、2,000 筆全同步（`535.06ms`）、API 路由 100 次混合查詢平均（`1.35ms/req`）、前端防卡頓與 gzip 體積預算（`54.2 KB < 58 KB`） |
| **Robot Framework (`tests/*.robot`)** | 46 項 | 分類、渲染、CLI、根目錄不變量、MIT 授權契約、Web 無障礙／去 AI 味／SOLID／探索遊樂場契約，並自動整合執行單元、Swagger API 與效能套件 |

## 6. 授權與版權宣告

- 本專案採用 **[MIT License](LICENSE)** 授權，`Copyright (c) 2026 Andy87877 (Andy Hsieh)`。
- 允許自由使用、修改與商業應用，但散布或再發布本軟體及其衍生版本時，必須保留上述版權聲明與授權條款。
