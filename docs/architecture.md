# GitHub-Star-Manager 架構設計

更新日期：2026-12-29

## 1. 系統定位與真實邊界

GitHub-Star-Manager 是 **靜態 GitHub Pages 電資知識庫工作台 + Python ETL 產生器**，無資料庫與常駐後端服務。

系統提供兩條資料路徑：

1. **瀏覽器即時路徑**：開啟頁面後先以毫秒級速度渲染版本庫快照，再由 `GitHubDataSource`（含 `AbortController` 防競態機制）向 GitHub 公開 REST API 取得 `Andy87877` 當下公開 Stars。成功時 `SYS.SIGNAL` 綠燈標示「GitHub 即時資料」；失敗時保留快照並降級標示。
2. **版本庫快照路徑**：Python 同步器由本機、手動 workflow 或每日 03:00（Asia/Taipei）排程執行，產生 `README.md`（Topic 聚焦總覽）、`language.md`（主要程式語言分類）、`web/data/stars.json`、`web/data/sync-meta.json`。

## 2. 系統資料流

```mermaid
flowchart LR
    GH["GitHub Stars API"] --> PY["Python SyncController"]
    PY --> VALIDATE["完整分頁與非空驗證"]
    VALIDATE --> PUBLISH["AtomicFilePublisher"]
    PUBLISH --> README["README.md (Focus Topics)"]
    PUBLISH --> LANG["language.md (Languages)"]
    PUBLISH --> JSON["web/data/stars.json"]
    PUBLISH --> META["web/data/sync-meta.json"]
    JSON --> WEB["靜態 Web MVC + SOLID Services"]
    META --> WEB
    GH -->|"背景即時同步 (AbortController)"| WEB
    WEB --> NOTES["LocalStorageService (快取層 + localStorage)"]
```

`localStorage` 筆記與最愛標註僅存在本機瀏覽器，不會上傳 GitHub、JSON 或 Markdown。

## 3. 目錄與責任

```text
GitHub-Star-Manager/
├── LICENSE                                  # CC0-1.0 Universal 授權全文
├── README.md                                # 專案入口與 Focus Topic 總覽（含 Mermaid 圖表與 Top 10 Showcase）
├── language.md                              # 依主要程式語言分類清單
├── main.py                                  # CLI 與 web/ 預覽入口（--analytics, --export, --serve）
├── app/
│   ├── models/repository.py                 # 領域 Model（Repository）
│   ├── services/
│   │   ├── github_client.py                 # IGitHubClient + REST / GraphQL / Mock / Factory
│   │   ├── categorizers.py                  # ICategorizer + ITopicSelectionPolicy + FocusedTopicPolicy
│   │   ├── analytics.py                     # IAnalyticsCalculator + AnalyticsCalculator
│   │   ├── renderers.py                     # IRenderer + Markdown / JSON / Metadata Renderers
│   │   └── publisher.py                     # IOutputPublisher + AtomicFilePublisher
│   └── controllers/sync_controller.py       # SyncController（全建構子 DIP 依賴注入）
├── web/
│   ├── index.html                           # EE/CS Light Schematic 靜態入口
│   ├── css/style.css                        # 亮色電路藍圖 + 深色示波器設計系統（零 backdrop-filter）
│   ├── data/
│   │   ├── stars.json                       # 可發布快照
│   │   └── sync-meta.json                   # 時間、來源、筆數與 analytics 快照
│   └── js/
│       ├── app.js                           # Composition Root（前端 DIP 組裝入口）
│       ├── models/
│       │   └── StarModel.js                 # 領域狀態 Store 與版本計數器（Dirty-Check 依據）
│       ├── services/
│       │   ├── StorageService.js            # IStorageService / LocalStorageService（含記憶體快取） / MemoryStorageService
│       │   ├── GitHubDataSource.js          # IRepositoryDataSource / GitHubDataSource（含 AbortController）
│       │   ├── RepositoryQueryEngine.js     # 預先索引查詢引擎 + SORT_STRATEGIES + FocusedTopicPolicy
│       │   ├── AnalyticsEngine.js           # 記憶化頻譜與雙軸時間軸統計引擎
│       │   ├── CsvExportService.js          # 公式前綴轉義 RFC-4180 CSV 匯出服務
│       │   └── PerformanceMonitor.js        # 高精度計時與 rAF 畫面合併排程器
│       ├── views/
│       │   ├── ViewHelpers.js               # 模組級快取 Intl.DateTimeFormat、XSS 轉義、電資語言色票
│       │   ├── RepositoryRenderer.js        # TableViewRenderer / CardViewRenderer 策略渲染器
│       │   ├── AnalyticsRenderer.js         # 互動頻譜條 + 雙軸示波器直方圖渲染器
│       │   └── StarView.js                  # 分區髒檢查局部重繪 View 協調器
│       └── controllers/
│           └── StarController.js            # 事件委派、rAF 渲染佇列、被動捲動監聽與快捷鍵組
├── docs/
│   ├── AGENT.md
│   ├── architecture.md
│   ├── iterate.md
│   └── task.md
├── config/requirements.txt
├── tests/
│   ├── unit/                                # 23 項 Python 單元測試（unittest）
│   ├── performance/                         # 7 項高規模效能壓測與防卡頓 SLA 測試
│   ├── test_helper.py                       # Robot Python 橋接器
│   └── *.robot                              # 42 項 Robot Framework 驗收測試
├── .github/workflows/
│   ├── ci-pages.yml                         # Unit + Performance + Robot CI 驗證後部署純靜態 Pages
│   └── schedules.yml                        # 每日三層測試先行、再同步提交快照
└── artifacts/                               # 本機測試、Robot 與效能報表（.gitignore 排除）
```

