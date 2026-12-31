# GitHub-Star-Manager 協作規範

更新日期：2026-12-31

## 1. 根目錄不變量

根目錄的可見檔案只能有：

- `LICENSE`（MIT License，Copyright (c) 2026 Andy87877 (Andy Hsieh)）
- `README.md`
- `language.md`
- `main.py`

隱藏的 `.gitignore`、`.github/` 與必要的程式目錄不受此限制。新增文件放入 `docs/`；網站與靜態 OpenAPI/Swagger 檔案放入 `web/`；依賴放入 `config/`；測試依四層分類放入 `tests/`（單元 `tests/unit/`、Swagger API `tests/api/`、效能 `tests/performance/`、Robot 驗收 `tests/*.robot`）。

## 2. 架構責任（MVC / OOP / SOLID）

- **Python Model**：`app/models/`（`Repository`）。
- **Python Controller**：`app/controllers/sync_controller.py`，透過建構子 DIP 注入協調抓取、分類、8 維統計、星群圖譜、探索遊樂場、OpenAPI 產生、渲染與原子發布。
- **Python Services**：`app/services/`（`IGitHubClient`、`ICategorizer`、`ITopicSelectionPolicy`、`IAnalyticsCalculator`、`IGraphBuilder`、`IDiscoveryService`、`OpenAPISpecBuilder`、`IRenderer`、`IOutputPublisher`）。
- **Python REST API 層**：`app/api/`（`StarApiService`、`ApiRouter`、`server.py`），路由邏輯與 HTTP 傳輸解耦。
- **Web MVC + SOLID Services**：
  - `web/js/app.js`：Composition Root，負責依賴組裝。
  - `web/js/models/StarModel.js`：狀態擁有者與 Facade。
  - `web/js/services/`：`StorageService`、`GitHubDataSource`、`RepositoryQueryEngine`、`AnalyticsEngine`、`GraphEngine`、`DiscoveryEngine`、`CsvExportService`、`PerformanceMonitor`。
  - `web/js/views/`：`ViewHelpers`、`RepositoryRenderer`、`AnalyticsRenderer`、`GraphCanvasView`、`ExplorePlaygroundView`、`StarView`。
  - `web/js/controllers/StarController.js`：事件委派、rAF 排程、被動捲動監聽與快捷鍵控制。
  - `web/swagger/`：線上 Swagger UI 5 + 離線零依賴 OpenAPI 3.1 互動測試器。
- `main.py` 只負責 CLI 組裝（`--analytics`, `--export`, `--serve`），不得承擔領域規則或 DOM 邏輯。

## 3. 設計、零卡頓與授權紅線

- **授權條款**：全專案採 **MIT License**（`Copyright (c) 2026 Andy87877 (Andy Hsieh)`），允許商用與修改，散布或再發布時須保留作者版權聲明與授權條款；`LICENSE`、`README.md`、`language.md`、`web/index.html`、`web/api/openapi.json` 必須保持一致。
- **視覺風格**：預設亮色工程介面（`data-theme="light"`），初次訪問者可透過 `#onboardingBanner` 快速上手；嚴禁樣板科幻用語與過度 emoji。
- **效能紅線**：嚴禁在滾動容器與重複元件使用 `backdrop-filter:` 或 `transition: all`；清單與卡片維持 `content-visibility: auto` 與 `contain: layout style`；Canvas 圖譜於收斂後自動休眠（CPU 0%）；`Intl.DateTimeFormat` 採模組級快取；捲動監聽須設 `{ passive: true }`。
- **資料正確性**：所有圖譜邊、8 維分桶、6 軸雷達、尋寶路線、對決與比較皆須源自真實 `stars.json` 並通過數學不變量檢驗。

## 4. 產物與來源

執行 `python main.py --username Andy87877` 會原子發布：

- `README.md`、`language.md`
- `web/data/stars.json`、`web/data/sync-meta.json`
- `web/api/openapi.json`、`web/api/v1/{repositories,analytics,graph,discovery,meta}.json`

同步失敗、分頁不完整或零筆資料時不得覆寫有效產物。Mock 輸出僅寫入 `artifacts/test-generated/`，報告統一寫入 `artifacts/robot-reports/` 與 `artifacts/perf-reports/`。

## 5. 四層驗證指令

```powershell
python -m pip install -r config/requirements.txt
python -m unittest discover -s tests/unit -v
python -m unittest discover -s tests/api -v
python -m unittest discover -s tests/performance -v
python -m robot --outputdir artifacts/robot-reports tests
python main.py --analytics
python main.py --serve
```

交付前確認：

- 四層測試（單元 35 項、Swagger API 6 項、效能 10 項、Robot Framework 46 項）全數 100% PASS。
- 根目錄僅有 `LICENSE`、`README.md`、`language.md`、`main.py`；README 保留對 [goodjack/stars](https://github.com/goodjack/stars) 的致謝與 MIT License 聲明。
- 390px 手機版零水平溢位，console 0 error；未經使用者要求不執行 `git push`（若要求 push 至 `main` 則須確認 GitHub Actions CI/CD 全部通過）。
