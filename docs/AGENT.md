# GitHub-Star-Manager 協作規範

更新日期：2026-12-29

## 1. 根目錄不變量

根目錄的可見檔案只能有：

- `LICENSE`
- `README.md`
- `language.md`
- `main.py`

隱藏的 `.gitignore`、`.github/` 與必要的程式目錄不受此限制。新增文件必須放入 `docs/`；網站檔案放入 `web/`；依賴與工具設定放入 `config/`；測試放入 `tests/`（單元測試 `tests/unit/`、效能基準 `tests/performance/`、Robot Framework 驗收 `tests/*.robot`）。

## 2. 架構責任（MVC / OOP / SOLID）

- **Python Model**：`app/models/`，只封裝領域資料（`Repository`）。
- **Python Controller**：`app/controllers/`，透過建構子依賴注入（DIP）協調抓取、分類、數據分析、異動追蹤、視覺化渲染與原子發布。
- **Python Services**：`app/services/`，透過小型介面與策略實作 `IGitHubClient`、`ICategorizer`、`ITopicSelectionPolicy`、`IAnalyticsCalculator`、`IRenderer`、`IOutputPublisher`。
- **Web Model / Services / View / Controller**：
  - `web/js/app.js`：Composition Root，負責依賴注入組裝。
  - `web/js/models/StarModel.js`：狀態擁有者與 Facade，透過 DIP 委派給專責服務。
  - `web/js/services/`：`StorageService`、`GitHubDataSource`、`RepositoryQueryEngine`、`AnalyticsEngine`、`CsvExportService`、`PerformanceMonitor`。
  - `web/js/views/`：`ViewHelpers`、`RepositoryRenderer`（`TableViewRenderer` / `CardViewRenderer` 策略）、`AnalyticsRenderer`、`StarView`（分區髒檢查協調器）。
  - `web/js/controllers/StarController.js`：事件委派、`requestAnimationFrame` 排程、被動捲動監聽與快捷鍵控制。
- `main.py` 只負責 CLI 組裝（支援 `--analytics`, `--export`）與服務 `web/`，不得承擔分類或 DOM 邏輯。

修改時嚴守 OOP、SOLID、MVC；禁止將 API、DOM、儲存與領域規則混進同一個類別。

## 3. 視覺與零卡頓紅線（EE/CS Light Schematic）

- 預設主題為**亮色電資工程藍圖（`data-theme="light"`）**，深色示波器模式為副主題（`data-theme="dark"`）。
- 嚴禁在滾動容器或重複元件（`.repo-card`、`.stat-card`、`.navbar`、`.toolbar`、Table 列）使用 `backdrop-filter:` 或泛用的 `transition: all`。
- 清單與卡片維持 `content-visibility: auto` 與 `contain: layout style`，`Intl.DateTimeFormat` 必須於模組層級快取，捲動監聽必須使用 `{ passive: true }` 與 `requestAnimationFrame` 節流。

## 4. 產物與來源

執行 `python main.py --username Andy87877` 會產生：

- `README.md`
- `language.md`
- `web/data/stars.json`
- `web/data/sync-meta.json`

同步失敗、分頁不完整或零筆資料時不得覆寫上一份有效產物。Robot 的 Mock 輸出只能寫入 `artifacts/test-generated/`，測試報告與效能報表統一儲存於 `artifacts/robot-reports/` 與 `artifacts/perf-reports/`。

## 5. 文件同步

每次功能、架構、視覺系統或路徑變更都要邊改邊同步更新：

- `README.md`
- `docs/architecture.md`
- `docs/iterate.md`
- `docs/task.md`
- 本檔 `docs/AGENT.md`（若協作規則、效能紅線或驗證指令有變）

README 必須保留對 [goodjack/stars](https://github.com/goodjack/stars) 的特別感謝與 CC0-1.0 授權宣告。

## 6. 三層驗證指令

```powershell
python -m pip install -r config/requirements.txt
python -m unittest discover -s tests/unit -v
python -m unittest discover -s tests/performance -v
python -m robot --outputdir artifacts/robot-reports tests
python main.py --analytics
python main.py --serve
```

交付前至少確認：

- Python 單元測試（23 項）全數通過。
- 效能基準測試（7 項，含 5,000 筆壓測 SLA 與前端防卡頓契約）全數通過。
- Robot Framework 驗收測試（42 項）全數通過。
- `web/index.html` 以亮色電資電路藍圖風格載入，所有模塊切換（搜尋、多選語言／Topic 與 OR/AND 邏輯閘、Table/Cards 切換、分頁、頻譜數據分析與點擊篩選、筆記與快捷鍵 Modal、深／淺主題切換）流暢無卡頓，且頁尾載有 Andy87877 CC0-1.0 徽章與宣告。
- Table 為新使用者預設，Cards 明確偏好可還原。
- 390px 下整頁不水平溢位，Table 僅在自身容器內捲動，console 無 error／warning。
- 根目錄沒有散落測試報告或額外可見檔案（僅有 `LICENSE`, `README.md`, `language.md`, `main.py`）。
- 未經使用者要求，不執行 `git push`（若使用者明確指示 push 至 `main`，則須確認 GitHub Actions CI/CD 執行成功）。