## 4. MVC 與 OOP / SOLID 架構

### 4.1 Python 後端

| 原則 | 落實方式 |
|---|---|
| **SRP** | Client 僅負責傳輸；Categorizer 僅負責分類；AnalyticsCalculator 僅計算指標；Renderer 僅格式化；Publisher 僅原子寫入 |
| **OCP** | 新增 API Client、分類策略、Topic 政策、分析器或渲染器無須修改現有類別 |
| **LSP** | `GitHubRESTClient`、`GitHubGraphQLClient`、`MockGitHubClient` 皆可互換實作 `IGitHubClient`；`AnalyticsCalculator` 可替換任何 `IAnalyticsCalculator` |
| **ISP** | `IGitHubClient`、`ICategorizer`、`ITopicSelectionPolicy`、`IAnalyticsCalculator`、`IRenderer`、`IOutputPublisher` 均為精簡單一介面 |
| **DIP** | `SyncController` 建構子接受所有抽象介面注入，高層調度不直接綁定具體實作 |

### 4.2 Web 前端（MVC + SOLID Services）

```mermaid
classDiagram
    class app_js["app.js (Composition Root)"]
    class StarController
    class StarModel
    class StarView
    class IStorageService
    class LocalStorageService
    class MemoryStorageService
    class GitHubDataSource
    class RepositoryQueryEngine
    class AnalyticsEngine
    class CsvExportService
    class PerformanceMonitor
    class TableViewRenderer
    class CardViewRenderer
    class AnalyticsRenderer

    app_js --> StarModel
    app_js --> StarView
    app_js --> StarController
    StarController --> StarModel
    StarController --> StarView
    StarController --> PerformanceMonitor
    StarModel --> IStorageService
    StarModel --> GitHubDataSource
    StarModel --> RepositoryQueryEngine
    StarModel --> AnalyticsEngine
    StarModel --> CsvExportService
    StarModel --> PerformanceMonitor
    IStorageService <|.. LocalStorageService
    IStorageService <|.. MemoryStorageService
    StarView --> TableViewRenderer
    StarView --> CardViewRenderer
    StarView --> AnalyticsRenderer
    StarView --> PerformanceMonitor
```

## 5. 電資亮色視覺系統（EE/CS Light Schematic）

- **主調（Light Primary）**：潔淨實驗室陶瓷白表面（`#ffffff`）搭配淡藍工程草圖底圖（`#f3f6fb`）與純 CSS 24px 點陣 + 96px 毫米網格，無昂貴背景模糊。
- **電資訊號色系**：電路導線鈷藍（`#0057ff`）為主訊號色、邏輯青（`#0284c7`）為輔助訊號、訊號綠（`#059669`）標示 `ACTIVE / LIVE`、鍍金銅（`#d97706`）標示最愛 ★、邏輯紅（`#dc2626`）標示錯誤。
- **副主題（Dark Oscilloscope）**：透過右上切換鈕或鍵盤 `d` 單幀瞬切至深色示波器分析儀配色（`#0b111c` 底色 + `#38bdf8` 訊號藍）。
- **資訊架構與辨識度**：
  - 客製 inline SVG 矽晶片 IC 星形標誌與 `EECS.KB` 識別徽章。
  - `SYS.SIGNAL` 硬體 LED 狀態列與即時延遲遙測徽章（`QUERY x.xms · DOM x.xms`）。
  - 4 通道遙測計數器（`CH-01 // NODES`、`CH-02 // STARS`、`CH-03 // STACKS`、`CH-04 // LOCAL`）。
  - `>_` 指令風格搜尋列（內建一鍵清除 `✕` 與 `/` 機械鍵帽提示）、熱門語言依專案數降冪排序之 `LANG BUS`、`TOPIC PINS`（支援多選 OR/AND 邏輯閘切換與點擊卡片標籤快速篩選）。
  - 互動式頻譜分析 Modal：點擊語言頻譜或 Topic 標籤直接套用篩選，並以純 CSS 直方圖呈現 Starred 與 Created 雙軸年度分佈。

