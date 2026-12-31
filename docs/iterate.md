# GitHub-Star-Manager 迭代與決策紀錄 (Iteration Log)

## Iteration 1: 需求分析與系統設計
- **日期**: 2026-07-29
- **目標**: 詳細檢視 `README.md` 並設計企業級 GitHub Star 管理系統。
- **關鍵分析與發現**:
  - `goodjack/stars` 依賴 `starred` 套件透過 GitHub Actions 定期產生 `README.md` 與 `topics.md`。
  - `goodjack/stars` 的局限性：缺少搜尋 UI、無法記錄個人研究筆記、單一主要語言分類受限、Topic 冗餘度高、無視覺化探索介面。
- **架構決策**:
  - 打造 **GitHub-Star-Manager**（方案 C）：Python ETL 後端 + 人性化 Web 應用前端 + Robot Framework 自動化測試套件。
  - 採納 **OOP, SOLID 與 MVC** 架構設計原則。

---

## Iteration 2: 核心架構與活文件建立
- **日期**: 2026-07-29
- **目標**: 建立活文件體系 (`task.md`, `architecture.md`, `iterate.md`) 並定義 Python 後端介面。

---

## Iteration 3: 後端 ETL 引擎與 Mock 數據建置
- **日期**: 2026-07-29
- **目標**: 實作 Python 領域模型、GitHub Client、分類策略、渲染器與 CLI 入口。
- **關鍵行動**:
  - 實作 `Repository` 領域實體。
  - 實作 `IGitHubClient` 介面、`GitHubGraphQLClient` 與 `MockGitHubClient`。
  - 實作 `LanguageCategorizer` 與 `TopicCategorizer` 策略類別。
  - 解決 Windows 主機 CP950 Unicode 控制台輸出字元問題。

---

## Iteration 4: 人性化 Web 應用前端開發
- **日期**: 2026-07-29
- **目標**: 實作前端 MVC 結構 (`StarModel`, `StarView`, `StarController`) 與 Glassmorphism 設計系統。
- **關鍵行動**:
  - 設計 `css/style.css` 主題變數與視覺元件。
  - 實作即時全文搜尋、標籤篩選、`localStorage` 筆記持久化、隨機推薦與 CSV 匯出功能。

---

## Iteration 5: Robot Framework 自動化測試套件
- **日期**: 2026-07-29
- **目標**: 撰寫 `.robot` 測試檔案驗證分類、渲染器與 CLI 指令。
- **關鍵行動**:
  - 建立 `tests/test_categorization.robot` 與 `tests/test_renderers.robot`。
  - 建立 `tests/test_helper.py` 處理 `sys.path` 導入問題。
  - 測試完全通過。

---

## Iteration 6: Andy87877 Live Star 同步與每日 GitHub Actions 自動化
- **日期**: 2026-07-29
- **目標**: 同步 `Andy87877` (`https://github.com/Andy87877?tab=stars`) 的真實 Star 資料，並新增 GitHub Actions 每日自動化 Workflow。
- **關鍵行動**:
  - 實作 `GitHubRESTClient` 與 `GitHubClientFactory`。
  - 建立 `.github/workflows/schedules.yml` (Cron 00:30 UTC / 08:30 TST)。
  - 成功抓取 `Andy87877` 的 151 個真實 Star 專案。

---

## Iteration 7: Git 版控與 .gitignore 規則設定
- **日期**: 2026-07-29
- **目標**: 設定 `.gitignore` 排除測試報告 (`log.html`, `output.xml`, `report.html`)、Python 快取與暫存檔。

---

## Iteration 8: 預設繁體中文 UI 與亮色主題 (Light Theme) 調整
- **日期**: 2026-07-29
- **目標**: 調整 Web UI 與產出 Markdown 為預設繁體中文介面，並將預設主題設定為亮色模式 (Light Theme)。
- **關鍵行動**:
  - 調整 `index.html` 預設標籤為 `<html lang="zh-TW" data-theme="light">`。
  - 全面將 UI 文字、搜尋框 Placeholder、按鈕、Modal、Toast 提示替換為繁體中文。
  - 調整 `style.css` 的 `:root` 主題變數為亮色基底。
  - 調整 `renderers.py` 產出繁體中文標題之 `README.md` 與 `topics.md`。
  - 重新執行 ETL 引擎，將 `Andy87877` 的 151 個真實專案以中文標題同步寫入 `README.md` 與 `topics.md`。
  - 更新測試套件斷言，全部 9 項 Robot Framework 測試持續 100% 通過。

---

## Iteration 9：資料真實性與發布安全修正

- **日期**：2026-07-29
- **觸發原因**：檢查發現 workflow 先產生真實資料，再由 Mock Robot 測試於根目錄覆寫成 3 筆假資料，最後把假資料提交。
- **已完成**：
  - Mock CLI 測試改寫至 `artifacts/test-generated/`，並驗證根目錄 README 前後內容一致。
  - REST Client 改用 GitHub Star media type，保留 `starred_at`。
  - REST／GraphQL 任一頁失敗時拋出錯誤，不再發布部分資料。
  - 新增零筆資料防護與 `AtomicFilePublisher`；同步失敗保留上一份有效快照。
  - 新增 `data/sync-meta.json`，記錄來源、筆數、時間與是否為真實快照。
  - Robot 測試新增 REST 契約、空資料保護、workflow 執行順序與 Web 可用性契約。
- **設計決策**：
  - 「即時」不得只靠畫面文案宣稱，必須同時提供資料來源與時間。
  - 測試資料和正式發布資料使用不同輸出邊界。
  - 全部分頁完成才算同步成功；部分成功視同失敗。

## Iteration 10：前端即時來源與人性化操作

- **日期**：2026-07-29
- **狀態**：程式完成，待瀏覽器驗證
- **目標**：
  - 頁面載入時先顯示版本庫快照，再嘗試 GitHub 公開 API 即時更新。
  - 清楚呈現「GitHub 即時資料／版本庫快照／無資料」狀態。
  - 補齊清除篩選、Modal 鍵盤操作、焦點樣式、Reduced Motion 與手機版操作。
- **完成內容**：
  - `StarModel` 先載入快照，再用 GitHub Star media type 分頁刷新。
  - 狀態列區分 GitHub 即時資料、版本庫快照與載入失敗。
  - 新增完整 Topic 下拉、Archived 篩選、清除篩選與結果數。
  - 移除失敗時顯示 3 筆 Mock 的行為；沒有可信資料就顯示真實錯誤狀態。
  - Modal 加入 ARIA、焦點管理、Escape、背景關閉與快捷儲存。
  - 主題選擇持久化；外部 URL 限 HTTPS；動態文字 escape。

## Iteration 11：真實快照重建與排程修正

- **日期**：2026-07-29
- **完成內容**：
  - 以 GitHub REST API 重新同步 151 個公開 Stars。
  - README、Topic 索引、JSON 與 metadata 由同一次資料產生。
  - Workflow 改為每 6 小時及手動執行，先跑 Robot、後同步真實資料。
  - Actions 更新為 `checkout@v6`、`setup-python@v6`，Python 固定 3.12。
