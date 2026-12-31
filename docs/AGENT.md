# GitHub-Star-Manager 協作規範

更新日期：2026-12-31

## 1. 根目錄不變量

根目錄的可見檔案只能有：

- `LICENSE`
- `README.md`
- `language.md`
- `main.py`

隱藏的 `.gitignore`、`.github/` 與必要的程式目錄不受此限制。新增文件放入 `docs/`；網站與靜態 OpenAPI/Swagger 檔案放入 `web/`；依賴放入 `config/`；測試放入 `tests/`（單元測試 `tests/unit/`、效能基準 `tests/performance/`、Robot Framework 驗收 `tests/*.robot`）。

## 2. 架構責任（MVC / OOP / SOLID）

- **Python Model**：`app/models/`，只封裝領域資料（`Repository`）。
- **Python Controller**：`app/controllers/sync_controller.py`，透過建構子依賴注入（DIP）協調抓取、分類、8 維統計、星群圖譜建置、OpenAPI 產生、視覺化渲染與原子發布。
- **Python Services**：`app/services/`，以介面與策略實作 `IGitHubClient`、`ICategorizer`、`ITopicSelectionPolicy`、`IAnalyticsCalculator`、`IGraphBuilder`（`StarGraphBuilder`）、`OpenAPISpecBuilder`、`IRenderer`、`IOutputPublisher`。
- **Python REST API 層**：`app/api/`（`StarApiService`、`ApiRouter`、`server.py`），將路由邏輯與 HTTP 傳輸解耦以利快速單元測試與 Swagger 整合。
- **Web MVC + SOLID Services**：
  - `web/js/app.js`：Composition Root，負責依賴組裝。
  - `web/js/models/StarModel.js`：狀態擁有者與 Facade。
  - `web/js/services/`：`StorageService`、`GitHubDataSource`、`RepositoryQueryEngine`、`AnalyticsEngine`、`GraphEngine`、`CsvExportService`、`PerformanceMonitor`。
  - `web/js/views/`：`ViewHelpers`、`RepositoryRenderer`、`AnalyticsRenderer`、`GraphCanvasView`、`StarView`。
  - `web/js/controllers/StarController.js`：事件委派、`requestAnimationFrame` 排程、被動捲動監聽與快捷鍵控制。
  - `web/swagger/`：線上 Swagger UI 5 + 離線零依賴 OpenAPI 3.1 互動測試器。
- `main.py` 只負責 CLI 組裝（`--analytics`, `--export`, `--serve`），不得承擔領域規則或 DOM 邏輯。

## 3. 設計與零卡頓紅線

- 預設主題為**克制俐落的亮色工程介面（`data-theme="light"`）**，避免樣板科幻術語與過度 emoji 堆砌；深色為單幀瞬切副主題。
- 嚴禁在滾動容器或重複元件使用 `backdrop-filter:` 或 `transition: all`。
- 清單與卡片維持 `content-visibility: auto` 與 `contain: layout style`；Canvas 星群圖譜於物理收斂後（`alpha <= 0.004`）自動停止 rAF 迴圈（靜止 CPU 0%）；`Intl.DateTimeFormat` 採模組級快取；捲動監聽必須使用 `{ passive: true }`。
- 資料精確性紅線：所有圖譜邊與 8 維分析分桶皆須源自真實 `stars.json` 並符合數學不變量（握手定理 `sum(degree) == 2 * |E|`、所有分桶總和嚴格等於 `totalCount`）。

## 4. 產物與來源

執行 `python main.py --username Andy87877` 會原子發布：

- `README.md`、`language.md`
- `web/data/stars.json`、`web/data/sync-meta.json`
- `web/api/openapi.json`、`web/api/v1/{repositories,analytics,graph,meta}.json`

同步失敗、分頁不完整或零筆資料時不得覆寫上一份有效產物。Mock 輸出僅寫入 `artifacts/test-generated/`，報告寫入 `artifacts/robot-reports/` 與 `artifacts/perf-reports/`。

## 5. 文件同步

每次功能、架構、API 或視覺調整都要邊改邊同步更新：`README.md`、`docs/architecture.md`、`docs/iterate.md`、`docs/task.md`、`docs/AGENT.md`。README 必須保留對 [goodjack/stars](https://github.com/goodjack/stars) 的致謝與 CC0-1.0 授權宣告。

## 6. 三層驗證指令

```powershell
python -m pip install -r config/requirements.txt
python -m unittest discover -s tests/unit -v
python -m unittest discover -s tests/performance -v
python -m robot --outputdir artifacts/robot-reports tests
python main.py --analytics
python main.py --serve
```

交付前確認：

- 單元測試（31 項）、效能基準測試（9 項）、Robot Framework 測試（45 項）全數 100% PASS。
- `http://127.0.0.1:8000` Table（預設）／關聯圖譜／Cards、8 維深度分析、`/swagger/` 互動測試皆正常且 console 0 error。
- 390px 下整頁零水平溢位；根目錄僅有 `LICENSE`、`README.md`、`language.md`、`main.py`。
- 未經使用者要求不執行 `git push`；若使用者明確要求 push 至 `main`，須確認 GitHub Actions CI/CD 全部通過。