## 6. 全模組零卡頓效能架構（Zero-Lag Engine）

針對原先版本常見卡頓根因逐一消除：

1. **零 `backdrop-filter` 合成負擔**：移除所有滾動面板與卡片的毛玻璃模糊濾鏡與 `transition: all`，避免捲動時 GPU 反覆重繪背景紋理。
2. **預先索引查詢引擎（`RepositoryQueryEngine`）**：於資料匯入時一次建立 `_baseSearchIndex`（小寫全文）、`_topicSet`（`O(1)` 集合查詢）、`_hasFocusedTopic` 與數值時間戳（`_starredTs`, `_createdTs`, `_updatedTs`），消除每次搜尋字串拼接與排序中 `O(N log N)` 次 `Date.parse()`。
3. **快取 `Intl.DateTimeFormat`（`ViewHelpers`）**：於模組載入時建立唯一實例，消除過往每列重建格式化器的 50–100ms 停頓。
4. **分區髒檢查局部重繪（`StarView._signatures`）與捲動位置保留**：僅重繪簽章變動的區段，避免切頁或狀態更新時反覆重建晶片列或重置水平捲動位置。
5. **`requestAnimationFrame` 合併排程與被動捲動監聽**：`PerformanceMonitor.scheduleFrame()` 合併同幀內連續狀態異動；回頂按鈕採 `{ passive: true }` + rAF 節流；清單列與卡片套用 `content-visibility: auto` 與 `contain: layout style`。
6. **記憶化分析與記憶體快取儲存**：`AnalyticsEngine` 依資料與筆記版本快取計算結果；`LocalStorageService` 以 `Map` 快取讀取，減少同步 I/O。

## 7. 發布安全不變量與資料策略

- GitHub HTTP／GraphQL 任一頁失敗或取得 0 筆時拋出錯誤，絕不覆寫上一份有效快照。
- `AtomicFilePublisher` 先寫入同目錄暫存檔並檢查路徑邊界，最後以 `os.replace` 原子替換。
- `FocusedTopicPolicy` 保留至少涵蓋 2 個專案、最多 30 個高頻聚焦 Topic，未命中者統一去重收至最底下的 `other`；全部原始 Topics 仍保存於 `stars.json` 與全文索引。

## 8. 三層自動化測試與 CI/CD 管線

| 測試層級 | 位置與指令 | 涵蓋範圍與最新實測 |
|---|---|---|
| **單元測試（Unit）** | `tests/unit/`<br>`python -m unittest discover -s tests/unit -v` | 23 項測試：Repository Model、Categorizers、FocusedTopicPolicy、IAnalyticsCalculator、Renderers、AtomicFilePublisher、REST/GraphQL Clients、SyncController DIP 與 Delta（~21ms） |
| **效能測試（Performance）** | `tests/performance/`<br>`python -m unittest discover -s tests/performance -v` | 7 項基準測試：183 筆真實快照（1.30ms）、5,000 筆分類（3.39ms）與統計（6.48ms）、2,000 筆渲染（32.52ms）與完整同步（44.74ms）、前端防卡頓 CSS/JS 不變量與 gzip 大小預算（27.7 KB < 35 KB） |
| **驗收測試（Robot Framework）** | `tests/*.robot`<br>`python -m robot --outputdir artifacts/robot-reports tests` | 42 項契約與端對端整合測試（涵蓋分類、渲染、CLI、根目錄不變量、CI 權限隔離、Web 無障礙、電資設計系統、SOLID 模組化、零卡頓引擎與自動串接單元／效能測試） |

`ci-pages.yml` 與 `schedules.yml` 皆於發布／部署前依序執行 Unit → Performance → Robot 三層驗證，僅在全數 PASS 後才打包 `web/` 部署至 GitHub Pages（`https://andy87877.github.io/GitHub-Star-Manager/`）或提交快照。

## 9. 安全、隱私與授權

- 前端僅讀取公開資料，不嵌入 Token；所有外部 URL 驗證為 `https:` 並加註 `noopener noreferrer`，動態文字完整 HTML Escape，CSV 匯出具備公式前綴（`=`, `+`, `-`, `@`）防禦。
- 本專案採用 **[CC0-1.0 Universal](LICENSE)** 授權，頁尾與 Markdown 文件完整標示 Andy87877 版權與授權聲明。