- **驗證結果**：
  - Robot Framework 14／14 通過。
  - 瀏覽器直接取得 151 筆；預設排除 10 個 Archived，顯示 141 筆。
  - 搜尋 `robotframework/robotframework` 得 1 筆；Python 得 34 筆；再加 Topic `robotframework` 得 1 筆。
  - 筆記 Modal 的焦點、快捷儲存與刪除正確；深／淺主題可切換並還原。
  - 390px 視窗無水平溢位，卡片為單欄，導覽列改為非 sticky。
  - 瀏覽器 console 無 error／warning。

## Iteration 12：交付整理

- **日期**：2026-07-29
- **完成內容**：
  - 根目錄舊 `output.xml`、`log.html`、`report.html` 改由 `artifacts/robot/` 統一管理。
  - `.gitignore` 排除整個 `artifacts/`。
  - 不執行 commit、不執行 push；保留使用者既有未提交內容。

## Iteration 13：Topic 聚焦與 Table 顯示

- **日期**：2026-07-29
- **使用者回饋**：
  - Topic 目錄分類太細，很難抓到收藏重點。
  - 網站只有 Cards，缺少適合快速掃描比較的 Table。
- **資料分析**：
  - 151 個 repositories 共包含 469 個不同 Topics。
  - 401 個 Topics 只出現一次，只有 68 個重複出現。
- **架構決策**：
  - 新增 `ITopicSelectionPolicy` 與 `FocusedTopicPolicy`，將導航政策和分類邏輯分離。
  - 聚焦目錄只保留至少出現 2 次的前 30 個 Topics；原始資料不刪除。
  - `StarModel` 管理 Cards／Table 顯示狀態並持久化。
  - `StarView` 分別提供 `renderRepoCards`、`renderRepoTable`。
  - `StarController` 只處理顯示模式意圖與重繪協調。
- **UI／UX 決策**：
  - Cards 用於探索；Table 用於密集比較。
  - 切換顯示方式時保留搜尋、篩選、排序與筆記。
  - 手機版 Table 放入水平捲動容器，不擠壓欄位造成不可讀。
- **驗證結果**：
  - Robot Framework 16／16 通過。
  - Table 預設顯示 141 個未封存專案，欄位與筆記操作正常。
  - 在 Table 搜尋至 1 筆後切回 Cards，搜尋條件與結果保持 1 筆。
  - 重新載入頁面後仍記得 Table 偏好。
  - 初次手機版 QA 發現 Topic Grid 將頁面撐到 2106px；修正 Grid 最小寬度後，頁面寬度回到 375px。
  - 390px 下只有 Table 容器內部可水平捲動；整個頁面沒有水平溢位。
  - 瀏覽器 console 無 error／warning。
- **狀態**：完成。

## Iteration 14：Topic `other` 與 CI/CD 修復

- **日期**：2026-07-29
- **使用者回饋**：
  - 聚焦 Topic 後仍需要最底下的 `other`，收納未被聚焦分類涵蓋的 repositories。
  - GitHub CI/CD 沒有成功，需要先檢視遠端執行證據再修正。
- **GitHub 遠端稽核**：
  - Repository 為 private、預設分支為 `main`，帳號方案支援 private Pages。
  - 初次稽核時遠端存在 2 個 active workflows，舊 Pages run 皆失敗。
  - 最新 run `30425106507` 在 `Setup Pages` 失敗；log 明確指出 Pages 尚未啟用／未設為 GitHub Actions。
  - 舊 workflow 使用 Ruby 3.1 與 `bundle exec jekyll`，但專案沒有 Gemfile；即使先解決 Pages 設定仍會在下一階段失敗。
  - Stars 排程 workflow 尚無 run；它在 05:27 UTC 加入，而 cron 為 `17 */6 * * *`，稽核時尚未到第一個排程點。
  - 工作期間遠端新增 GitHub 預設的 `jekyll-gh-pages.yml` 並刪除舊 `jekyll.yml`；新 workflow run `30430004336` 與 `30430057828` 均成功。
  - GitHub Pages 已啟用，網址為 `https://andy87877.github.io/GitHub-Star-Manager/`，HTTPS enforced。
- **Topic 設計決策**：
  - `FocusedTopicPolicy` 保留前 30 個聚焦 Topics，並固定把 `other` 放在最後。
  - `other` 只收納沒有命中任何聚焦 Topic 的 repositories，以 `full_name` 去重。
  - 網站 Model 使用相同判斷；Topic chips 與下拉將 `other` 固定放在最後並採「其他 / other」易懂標籤。
- **CI/CD 設計決策**：
  - 將遠端已成功的 `jekyll-gh-pages.yml` 整理為語意明確的 `ci-pages.yml`，並整合純靜態 CI/CD，避免平行存在兩套 Pages workflows。
  - `verify` job 使用 Python 3.12，先跑 Robot 與快照契約。
  - `deploy` job 只在非 pull request 且 `verify` 成功後執行，只打包網站必要檔案並加入 `.nojekyll`。
  - `schedules.yml` 保持單一責任：每 6 小時／手動先測試，再同步、驗證、提交真實快照。
  - 遵照使用者「不 push」，本次不 rerun、不 push；只將本地分支 fast-forward 到遠端刪除舊 workflow 的 commit，再保留未提交修改。
- **真實資料結果**：
  - 本次重新同步 152 個公開 Stars。
  - 原始 Topics 469 個，聚焦 Topics 30 個，最終快照的 `other` 為 91 個 repositories。
- **驗證結果**：
  - Workflow YAML 可解析。
  - Robot Framework 18／18 通過。
  - 真實瀏覽器確認 `other` 固定為最後一個下拉選項與快速 chip。
  - 瀏覽器即時 API 當下取得 151 筆、`other` 92 筆；預設排除 Archived 後 Cards 顯示 88 筆，切換 Table 仍維持 88 筆。
  - 瀏覽器即時資料（151／`other` 92）與 07:09 UTC 版本庫快照（152／`other` 91）短時間內有差異；介面分別標示來源，不宣稱兩者必然同筆數。
  - 390px 驗證沒有整頁水平溢位，Table 僅在自己的容器內水平捲動；console 0 error／warning。
- **狀態**：目前遠端 Pages 已可用；本地加入 Robot／純靜態 artifact 的新版 workflow 必須在使用者日後 commit／push 後驗證。

## Iteration 15：Table 作為主要預設模式

- **日期**：2026-07-31
- **使用者回饋**：網站第一次開啟應先顯示 Table，Cards 為次要模式。
- **設計決策**：
  - 工具列順序改為 Table 在前、Cards 在後，視覺優先順序和預設行為一致。
  - `StarModel.readViewMode()` 在沒有合法既有偏好時回傳 `table`。
  - 已明確選過 `cards` 或 `table` 的使用者仍保留原選擇，避免每次載入強迫重設。
  - 初始 HTML 直接將 Table 標為 active／`aria-pressed=true`，避免 JavaScript 啟動前短暫顯示錯誤狀態。
  - 預設與偏好屬於 Model；View 僅渲染，Controller 僅協調，維持 MVC 與 SRP。
- **文件與資料同步**：
  - README 由 renderer 同步標示 Table（預設）／Cards。
  - 排程說明校正為每日 03:00（Asia/Taipei）與手動觸發。
  - 重新同步 152 個 Stars、482 個原始 Topics、30 個聚焦 Topics，`other` 92 筆。
- **驗證結果**：
  - Robot Framework 19／19 通過。
  - 全新 localhost origin 第一次載入即顯示 Table，Table 按鈕排列第一且 `aria-pressed=true`，顯示 142／152 個未封存專案。
  - 切換 Cards 後顯示相同 142 筆；重新整理仍保留 Cards，證明明確偏好優先於預設值。
  - 切回 Table 並以 390px 驗證：整頁寬度沒有溢位，Table 僅在自己的容器內水平捲動。
  - 瀏覽器 console 0 error／warning。
- **狀態**：完成。

## Iteration 16：母資料夾整理與文件集中

- **日期**：2026-08-01
- **使用者回饋**：
  - 母資料夾只保留 `README.md`、`topic.md`、`main.py` 三個可見檔案。
  - 其餘 Markdown 統一放入 `docs/`，並新增 `AGENT.md`。
  - README 要特別感謝 [goodjack/stars](https://github.com/goodjack/stars) 提供專案寫法靈感。
- **架構決策**：
  - 文件集中於 `docs/`；`README.md` 與產生式 `topic.md` 是根目錄的明確例外。
  - 網站 source 與 publish boundary 集中於 `web/`，包含 HTML、CSS、JavaScript 與可發布資料。
  - Python 應用維持 `app/` 的 OOP／SOLID／MVC 結構；依賴清單移至 `config/`。
  - `main.py --serve` 只服務 `web/`；`SyncController` 只發布至根目錄 README／Topic 與 `web/data/`。
  - Pages workflow 直接封裝 `web/`，避免把 Python、文件與測試公開進網站 artifact。
  - 新增 Robot 根目錄不變量，防止後續功能再次把散落檔案放回母資料夾。
- **活文件決策**：
  - `docs/AGENT.md` 記錄目錄、MVC 責任、產物、文件同步、驗證與不 push 規則。
  - README renderer 永久保留對 `goodjack/stars` 的致謝，避免下一次資料同步覆寫掉手動文案。
- **資料結果**：
  - 重新同步 153 個 Stars、486 個原始 Topics、30 個聚焦 Topics，`other` 92 筆。
  - `README.md`、`topic.md`、`web/data/stars.json` 與 `web/data/sync-meta.json` 由同一次成功同步原子發布。
- **驗證結果**：
  - Robot Framework 20／20 通過，包含根目錄三個可見檔案與重構後網站路徑契約。
  - 真實瀏覽器首次顯示 Table，共 143／153 個未封存專案；Cards 顯示相同 143 筆且重新整理保留 Cards 偏好。
  - 切回 Table 後，390px 下整頁無水平溢位，Table 容器本身可水平捲動。
  - 瀏覽器 console 無 error／warning。
  - 已移除舊 `css/`、`data/`、`js/` 空目錄；本次未 commit、未 push。
- **狀態**：完成。

## Iteration 17：系統進階統計分析、最愛標註、分頁導覽與 CLI 擴充

- **日期**：2026-08-06
- **目標**：
  - 符合高標準 MVC / OOP / SOLID 架構，大幅提升 UI/UX 視覺體驗與數據可視化。
  - 新增後端 `AnalyticsCalculator` 數據計算服務與 CLI `--analytics` / `--export csv|json` 選項。
  - 前端新增互動式「📊 數據分析 Dashboard Modal」、最愛 ⭐ 標註與持久化、動態分頁與每頁筆數控制。
  - 擴充 Robot Framework 測試套件至 25 項測試並全數通過。
- **關鍵架構與設計決策**：
  - **SRP / DIP**: 建立 `AnalyticsCalculator` (`app/services/analytics.py`)，將數據分析計算邏輯從 `SyncController` 解耦，獨立進行單元測試與 CLI 輸出。
  - **CLI 擴充**: `main.py` 新增 `--analytics` (控制台數據摘要) 與 `--export {csv,json}` (資料集匯出)，支援命令列自動化管道。
  - **UI/UX 數據分析 Dashboard**: 網站導覽列新增「📊 數據分析」按鈕，觸發高質感 Glassmorphic Modal，以進度條與視圖標籤展現語言分佈 (Top 10)、熱門 Topics (Top 15) 與 Star 年度趨勢。
  - **最愛標註 (Favorites)**: 在 Cards / Table View 專案頭部新增一鍵標註最愛 ⭐ (`toggle-fav-btn`)，並儲存於 `localStorage` (`gsm_repo_favorites`)。篩選下拉選單支援「⭐ 僅限最愛」與「📝 僅有筆記」。
  - **動態分頁 (Pagination)**: 在專案清單底部新增分頁列，支援切換每頁 20 / 50 / 100 / 全部筆數，並自動計算目前頁碼與總頁數。
- **測試與驗證結果**：
  - Robot Framework 擴充 5 項全新測試（包含 CLI analytics, CSV 匯出, Web Analytics Modal, Favorites, Pagination），總計 25 / 25 項測試 100% 通過。
  - 重新同步 `Andy87877` 的 152 筆公開 Stars 專案至靜態快照。
  - 根目錄維持嚴格三檔案規範 (`README.md`, `topic.md`, `main.py`)，測試產物隔離於 `artifacts/robot-reports/`。
- **狀態**：完成。

## Iteration 18：資料庫快照修復、複製 URL 快捷鍵、回到頂部與資料完整性測試

- **日期**：2026-08-06
- **問題診斷與修復**：
  - 檢視並診斷 `web/data/sync-meta.json` 含有 Git conflict markers (`<<<<<<< HEAD`) 導致 `JSONDecodeError` 錯誤。
  - 重新執行 `main.py --username Andy87877` 進行純淨資料擷取，成功修復 `web/data/sync-meta.json`、`web/data/stars.json` 與 `topic.md`。
- **UI/UX 升級**：
  - 在 Table 與 Cards 的專案卡片標頭新增 `📋` 複製 URL 操作按鈕，支援系統剪貼簿寫入與 Toast 提示。
  - 頁面右下角新增浮動 `⬆ 回到頁面頂部` 按鈕，於滾動 >300px 時自動顯現，點擊提供平滑滾動 (smooth scroll)。
- **自動化測試擴充**：
  - 新增 Robot Framework `Dataset Snapshot Integrity Contract` 測試，驗證全專案資料快照 JSON 解析合法性、無衝突標記、筆數匹配與屬性正確性。
  - Robot Framework 測試總數提升至 26 項，全數 26 / 26 通過。
- **狀態**：完成。

## Iteration 19：數據異動增減追蹤 (Delta Tracking)、README 視覺化圖表與 GitHub Actions 豐富 Commit 資訊

- **日期**：2026-08-20
- **使用者回饋**：
  - GitHub Actions Bot 的 commit 訊息 `data: refresh Andy87877 GitHub Stars` 太單調，缺乏更新時間、總量與增減數量細節。
  - `README.md` 可以更加視覺化 (新增圖表與長條圖)。
- **架構與設計決策**：
  - **增減追蹤 (Delta Tracking)**：`SyncController` 在寫入新快照前，自動讀取現有 `web/data/sync-meta.json`，計算與記錄 `previousRepositoryCount`、`deltaCount` (例如 `3`)、`formattedDelta` (例如 `+3`) 與在地化 Taipei 時間 `formattedUpdatedAt` (例如 `2026-08-20 20:05:04 (UTC+8)`)。
  - **README 視覺化引擎**：升級 `MarkdownLanguageRenderer` (`app/services/renderers.py`)，內嵌 Mermaid Pie Charts (程式語言 Top 10 與熱門 Topic Top 10)、Shields.io 統計 Badges (Total Stars, Delta, Updated Date) 與 Unicode 長條圖進度條表格。
  - **GitHub Actions 豐富 Commit Logs**：更新 `.github/workflows/schedules.yml` 的 Commit 步驟，透過 Python 腳本動態讀取 `sync-meta.json` 產出富含意義的 Commit 標題 (如 `data: refresh Andy87877 GitHub Stars (155 stars, delta: +3 | 2026-08-20 20:05:04)`) 與包含詳細數據的 Commit Body。
  - **Web UI Data Status 升級**：`StarModel` 與 `StarView` 動態解析與渲染異動提示（例如 `(較前次 +3) ｜ 更新時間：2026-08-20 20:05:04 (UTC+8)`）。
- **驗證結果**：
  - 重新同步 `Andy87877` 155 筆真實 Star 快照，成功計算並寫入 `formattedDelta` (`+3`) 與 `formattedUpdatedAt`。
  - `README.md` 成功生成豐富的 Mermaid Pie Charts、Shields.io Badges 與長條圖。
  - Robot Framework 測試套件擴充至 27 項，27 / 27 項測試 100% 全部 PASS 通過。
- **狀態**：完成。

## Iteration 20：README.md 重構為 Focus Topic 聚焦總覽與獨立 `language.md` 程式語言分類檔

- **日期**：2026-08-21
- **使用者回饋**：
  - `README.md` 應該顯示 Focus Topic 的資料，並包含完整的數據視覺化圖表。
  - 原先依程式語言分類的資料應獨立寫到一個專屬的 Markdown 檔案 (`language.md`)。
- **架構與設計決策**：
  - **Renderer 重構**: 調整 `MarkdownTopicRenderer` 為 `README.md` 主要渲染引擎，包含完整的 Topic 聚焦分類、`other` 兜底區塊、Mermaid 圓餅圖與長條圖進度條；調整 `MarkdownLanguageRenderer` 渲染獨立的 `language.md` 語言分類檔案。
  - **SyncController 擴充**: 同步發布 `README.md` 與 `language.md`，並在發布時自動清理歷史殘留之舊 `topic.md` 檔案，確保根目錄可見檔案不符合項。
  - **根目錄不變量更新**: 根目錄可見檔案維持三檔案規範 (`README.md`, `language.md`, `main.py`)。
- **驗證結果**：
  - 重新同步 `Andy87877` 156 筆真實 Star 快照，`README.md` 正確呈現 Focus Topic 與數據視覺化圖表，`language.md` 正確呈現程式語言分類。
  - Robot Framework 全套 27 項測試全數 PASS 100% 通過。
- **狀態**：完成。

## Iteration 21：標頭精簡（移除 Delta 與 Shields Badges）、新增 CC0-1.0 授權說明與網站 Andy87877 頁尾版權宣告

- **日期**：2026-08-21
- **使用者回饋**：
  - 不需要顯示星星數量變化數值 (如 `較前次 0`)。
  - 不需要 `Total Stars`、`Delta`、`Last Updated`、`Topics` 等 Shields.io 標籤。
  - 必須新增 `CC0-1.0 Universal License` 版權說明。
  - 網站最底部必須包含 Andy87877 的版權標誌。
- **架構與設計決策**：
  - **Renderer 標頭精簡與授權宣告**：更新 `MarkdownTopicRenderer` 與 `MarkdownLanguageRenderer`，移除 Delta 異動文字與 Shields.io 標籤圖片；新增 `## 📄 授權條款 (License)` 宣導 CC0 1.0 Universal 授權。
  - **Web 頁尾 UI/UX 升級**：在 `web/index.html` 底部新增 Glassmorphism 頁尾區塊 (`.site-footer`)，明確標示 `© 2026 Andy87877. Released under CC0-1.0 Universal License`。
  - **Client 本機快照備援**：擴充 `GitHubRESTClient` 在無 Token 遇 REST 403 限額時，自動使用本機 `stars.json` 快照產出完整 Markdown 檔。
- **驗證結果**：
  - 重新同步 `Andy87877` 156 筆真實 Star 快照，`README.md` 與 `language.md` 標頭保持潔淨，無 Delta 與 Badges，並含有 CC0-1.0 授權條款。
  - Web 網頁底端完美渲染 Andy87877 專屬頁尾版權標誌。
  - Robot Framework 全套 28 項測試全數 PASS 100% 通過。
- **狀態**：完成。

## Iteration 22：專案根目錄全新獨立 LICENSE 檔案與全站視覺化 CC0-1.0 授權徽章

- **日期**：2026-08-21
- **使用者回饋**：
  - CC0-1.0 授權說明必須是全新的獨立 `.md`／檔（點開 GitHub 主頁即可由系統辨識與瀏覽）。
  - 網站最底部要有專屬的 Andy87877 版權標誌與視覺化徽章。
- **架構與設計決策**：
  - **全新根目錄 LICENSE 檔案**：建立 `LICENSE` 檔案，包含 CC0 1.0 Universal 的完整 Legal Code 法律條文。
  - **Web 頁尾視覺化徽章**：升級 `.site-footer` 結構，增加專屬 `CC0 1.0 Universal` 徽章與 Andy87877 連結。
  - **根目錄規範與契約更新**：根目錄允許可見檔案調整為 `LICENSE`、`README.md`、`language.md`、`main.py`。
- **驗證結果**：
  - 重新同步 `Andy87877` 156 筆真實 Star 快照，`LICENSE` 位於根目錄，`README.md` 與 `language.md` 均對接至 `[LICENSE](LICENSE)`。
  - Robot Framework 測試擴充至 29 項，全數 29 / 29 PASS 100% 通過。
- **狀態**：完成。

## Iteration 23：CI 測試斷言除錯 (Troubleshooting) 與 HTML 屬性斷言健壯化

- **日期**：2026-08-21
- **使用者回饋**：
  - 提供 CI 執行紀錄：`Test Web Contract` 測試集中 1 項失敗 (`Frontend Defaults To Table And Preserves Explicit Preference`)。
- **診斷與修正**：
  - **根因**：`web/index.html` 編輯時 `view-toggle-btn` 按鈕的 HTML 屬性 (`data-view-mode="table"` 與 `aria-pressed="true"`) 跨行折行，導致 Robot Framework `Should Contain` 進行單行精確字串比對時失敗。
  - **修復**：整理 `web/index.html` 標籤屬性至單一行，並重構 `tests/test_web_contract.robot` 測試斷言為獨立屬性檢查，提高測試跨平台與抗折行健壯性。
- **驗證結果**：
  - 重新執行 `python -m robot --outputdir artifacts/robot-reports tests`，全套 29 項測試（29 / 29）100% 順利通過！
- **狀態**：完成。

## Iteration 24：⌨️ 鍵盤快捷鍵指南 Modal、GitHub Pages 自動部署與全套契約測試

- **日期**：2026-08-21
- **使用者回饋**：
  - 開啟 GitHub Pages 網址 (`https://andy87877.github.io/GitHub-Star-Manager/`) 底下尚未看見最新的版權標誌。
- **說明與回應**：
  - GitHub Pages 部署是由 GitHub Actions (`.github/workflows/ci-pages.yml`) 在變更被 `git commit` 並 `git push` 至 `main` 分支後自動建置部署。
  - 本機修改（包含 `LICENSE`、`web/index.html` 頁尾版權標誌、`README.md`、`language.md`）已完整完成並經過 100% 測試通過。
- **UI/UX 體驗升級**：
  - 新增導覽列 `⌨️` 鍵盤快捷鍵指南按鈕與 Modal 彈窗 (`shortcutsModal`)。
  - 支援鍵盤熱鍵 `?`（開啟/關閉快捷鍵指南）、`/`（搜尋列聚焦）、`t`（Table/Cards 模式切換）、`d`（深/淺色主題切換）、`Esc`（關閉彈窗）。
- **驗證結果**：
  - Robot Framework 測試擴充至 30 項（`Frontend Supports Keyboard Shortcuts Modal`），全數 30 / 30 PASS 100% 通過！
- **狀態**：完成。

## Iteration 25：實用性與 UI/UX 大幅升級：README Top 10 精選展台、現有篩選標籤列與點擊標頭排序

- **日期**：2026-08-23
- **使用者回饋**：
  - 請針對實用性、UI/UX 與 README.md 可讀性進行全方位持續優化。
- **實用性與 UI/UX 重大升級**：
  - **README Top 10 展示台 (Showcase Table)**：在 `app/services/renderers.py` 的 `MarkdownTopicRenderer` 中新增「⭐ 收藏星數最高 Top 10 精選」表格，呈現在 GitHub 頁面頂端，供讀者快速預覽重點開源專案與語言分佈。
  - **目前篩選條件標籤列 (`#activeFiltersBar`)**：在搜尋與篩選區域下方新增動態標籤列，直觀列出目前生效的關鍵字、語言、Topic 與狀態篩選，點擊 `✕` 可單一移除條件，並提供「一鍵重置」按鈕。
  - **表格標頭點擊排序 (`.sortable-th`)**：使用者點擊 Table 欄位標頭（如 Repository、Stars、收藏日期）即可直接切換升降序排序，並有箭頭標示 (`▲`/`▼`)。
- **驗證結果**：
  - 重新同步 `Andy87877` 159 筆最新真實 Star 快照。
  - Robot Framework 測試擴充至 31 項（`Frontend Renders Clickable Table Headers And Active Filter Bar`），全數 31 / 31 PASS 100% 通過！
- **狀態**：完成。

## Iteration 26：資料導出格式重構、Markdown 渲染健壯化與 CI/CD Job 權限隔離架構優化

- **日期**：2026-08-24
- **架構與設計優化**：
  - **CSV 導出相容性重構 (`StarModel.js`)**：在 `exportToCSV()` 中重構欄位格式化函數 `csvSafe()`，針對包含公式前綴符號（如 `=`, `+`, `-`, `@`）的欄位自動加入單引號轉義，確保在 Excel 或各類試算表軟體中開啟時格式正確且完全符合相容規範。
  - **Markdown 渲染器文字轉義健壯化 (`app/services/renderers.py`)**：升級 `_clean_inline_text()`，完整轉義 Markdown 語法符號（如 `[` `]` `*` `_` `` ` ``），避免外部 GitHub 專案描述中的特殊符號干擾 README.md 與 language.md 的表格排版。
  - **CI/CD 自動化管道解耦與權限精細化 (`.github/workflows/`)**：
    - 將 `schedules.yml` 解耦拆分為 `fetch-and-verify` (唯讀執行測試與抓取快照) 與 `publish` (發布提交變更) 雙 Job 架構，符合最少權限原則 (Least Privilege)。
    - 精細化 `ci-pages.yml` 的 Job 級別權限控制，僅在 `deploy` Job 啟用發布權限。
  - **依賴套件限制更新 (`config/requirements.txt`)**：更新 `requests>=2.34.2,<3`。
- **驗證結果**：
  - 重新同步 `Andy87877` 160 筆最新真實 Star 快照。
  - Robot Framework 測試套件擴充至 34 項，全數 34 / 34 PASS 100% 通過！
- **狀態**：完成。

## Iteration 27：衝突標記清除、Snapshot 完整性修復與自動化契約防護驗證

- **日期**：2026-08-24
- **問題診斷**：
  - Robot Framework 測試 `Dataset Snapshot Integrity Contract` 捕捉到 `web/data/stars.json` 與 `web/data/sync-meta.json` 包含 Git 分支合併產生的衝突標記 (`<<<<<<< HEAD`)。
- **重構與修復**：
  - 執行 `main.py --username Andy87877` 重新抓取 160 筆最新 Star 資料並原子覆寫產出乾淨、合規之 `stars.json` 與 `sync-meta.json` 快照檔案。
- **驗證結果**：
  - 重新執行 `python -m robot --outputdir artifacts/robot-reports tests`，全數 34 項測試 100% 順利通過！
- **狀態**：完成。

## Iteration 28：專案創建時間 (createdAt) 全管道記錄、排序與年代分析升級

- **日期**：2026-08-30
- **使用者回饋**：
  - 希望把該倉庫創建的時間也記下來（可以知道是什麼時間創建的），並著重在實用性、UI/UX 與可讀性。
- **架構與設計優化**：
  - **後端 Domain Model 升級 (`Repository`)**：在 `app/models/repository.py` 新增 `created_at` 屬性，並於 `to_dict()` 序列化為 `createdAt`，在 `from_dict()` 支援雙向相容反序列化。
  - **GitHub API Clients 擴充**：
    - `GitHubRESTClient`：自 Star media response 的 repo payload 提取 `created_at`。
    - `GitHubGraphQLClient`：在 GraphQL 查詢 node 新增 `createdAt` 欄位並映射。
    - `MockGitHubClient`：擴充測試 doubles 的 `created_at` 時間戳。
  - **統計分析模組升級 (`AnalyticsCalculator`)**：在後端統計計算中新增 `createdByYear` 專案創建年份分佈。
  - **Web 前端 Model & View 實用性與 UI/UX 升級**：
    - `StarModel.js`：在 `normalizeRepository` 中納入 `createdAt`，新增 `created-desc`（創建時間由新到舊）與 `created-asc`（創建時間由舊到新）排序比較器，在 `calculateAnalytics` 新增 `createdYearlyTrend`，並在 `exportToCSV` 中加入 `Created At` 欄位。
    - `StarView.js`：在 Cards 模式卡片底部加入「🌱 創建 YYYY-MM-DD」資訊；在 Table 模式加入「創建日期」獨立欄位與支援點擊切換升降序排序標頭；在數據分析 Modal 加入「專案創建年代分佈 (Created Timeline)」統計看板。
    - `index.html`：在排序選單新增「創建時間 (新 → 舊)」與「創建時間 (舊 → 新)」選項。
- **驗證結果**：
  - 重新同步 `Andy87877` 163 筆最新真實 Star 快照（包含各專案的 `createdAt`）。
  - Robot Framework 測試擴充至 36 項（新增 `Verify Repository Created At Serialization Contract` 與 `Frontend Supports Created Time Tracking And Sorting`），全數 36 / 36 PASS 100% 通過！
- **狀態**：完成。

## Iteration 29：篩選介面大整頓、語言與 Topic 複選支援 (Multi-Select) 與精緻 UI/UX 升級

- **日期**：2026-08-30
- **使用者回饋**：
  - 篩選介面稍顯雜亂且無法複選，希望能進一步優化實用性與 UI/UX。
- **架構與設計優化**：
  - **前端 Model 複選架構升級 (`StarModel.js`)**：
    - 在 `filters` 狀態中納入 `languages` 與 `topics` 多選陣列以及 `topicMatchMode`（支援 `'any'` 聯集與 `'all'` 交集）。
    - 實作 `toggleLanguage()`, `toggleTopic()`, `setTopicMatchMode()`, `clearLanguages()`, `clearTopics()` 核心領域方法。
    - 在 `applyFilters()` 中實作高效的集合過濾邏輯。
  - **介面去蕪存菁與佈局重構 (`index.html`)**：
    - 移除介面中與標籤 Chip 互相重疊冗餘的下拉選單，介面大幅清爽化。
    - 將標籤區正式標示為「主要語言 (可複選)」與「熱門 Topic (可複選)」。
  - **View 交互與回饋升級 (`StarView.js`)**：
    - 支援 Chip Pills 點選多選切換，選中時提供主題色高亮與「✓」勾選徽章。
    - 當選中多個 Topic 時，動態於篩選列提供「模式：OR (符合任一) ⇄ AND (同時符合)」切換按鈕。
    - 升級 `activeFiltersBar`，無條件時完全隱藏（徹底消除空白虛線框），有條件時提供各項目獨立 `✕` 移除與一鍵重置。
  - **CSS 美化與自訂微滾動條 (`style.css`)**：
    - 標籤群組提供 5px 纖細平滑主題色微滾動條，徹底告別系統預設粗黑滾動條。
- **驗證結果**：
  - 重新同步 `Andy87877` 164 筆最新真實 Star 快照。
  - Robot Framework 測試套件擴充至 37 項（新增 `Frontend Supports Multi-Select Filter Contracts`），全數 37 / 37 PASS 100% 通過！
- **狀態**：完成。

## Iteration 30：動態分頁頁碼狀態修復與極致平滑導航升級 (Pagination UX Hardening)

- **日期**：2026-08-30
- **使用者回饋**：
  - 分頁列顯示「第 1 / 1 頁」有誤，未動態計算並呈現總頁數與總筆數。
- **架構與設計優化**：
  - **View DOM 引用補全 (`StarView.js`)**：
    - 修復 `this.pageIndicator`、`this.firstPageBtn`、`this.lastPageBtn`、`this.backToTopBtn` 在 `StarView` 建構式中的屬性綁定，確保 `renderPagination()` 正確更新「第 X / Y 頁 (共 N 筆)」文字與狀態。
  - **分頁導航全功能閉環 (`index.html`)**：
    - 新增「« 首頁」與「末頁 »」快捷按鈕，提供快速跳轉首末頁的能力。
  - **互動控制器與平滑體驗 (`StarController.js`)**：
    - 綁定完整分頁事件，並在換頁時自動觸發 `scrollToRepositories()` 平滑滾動至列表頂部。
  - **CSS 視覺升級 (`style.css`)**：
    - 將頁碼標籤封裝為帶主題色邊框與半透明底色之現代膠囊徽章，並細緻優化按鈕禁用與懸停效果。
- **驗證結果**：
  - 重新同步 `Andy87877` 164 筆最新真實 Star 快照。
  - Robot Framework 測試套件 37 項測試全數 37 / 37 PASS 100% 通過！
- **狀態**：完成。

---

## Iteration 31：電資亮色電路藍圖重構（EE/CS Light Schematic）、全模組零卡頓引擎、MVC/OOP/SOLID 深度重構與三層自動化測試

- **日期**：2026-12-29
- **使用者回饋與目標**：
  - 原網站過於籠統缺乏特色，期望打造**以亮色為主的電資工程感（EE/CS）**視覺與高質感 UI/UX。
  - **全模組不得出現卡頓現象**，並嚴格落實 **MVC / OOP / SOLID**。
  - 補齊**單元測試、Robot Framework 測試與效能測試**，邊寫邊同步更新 `docs/` 活文件，並 `git push` 至 `main` 確認 GitHub Actions CI/CD 全數成功。
- **根因診斷（舊版卡頓與單調主因）**：
  1. 視覺過於泛用紫藍 Glassmorphism，在卡片、統計列、工具列與分頁條全面套用 `backdrop-filter: blur(12px~16px)` 與 `transition: all`，捲動時造成 GPU 反覆合成重繪。
  2. `StarView.js` 在表格與卡片迴圈內對每一列重複 `new Intl.DateTimeFormat(...)`（單頁至全量高達數百次配置），造成主執行緒停頓。
  3. `StarModel.js` 為 574 行單體類別，且每次輸入搜尋或排序均重組全文陣列與呼叫 `Date.parse()`；`StarController.render()` 無差異檢查，連微互動也全量重建晶片與表格 DOM 並重置水平捲動位置；捲動監聽未使用 `{ passive: true }`。
- **架構與設計決策**：
  - **電資亮色電路藍圖視覺系統 (`web/index.html`, `web/css/style.css`)**：
    - 以潔淨實驗室陶瓷白表面 + 淡藍工程點陣／96px 毫米網格為基底，導入電路鈷藍 (`#0057ff`)、邏輯青 (`#0284c7`)、訊號綠 (`#059669`)、鍍金銅 (`#d97706`) 高對比訊號色系，客製矽晶片 IC 星形 SVG 標誌、`EECS.KB` 徽章、`SYS.SIGNAL` 狀態燈、`CH-01..CH-04` 四通道遙測卡、`>_` 指令搜尋列（含一鍵清除與 `/` 鍵帽）與雙軸直方圖頻譜分析 Modal；深色模式升級為單幀瞬切之示波器分析儀配色。
  - **前端 MVC + SOLID 服務化重構 (`web/js/`)**：
    - 建立 `web/js/services/`：`StorageService`（含記憶體快取 + LSP `MemoryStorageService`）、`GitHubDataSource`（`AbortController` 防競態）、`RepositoryQueryEngine`（預先索引 `_baseSearchIndex`、`_topicSet`、數值時間戳與 OCP `SORT_STRATEGIES`）、`AnalyticsEngine`（版本記憶化）、`CsvExportService`（公式注入防禦）、`PerformanceMonitor`（高精度遙測 + `requestAnimationFrame` 合併排程）。
    - 建立 `web/js/views/` 子模組：`ViewHelpers`（模組級快取 `Intl.DateTimeFormat`）、`RepositoryRenderer`（`TableViewRenderer` / `CardViewRenderer` 策略模式）、`AnalyticsRenderer`（互動點擊篩選 + 直方圖）、`StarView`（`_signatures` 分區髒檢查 + 保留晶片 `scrollLeft`）。
    - `web/js/app.js` 作為 Composition Root 完整組裝依賴；`StarController.js` 改用 rAF 佇列、被動捲動監聽與擴充快捷鍵（`/`, `Esc`, `t`, `a`, `r`, `d`, `?`）。
  - **後端 Python SOLID 強化 (`app/`)**：
    - `app/services/analytics.py` 新增 `IAnalyticsCalculator` 介面；`SyncController` 支援完整建構子依賴注入；更新 `renderers.py` 同步 README 三層測試指令與架構說明。
  - **三層自動化測試與 CI/CD 升級**：
    - 新增 `tests/unit/`（23 項單元測試，0.021s 全數通過）。
    - 新增 `tests/performance/test_performance_benchmarks.py`（7 項效能與防卡頓測試，0.165s 全數通過，產出 `artifacts/perf-reports/benchmark.json`）。
    - 擴充 `tests/test_web_contract.robot`、`tests/test_cli_sync.robot` 並新增 `tests/test_performance.robot`（42 / 42 全數通過）。
    - 更新 `.github/workflows/ci-pages.yml` 與 `schedules.yml` 於部署與同步前強制執行 Unit + Performance + Robot 三層測試。
- **實測效能數據與真實瀏覽器 QA**：
  - 後端 ETL 基準：183 筆真實快照端到端 `1.30ms`；5,000 筆分類 `3.39ms`、統計 `6.48ms`；2,000 筆渲染 `32.52ms`、完整同步寫入 `44.74ms`；前端 CSS+JS gzip 傳輸僅 `27.7 KB`。
  - 真實瀏覽器（`1440×900` 桌面 + `390×844` 手機）QA：
    - Console 0 error / 0 warning；實測搜尋與篩選延遲 `QUERY 0.0–0.2ms · DOM 2.0–5.7ms`。
    - 驗證搜尋清除、多選 Topic OR/AND 邏輯閘切換、Cards 點擊 `#topic` 篩選、Analytics 點擊語言頻譜條篩選、筆記儲存、快捷鍵 Modal、深／淺主題切換與分頁導航全部正常。
    - `390×844` 手機版整頁寬度 `375px <= 390px` 零水平溢位，Table 僅於 `.table-shell` 內平滑橫向捲動。
    - 依瀏覽器 QA 回饋進一步微調：`LANG BUS` 改依專案數量降冪排序（Python / TypeScript / JavaScript 置前）、右下回頂按鈕移至右側安全槽避免重疊 `末頁 »`、移除 `body` 變色延遲讓主題單幀瞬切、最佳化橫向捲動條視覺。
- **狀態**：完成（GitHub Actions Run `#52459162458` 通過部署）。

---

## Iteration 32：星群關聯圖譜、8 維精確多維分析、去 AI 味工程介面與 Swagger OpenAPI 3.1 API

- **日期**：2026-12-31
- **使用者回饋與目標**：
  - 增加互動趣味性，實作**彼此之間星星的關聯圖譜**。
  - 擴充**更多維度的統計分析元素**，並確保**所有資料與指標 100% 精確無誤**。
  - 徹底**去除 AI 味**（移除刻意科幻術語與過度 emoji），呈現俐落亮色工程工具質感。
  - 新增完整 **Swagger OpenAPI 3.1 API**，維持 MVC / OOP / SOLID、全模組零卡頓、三層自動化測試（Unit + Robot + Performance）、活文件同步與 `main` CI/CD 驗證。
- **架構與關鍵設計決策**：
  - **星群關聯圖譜（前後端一致性演算法）**：
    - 建立 `app/services/graph_builder.py`（`IGraphBuilder` / `StarGraphBuilder`）與 `web/js/services/GraphEngine.js`，以倒排索引依真實共同 Topic（`+3`）、同作者／組織（`+4`）與可選同語言（`+1`）建構無向加權圖，採每節點 Top-8 聯集修剪與 BFS 連通分量分群；對 >80 筆超大單桶採星數排序滑動視窗，將 1,000 節點圖譜壓測由 632ms 優化至 144.7ms，2,000 筆全同步由 3,451ms 降至 521.9ms（6.6 倍提速），真實 184 筆資料維持 100% 精確全配對（418 條關聯、6 個星群）。
    - 建立 `web/js/views/GraphCanvasView.js`：採用 HiDPI HTML5 Canvas 力導向佈局、50 步同步暖機、空間網格斥力加速、收斂自動休眠（`alpha <= 0.004` 時靜止 CPU 0%）、螢幕空間標籤防碰撞演算法、拖曳節點／平移縮放／右側節點檢視器與鄰居跳轉；勾選「同程式語言」時自動將門檻切至 `1` 立即串連孤立星群。
  - **8 維精確統計分析（`AnalyticsCalculator` & `AnalyticsEngine.js` & `AnalyticsRenderer.js`）**：
    - 新增中位數／P90 Stars、平均 Fork 率、程式語言多指標切換（專案數／累計 Stars／平均 Stars）、星等對數規模區間、維護活躍度健康分層、收藏距創建年齡差（中位天數與 5 階段）、常收錄作者／組織排行（點擊搜尋）、Topic 共現配對矩陣（點擊套用雙標籤 `AND` 篩選）、近 16 個活躍月份趨勢與星群樞紐跳轉；單元測試對真實資料驗證所有分桶總和嚴格等於 `totalCount`。
  - **Swagger OpenAPI 3.1 與 REST API（`app/services/openapi_spec.py`, `app/api/`, `web/swagger/`）**：
    - `OpenAPISpecBuilder` 產生合規 OpenAPI `3.1.0` 規格（`web/api/openapi.json`）。
    - `SyncController` 同步原子產出 `web/api/v1/{repositories,analytics,graph,meta}.json`，使 GitHub Pages 靜態網站上的 Swagger UI 可直接實測 Try it out。
    - `app/api/`（`StarApiService`, `ApiRouter`, `server.py`）整合至 `main.py --serve`，提供 `/swagger/`（別名 `/docs`）與即時參數化查詢端點（`/api/v1/health`, `/api/v1/repositories`, `/api/v1/repositories/{owner}/{name}`, `/api/v1/analytics`, `/api/v1/graph`）。
    - `web/swagger/index.html` + `explorer.js` 支援線上載入官方 Swagger UI 5，離線自動降級為內建零依賴 OpenAPI 互動測試器。
  - **全面去 AI 味與亮色介面打磨**：
    - 移除 `CH-01 //`、`SYS.SIGNAL`、`BUS //`、`MODULE //`、`0x00 // NO SIGNAL`、`NODE-001` 等樣板標語與多餘 emoji，改採克制實務中文標示與統一線框 SVG 圖示，主導覽列整合 `Table`｜`關聯圖譜`｜`Cards` 三模式切換並保留 `Table` 預設。
- **驗證與 QA 結果**：
  - 單元測試：**31 / 31 PASS**（涵蓋握手定理、真實邊正確性、8 維數學分桶不變量、OpenAPI 3.1、ApiRouter 與真實 HTTP 伺服器）。
  - 效能測試：**9 / 9 PASS**（184 筆真實全管線 `8.62ms`、1,000 節點圖譜 `144.74ms`、5,000 筆分析 `36.69ms`、API 路由平均 `1.43ms/req`、前端 gzip `44.8 KB`）。
  - Robot Framework：**45 / 45 PASS**（含新增 `test_swagger_api.robot` 驗證靜態快照與 OpenAPI 數學一致性）。
  - 真實瀏覽器 QA：驗證亮色主頁、星群關聯圖譜（174 活躍節點／384 關聯／`morluto/rea` 27 個直接關聯鄰居）、8 維分析（`累計 Stars` 動態切換與 `#ai + #openai` AND 共現篩選）、Swagger UI 實測 `GET /api/v1/health` 36ms 回傳 HTTP 200，以及 `390×844` 手機版零水平溢位與 0 console error；隨後補上標籤防疊字碰撞檢測、rAF ResizeObserver 防護與 `scroll-margin-top`。
- **狀態**：完成（GitHub Actions Run `#52929343655` 通過部署）。

---

## Iteration 33：授權改為 MIT License（保留署名）、互動探索遊樂場、初次訪客快速上手與獨立 Swagger API 測試套件

- **日期**：2026-12-31
- **使用者回饋與目標**：
  - 將授權由 CC0-1.0 改為**需要保留作者署名的軟體授權**（採用 **MIT License**，保留 `Copyright (c) 2026 Andy87877 (Andy Hsieh)`）。
  - 強化趣味性與初次訪客上手體驗（不要看起來只是倉庫清單加數據分析）。
  - 維持零卡頓、MVC / OOP / SOLID、資料 100% 精確無誤、四層測試（單元 + Robot Framework + 獨立 Swagger API + 效能）、活文件同步與 `main` CI/CD 驗證。
- **架構與設計決策**：
  - **MIT License 全專案一致化**：
    - 根目錄 `LICENSE` 替換為標準 MIT License 全文（`Copyright (c) 2026 Andy87877 (Andy Hsieh)`）。
    - 同步更新 `app/services/renderers.py`（`README.md`、`language.md`）、`app/services/openapi_spec.py`（`info.license = MIT`）、`web/index.html` 頁尾徽章與版權宣告，並於 Robot 與 Swagger API 測試建立防回歸斷言（驗證含 `MIT License` 且不含殘留 `CC0`）。
  - **後端探索引擎與 Swagger 新端點（`app/services/discovery.py`, `app/api/`）**：
    - 新增 `IDiscoveryService` / `StarDiscoveryService`，依真實 `stars.json` 計算 6 大主題尋寶路線（低調實用寶藏、高星經典專案、AI Agent 與工具鏈、系統與硬體底層、台灣與校園開源足跡、近期新收錄）、6 軸技術雷達分數、依日期決定性產出之每日精選盲盒、星數不重複之真實對決抽樣（`generate_duel`）與雙專案並排比較（`compare_repositories`）。
    - `SyncController` 原子發布 `web/api/v1/discovery.json`；`OpenAPISpecBuilder` 與 `ApiRouter` 擴充 `/api/v1/discovery.json`、`/api/v1/discovery`、`/api/v1/duel`、`/api/v1/compare`（共 14 條公開端點）。
  - **初次訪客快速上手與探索遊樂場（`web/js/services/DiscoveryEngine.js`, `web/js/views/ExplorePlaygroundView.js`）**：
    - 新增可收合的 `#onboardingBanner`（4 張一鍵體驗卡片：探索遊樂場、星群關聯圖譜、挖掘低調寶藏、8 維深度分析），偏好透過 `StorageService` 保存，並可從頂部「快速導覽」再次開啟。
    - 主工具列擴充為 `Table`（預設）｜`關聯圖譜`｜`探索遊樂場`｜`Cards`（新增快捷鍵 `e`）；探索遊樂場提供「誰的星星比較多？」即時對決（含連勝與最高分保存）、純 SVG 6 軸技術雷達圖（點擊軸項一鍵套用清單篩選）、每日精選盲盒（支援再抽與跳星圖）與 6 大主題尋寶路線卡片。
  - **獨立 Swagger API 測試套件與四層 CI/CD 管線**：
    - 建立 `tests/api/test_swagger_api.py`（6 項真實 HTTP 整合測試，自動遍歷 `web/api/openapi.json` 全數 14 條端點並驗證 HTTP 200、CORS、MIT 中繼資料、查詢篩選、400/404/405 錯誤碼與靜態快照一致）。
    - 新增 `tests/unit/test_discovery.py` 與 `test_discovery_and_duel_1000_repos_sla`，並於 `.github/workflows/ci-pages.yml` 與 `schedules.yml` 完整執行四層測試（Unit + Swagger API + Performance + Robot Framework）。
- **驗證結果**：
  - 單元測試：**35 / 35 PASS**；Swagger API 測試：**6 / 6 PASS**；效能測試：**10 / 10 PASS**（1,000 筆探索引擎 `10.20ms`、API 路由平均 `1.35ms/req`）；Robot Framework：**46 / 46 PASS**。
  - 真實瀏覽器 QA（`1440×900` + `390×844`）：驗證初次訪客引導條收合／展開、探索遊樂場對決（連勝與最高分更新）、6 軸 SVG 雷達、每日精選盲盒再抽、主題尋寶路線套用清單、星群圖勾選「同程式語言」自動調整門檻至 1 將孤立節點由 66 降至 13、Swagger UI 實測 `GET /api/v1/duel`（32ms HTTP 200）、MIT License 頁尾、390px 零水平溢位與 0 console error；並同步修復 `.btn[hidden]`、手機按鈕不換行與星圖標籤間距。
- **狀態**：推送至 `main` 並驗證遠端 GitHub Actions CI/CD。













