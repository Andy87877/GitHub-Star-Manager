# GitHub-Star-Manager 任務追蹤清單 (Task Checklist)

## Phase 1: 活文件建立與系統規劃
- [x] 初步架構規劃與需求分析
- [x] 建立 `docs/task.md` (任務追蹤表)
- [x] 建立 `docs/architecture.md` (系統架構、OOP/SOLID 與 MVC 規格書)
- [x] 建立 `docs/iterate.md` (迭代與決策紀錄)

## Phase 2: Python 後端 ETL 同步引擎 (OOP / SOLID / MVC)
- [x] 實作領域模型 (`app/models/repository.py`)
- [x] 實作 GitHub API Client 介面 (`app/services/github_client.py`)，遵循 DIP 與策略模式
- [x] 實作分類策略 (`app/services/categorizers.py`)，遵循策略模式與 OCP/LSP
- [x] 實作 Markdown 與 JSON 渲染器 (`app/services/renderers.py`)
- [x] 實作同步調度控制器 (`app/controllers/sync_controller.py`)
- [x] 實作 CLI 命令列入口 (`main.py`)

## Phase 3: Web 應用前端 UI/UX (MVC & 人性化操作介面)
- [x] 建立語意化 HTML5 結構 (`web/index.html`)
- [x] 建立現代 CSS 設計系統 (`web/css/style.css`)，支援 Glassmorphism 擬態與亮/深色主題
- [x] 實作前端模型層 (`web/js/models/StarModel.js`)，支援 `localStorage` 筆記持久化
- [x] 實作前端視圖層 (`web/js/views/StarView.js`)，負責 DOM 動態渲染與互動動畫
- [x] 實作前端控制器層 (`web/js/controllers/StarController.js`) 與入口點 (`web/js/app.js`)
- [x] 產生資料集 (`web/data/stars.json`)

## Phase 4: Robot Framework 自動化測試套件
- [x] 建立分類邏輯測試 (`tests/test_categorization.robot`)
- [x] 建立渲染器測試 (`tests/test_renderers.robot`)
- [x] 建立 CLI 同步與工作流測試 (`tests/test_cli_sync.robot`)

## Phase 5 & 6: Andy87877 即時 Stars 同步與 GitHub Actions 自動化
- [x] 在 `app/services/github_client.py` 實作 `GitHubRESTClient` 與 `GitHubClientFactory`
- [x] 預設同步目標為 `Andy87877`
- [x] 建立 `.github/workflows/schedules.yml` 實現每日 03:00（Asia/Taipei）及手動更新
- [x] 成功同步 `Andy87877` 的真實 Star 專案至 `README.md`、`topic.md` 與 `web/data/stars.json`

## Phase 7: Git 版控與 .gitignore 規則設定
- [x] 設定 `.gitignore` 排除 `log.html`、`output.xml`、`report.html`、`__pycache__` 等暫存檔

## Phase 8: 預設繁體中文 UI 與預設亮色模式 (Light Mode) 調整
- [x] 調整 `web/index.html` 預設為 `<html lang="zh-TW" data-theme="light">`
- [x] 介面文字（搜尋框、統計面板、按鈕、彈窗、Toast 通知）全面繁體中文化
- [x] 調整 `style.css` 以亮色主題為預設基底
- [x] 調整 `renderers.py` 產出繁體中文標題之 `README.md` 與 `topics.md`
- [x] 通過全部 9 項 Robot Framework 自動化測試
- [x] 更新完整活文件 (`docs/task.md`, `docs/architecture.md`, `docs/iterate.md`, `README.md`)

## Phase 9：資料可信度與發布安全

- [x] 找出 Robot Mock 覆寫正式 Stars 的根因
- [x] 將測試輸出隔離至 `artifacts/test-generated/`
- [x] REST API 保留 `starred_at` 並驗證 Star media type
- [x] API／分頁失敗時禁止發布部分資料
- [x] 零筆資料預設禁止覆寫既有快照
- [x] 使用原子檔案發布器與輸出路徑邊界
- [x] 產生 `web/data/sync-meta.json` 來源與時間證據
- [x] 增加 Robot 資料契約與發布安全測試

## Phase 10：前端即時資料與可用性

- [x] 載入本機快照後，以 GitHub 公開 API 即時刷新
- [x] 顯示資料來源、筆數、同步時間與降級狀態
- [x] 新增清除篩選與結果數回饋
- [x] 完成 Modal 焦點、Escape、背景點擊與 ARIA 行為
- [x] 儲存並還原使用者主題
- [x] 支援 `prefers-reduced-motion` 與窄螢幕
- [x] 以瀏覽器驗證桌面／手機版互動

## Phase 11：交付與根目錄整理

- [x] 更新 workflow 為先測試、後同步、只提交真實快照
- [x] 同步當下 `Andy87877` 全部公開 Stars（151 筆）
- [x] 完整更新 `README.md`、`docs/architecture.md`、`docs/iterate.md`、`docs/task.md`
- [x] Robot Framework 全數通過（14／14）
- [x] 根目錄移除舊 Robot 報告並統一放入 `artifacts/`
- [x] 檢查 Git 狀態（不 commit、不 push）

## Phase 12：Topic 聚焦資訊架構

- [x] 分析 Topic 分布（469 個、401 個只出現一次）
- [x] 新增 `ITopicSelectionPolicy` 抽象
- [x] 新增 `FocusedTopicPolicy`（最少 2 個 repositories、最多 30 類）
- [x] `topic.md` 依涵蓋數排序並說明聚焦規則
- [x] JSON 與全文搜尋保留全部原始 Topics
- [x] 網站 Topic 下拉與捷徑套用相同聚焦原則
- [x] 新增 Robot Framework Topic 政策測試

## Phase 13：Cards／Table 雙模式

- [x] `StarModel` 管理並持久化顯示模式
- [x] `StarView` 新增可存取的 repository Table
- [x] `StarController` 協調 Cards／Table 切換
- [x] Table 支援目前搜尋、語言、Topic、Archived 與排序結果
- [x] Table 保留筆記編輯操作
- [x] 手機版 Table 使用水平捲動容器
- [x] 新增 Robot Framework Web 契約測試
- [x] 瀏覽器驗證 Cards／Table、狀態保留與手機版
- [x] 修正手機版 Topic Grid 全頁水平溢位
- [x] 重產真實 README／topics／JSON／metadata（151 筆）
- [x] 最終 Robot Framework 回歸（16／16）
- [x] 根目錄與 Git 狀態確認（不 commit、不 push）

## Phase 14：Topic `other` 與 CI/CD 修復

- [x] 檢視 GitHub 遠端 workflows、run、job 與失敗 log
- [x] 確認舊 Pages workflow 失敗根因為 repository 當時尚未啟用 Pages
- [x] 再次稽核並確認 GitHub 預設 Pages workflow 已連續成功 2 次
- [x] 確認 Pages 網址與 HTTPS 狀態
- [x] 移除 Ruby／Bundler／Jekyll 依賴，改為純靜態 Pages artifact
- [x] 將誤導性的 Jekyll workflow 檔名整理為 `ci-pages.yml`
- [x] CI 在 push／pull request／手動觸發時先跑 Robot 與快照契約
- [x] CD 僅在 `verify` 成功且非 pull request 時執行
- [x] 保留 Stars 同步 workflow 的測試先行與失敗關閉
- [x] `FocusedTopicPolicy` 將未命中聚焦 Topic 的 repositories 收入最底下 `other`
- [x] `other` 依 repository `full_name` 去重
- [x] 網站 Topic chips／下拉／篩選支援固定在最後的「其他 / other」
- [x] 重產真實 README／topics／JSON／metadata（152 筆；`other` 91 筆）
- [x] Workflow YAML 解析成功
- [x] Robot Framework 全數通過（18／18）
- [x] 真實瀏覽器驗證 `other`、Cards／Table、390px 響應式與 console
- [x] 根目錄測試產物集中於 `artifacts/`（不 commit、不 push）
- [ ] 使用者 commit／push 後確認新 CI/CD run 與 Pages URL

## Phase 15：Table 優先顯示

- [x] 將 Table 按鈕排列在 Cards 前面
- [x] 初次開啟、沒有既有偏好時預設使用 Table
- [x] 尊重已儲存的 Cards／Table 明確偏好
- [x] 將預設選擇封裝於 `StarModel`，維持 MVC 責任邊界
- [x] 初始 HTML 的 active／`aria-pressed` 狀態與 Table 預設一致
- [x] 新增 Robot Framework Table 預設與偏好保存契約
- [x] 更新 `README.md`、`docs/architecture.md`、`docs/iterate.md`、`docs/task.md`
- [x] 重新同步 GitHub Stars 快照（152 筆；482 Topics；`other` 92 筆）
- [x] Robot Framework 全數通過（19／19）
- [x] 真實瀏覽器驗證初次 Table、Cards 偏好還原與手機版
- [x] 根目錄與 Git 狀態確認（不 commit、不 push）

## Phase 16：母資料夾與文件集中整理

- [x] 根目錄可見檔案只保留 `README.md`、`topic.md`、`main.py`
- [x] 將 `architecture.md`、`iterate.md`、`task.md`、`refer.md` 移至 `docs/`
- [x] 新增 `docs/AGENT.md` 協作規範
- [x] 將網站入口、CSS、JavaScript、資料快照集中至 `web/`
- [x] 將依賴清單移至 `config/requirements.txt`
- [x] 更新 `SyncController` 產物路徑與 `main.py --serve` 網站根目錄
- [x] 更新 CI/CD、排程、Robot 與 README 的全部路徑
- [x] README 新增對 [goodjack/stars](https://github.com/goodjack/stars) 的特別感謝
- [x] 新增 Robot Framework 根目錄結構契約
- [x] 重新同步真實 GitHub Stars 產物（153 筆；486 Topics；`other` 92 筆）
- [x] Robot Framework 全數通過（20／20）
- [x] 真實瀏覽器驗證重構後網站（Table 預設、Cards 偏好、390px、console）
- [x] 移除空舊目錄並確認未 push

## Phase 17：系統進階統計分析、最愛標註、分頁導覽與 CLI 擴充

- [x] 實作 `AnalyticsCalculator` (`app/services/analytics.py`) 計算語言分佈、Topics 覆蓋與 Star 趨勢
- [x] 擴充 `SyncController` 將數據分析結果寫入 `web/data/sync-meta.json`
- [x] `main.py` CLI 新增 `--analytics` (控制台數據摘要) 與 `--export {csv,json}` 選項
- [x] 實作 Web 前端互動式「📊 數據分析 Dashboard Modal」與 Glassmorphism 視圖進度條
- [x] 實作 Web 前端最愛 ⭐ 標註功能，支援 `localStorage` 持久化與「⭐ 僅限最愛」/「📝 僅有筆記」篩選
- [x] 實作 Web 前端動態分頁 (Pagination)，支援 20 / 50 / 100 / 全部筆數控制與上下頁切換
- [x] 撰寫 5 項全新 Robot Framework 測試（涵蓋 CLI analytics, CSV 匯出, Web Analytics Modal, Favorites, Pagination）
- [x] 重新同步 `Andy87877` 的 152 筆真實 GitHub Stars 快照
- [x] Robot Framework 25 項測試全數通過（25／25）
- [x] 更新活文件 (`README.md`、`docs/architecture.md`、`docs/iterate.md`、`docs/task.md`、`docs/AGENT.md`)
- [x] 根目錄僅保留 `README.md`、`topic.md`、`main.py` 3 個可見檔案（測試報告置於 `artifacts/robot-reports/`）

## Phase 18：資料快照 Git 衝突修復、複製 URL、回到頂部與資料契約測試

- [x] 診斷並清除 `web/data/sync-meta.json` 與 `web/data/stars.json` 中的 Git 衝突標記
- [x] 執行 Python 驗證指令驗證 JSON 解析與 `repositoryCount` / `isLiveSnapshot` 相符
- [x] 在 Table / Cards 增加 📋 複製專案 URL 按鈕與 Toast 提示
- [x] 在 Web UI 增加浮動 ⬆ 回到頂部按鈕，滾動超過 300px 時平滑回頂
- [x] 撰寫 Robot Framework `Dataset Snapshot Integrity Contract` 測試
- [x] Robot Framework 26 項測試全數通過（26／26）
- [x] 更新活文件 (`README.md`、`docs/architecture.md`、`docs/iterate.md`、`docs/task.md`、`docs/AGENT.md`)

## Phase 19：數據增減異動追蹤 (Delta Tracking)、README 視覺化圖表與 GitHub Actions 豐富 Commit 資訊

- [x] 擴充 `SyncController` 讀取上一份快照計算專案增減量 (`previousRepositoryCount`, `deltaCount`, `formattedDelta`, `formattedUpdatedAt`)
- [x] 升級 `MarkdownLanguageRenderer` 自動產生 Mermaid 語言 Top 10 與 Topic Top 10 圆餅圖、Shields.io 統計 Badges 與 Unicode 長條圖表格
- [x] 更新 `.github/workflows/schedules.yml` Commit 步驟，透過 Python 自動從 `sync-meta.json` 提取豐富的 Commit 標題 (總數, 增減, 時間) 與詳細 Body 紀錄
- [x] 升級 Web 前端 Data Status 區塊與 Model，動態呈現 Star 異動增減與在地化 (Asia/Taipei) 時間
- [x] 撰寫 Robot Framework 異動計算與 Rich Commit Workflow 契約測試，測試套件提升至 27 項全數通過 (27／27)
- [x] 重新同步 `Andy87877` 的 155 筆真實 GitHub Stars 快照
- [x] 完整更新活文件 (`README.md`、`docs/architecture.md`、`docs/iterate.md`、`docs/task.md`、`docs/AGENT.md`)

## Phase 20：README.md 重構為 Topic 聚焦總覽與獨立 `language.md` 程式語言分類

- [x] 重構 `README.md` 改為呈現 Topic 聚焦分類、涵蓋圖表與熱門標籤導覽
- [x] 建立獨立 `language.md` 專屬收納依主要程式語言分類之專案清單
- [x] 升級 `SyncController` 與 `AtomicFilePublisher` 自動產出 `README.md` 與 `language.md` 並清除舊 `topic.md`
- [x] 更新根目錄規範 (`README.md`, `language.md`, `main.py`) 與 GitHub Actions 排程追蹤路徑
- [x] 更新 Robot Framework 測試契約與測試資料建置
- [x] 重新同步 `Andy87877` 156 筆真實 Star 快照
- [x] 完整更新活文件 (`README.md`、`docs/architecture.md`、`docs/iterate.md`、`docs/task.md`、`docs/AGENT.md`)

## Phase 21：標頭精簡（移除 Delta 與 Shields Badges）、CC0-1.0 授權說明與網站 Andy87877 頁尾版權標誌

- [x] 移除 `README.md` 與 `language.md` 標頭的 Delta 增減文字與 Shields.io 標籤
- [x] 新增 `CC0-1.0 Universal License` 授權宣告章節至 `README.md` 與 `language.md`
- [x] 在 Web 網頁 (`web/index.html`) 底部新增 Glassmorphism 頁尾與 Andy87877 專屬版權標誌
- [x] 擴充 `github_client.py` 於無 Token 遇 REST 403 限額時自動取用本機快照
- [x] 擴充 Robot Framework `Page Renders CC0 License Footer` 測試（全數 28/28 項 PASS 通過）
- [x] 重新同步 `Andy87877` 156 筆真實 Star 快照
- [x] 完整更新活文件 (`README.md`、`docs/architecture.md`、`docs/iterate.md`、`docs/task.md`、`docs/AGENT.md`)

## Phase 22：專案根目錄全新 LICENSE 檔案、頁尾徽章升級與完整授權對接

- [x] 建立專案根目錄全新獨立 `LICENSE` 檔案，收錄完整 CC0 1.0 Universal Legal Code
- [x] 升級 `README.md` 與 `language.md` 授權連結指向根目錄 `[LICENSE](LICENSE)`
- [x] 升級 `web/index.html` 頁尾，加入專屬 CC0 1.0 視覺化徽章與 Andy87877 著作權標誌
- [x] 擴充 Robot Framework `Verify LICENSE File Exists And Contains CC0 1.0` 測試（測試套件達到 29/29 全數通過）
- [x] 重新同步 `Andy87877` 156 筆真實 Star 快照
- [x] 完整更新活文件 (`README.md`、`docs/architecture.md`、`docs/iterate.md`、`docs/task.md`、`docs/AGENT.md`)

## Phase 23：CI 測試斷言除錯 (Troubleshooting) 與 HTML 屬性斷言健壯化

- [x] 診斷並修正 Robot Framework `Frontend Defaults To Table And Preserves Explicit Preference` 因 HTML 換行導致的字串比對失敗
- [x] 健壯化 `tests/test_web_contract.robot` 屬性斷言，防止未來格式化換行干擾測試
- [x] 重新驗證 Robot Framework 全套 29 項測試（29/29 PASS 100% 通過）
- [x] 重新同步 `Andy87877` 156 筆真實 Star 快照
- [x] 完整更新活文件 (`README.md`、`docs/architecture.md`、`docs/iterate.md`、`docs/task.md`、`docs/AGENT.md`)

## Phase 24：⌨️ 鍵盤快捷鍵指南 Modal、GitHub Pages 部署說明與全套契約驗證

- [x] 新增 Web 鍵盤快捷鍵指南 Modal (`⌨️` 按鈕 / `?` 快捷鍵，對應 `/`, `Esc`, `t`, `d`, `?`)
- [x] 升級 `web/index.html` 與 `web/css/style.css` 鍵盤 `<kbd>` 標籤視覺樣式與彈窗設計
- [x] 擴充 Robot Framework `Frontend Supports Keyboard Shortcuts Modal` 測試（測試套件提升至 30/30 全數通過）
- [x] 說明 GitHub Pages 部署機制 (Commit & Push 至 `main` 分支觸發 GitHub Actions `ci-pages.yml` 自動佈署至 Pages)
- [x] 重新同步 `Andy87877` 156 筆真實 Star 快照
- [x] 完整更新活文件 (`README.md`、`docs/architecture.md`、`docs/iterate.md`、`docs/task.md`、`docs/AGENT.md`)

## Phase 25：實用性與 UI/UX 大幅升級：README Top 10 精選展台、現有篩選標籤列與點擊標頭排序

- [x] `README.md` 新增「⭐ 收藏星數最高 Top 10 精選 (Showcase)」展示表格，提升 GitHub 上直接瀏覽之實用性與可讀性
- [x] Web 網頁新增「目前篩選條件標籤列 (`#activeFiltersBar`)」，支援單一條件 ✕ 移除與「一鍵重置」
- [x] Web 網頁表格標頭 (Table Headers) 升級為「動態點擊排序 (`.sortable-th`)」，並顯示目前排序箭頭 (`▲`/`▼`)
- [x] 擴充 Robot Framework `Frontend Renders Clickable Table Headers And Active Filter Bar` 測試（測試套件提升至 31/31 全數通過）
- [x] 重新同步 `Andy87877` 159 筆最新真實 Star 快照
- [x] 完整更新活文件 (`README.md`、`docs/architecture.md`、`docs/iterate.md`、`docs/task.md`、`docs/AGENT.md`)

## Phase 26：資料導出格式重構、Markdown 渲染健壯化與 CI/CD Job 權限隔離架構優化

- [x] CSV 導出模組重構：在 `StarModel.js` 的 `exportToCSV()` 加入試算表公式前綴轉義規避 (`csvSafe`)
- [x] Markdown 渲染器重構：在 `renderers.py` 的 `_clean_inline_text()` 加入完整語法字元轉義處理 (`[` `]` `*` `_` `` ` ``)
- [x] GitHub Actions Workflow 權限隔離架構重構：將 `schedules.yml` 解耦拆分為 `fetch-and-verify` (唯讀) 與 `publish` (發布) 雙 Job 管道；`ci-pages.yml` 權限嚴格最少權限化 (Least Privilege)
- [x] 依賴庫套件版本限制更新 (`config/requirements.txt`: `requests>=2.34.2,<3`)
- [x] 擴充 Robot Framework 測試至 34 項 (包含 CSV 導出格式轉義、Markdown 文字轉義與 CI 管道權限隔離契約)，全數 34/34 PASS 100% 通過
- [x] 重新同步 `Andy87877` 160 筆最新真實 Star 快照
- [x] 完整更新活文件 (`README.md`、`docs/architecture.md`、`docs/iterate.md`、`docs/task.md`、`docs/AGENT.md`)

## Phase 27：資料衝突標記清除與 Snapshot 完整性契約驗證

- [x] 診斷並修復 `web/data/stars.json` 與 `web/data/sync-meta.json` 中因 Git 操作產生的 `<<<<<<< HEAD` 衝突標記
- [x] 重新執行 `main.py` 完整同步機制，產出無衝突標記之乾淨靜態快照與 `README.md`、`language.md`
- [x] 驗證 Robot Framework `Dataset Snapshot Integrity Contract` 測試案例全數 34/34 PASS 通過
- [x] 完整更新活文件 (`README.md`、`docs/architecture.md`、`docs/iterate.md`、`docs/task.md`、`docs/AGENT.md`)

## Phase 28：專案創建時間 (createdAt) 全管道記錄、排序與年代分析升級

- [x] 後端 Model 升級：在 `Repository` 領域模型新增 `created_at` 屬性，並更新 `to_dict()` 與 `from_dict()` 序列化
- [x] API Client 擴充：在 `GitHubRESTClient`、`GitHubGraphQLClient` 與 `MockGitHubClient` 中新增 `created_at` / `createdAt` 抓取與映射
- [x] 統計分析器擴充：在 `AnalyticsCalculator` 中計算專案創建年份分佈 (`createdByYear`)
- [x] 前端 Model & View 升級：
  - `StarModel.js` 支援 `createdAt` 規格化、`created-desc` / `created-asc` 排序、`createdYearlyTrend` 計算與 CSV 匯出欄位
  - `StarView.js` 在 Cards 檢視加入專案創建日期標籤、Table 檢視加入「創建日期」欄位與可點擊雙向排序標頭、數據分析 Modal 加入「專案創建年代分佈 (Created Timeline)」
  - `index.html` 排序選單新增「創建時間 (新 → 舊)」與「創建時間 (舊 → 新)」
- [x] 擴充 Robot Framework 測試至 36 項（新增 `Verify Repository Created At Serialization Contract` 與 `Frontend Supports Created Time Tracking And Sorting`），全數 36/36 PASS 100% 通過
- [x] 重新同步 `Andy87877` 163 筆最新真實 Star 快照（包含各專案的 `createdAt`）
- [x] 完整更新活文件 (`README.md`、`docs/architecture.md`、`docs/iterate.md`、`docs/task.md`、`docs/AGENT.md`)

## Phase 29：篩選介面大整頓、語言與 Topic 複選支援 (Multi-Select) 與精緻 UI/UX 升級

- [x] 前端 Model 複選架構升級 (`StarModel.js`)：支援 `languages` 與 `topics` 多選陣列、`toggleLanguage()`, `toggleTopic()`, `setTopicMatchMode()` (支援 OR 聯集與 AND 交集)
- [x] 介面佈局去蕪存菁 (`index.html`)：精簡介面並移除重複冗餘的下拉選單，建立專屬標籤複選群組
- [x] 前端 View 交互升級 (`StarView.js`)：多選 Chip Pills 點選切換高亮與選中徽章 (`✓`)，多選 Topic 時提供匹配邏輯切換開關
- [x] 篩選狀態列全面優化 (`activeFiltersBar`)：無條件時隱藏無任何虛線雜訊，有條件時提供單一條件獨立移除標籤與一鍵重置
- [x] CSS 美化與自訂纖細捲軸 (`style.css`)：升級標籤區 5px 平滑微滾動條，徹底消除系統預設黑色粗捲軸
- [x] 擴充 Robot Framework 測試至 37 項（新增 `Frontend Supports Multi-Select Filter Contracts`），全數 37/37 PASS 100% 通過
- [x] 重新同步 `Andy87877` 164 筆最新真實 Star 快照
- [x] 完整更新活文件 (`README.md`、`docs/architecture.md`、`docs/iterate.md`、`docs/task.md`、`docs/AGENT.md`)

## Phase 30：動態分頁頁碼狀態修復與極致平滑導航升級 (Pagination UX Hardening)

- [x] View DOM 引用補全 (`StarView.js`)：修復 `this.pageIndicator`、`this.firstPageBtn`、`this.lastPageBtn`、`this.backToTopBtn` 於建構式之未綁定問題，確保「第 X / Y 頁 (共 N 筆)」動態正確計算與渲染
- [x] 分頁導航強化 (`index.html`)：新增「« 首頁」與「末頁 »」快捷按鈕，形成「« 首頁 ‹ 上一頁 [第 1 / 9 頁 (共 164 筆)] 下一頁 › 末頁 »」完整控制鏈
- [x] 互動控制器升級 (`StarController.js`)：綁定所有分頁按鈕並實作 `scrollToRepositories()` 平滑滾動至專案列表頂部，切換頁面不迷航
- [x] UI/UX 樣式美化 (`style.css`)：升級分頁標籤膠囊高亮外觀、加強按鈕 disabled 狀態視覺反饋與響應式排版
- [x] 擴充 Robot Framework 測試：強化 `Frontend Supports Pagination Navigation Controls` 契約檢驗
- [x] 重新同步 `Andy87877` 164 筆最新真實 Star 快照
- [x] 完整更新活文件 (`README.md`、`docs/architecture.md`、`docs/iterate.md`、`docs/task.md`、`docs/AGENT.md`)

## Phase 31：電資風格亮色視覺系統重構、全模組零卡頓效能引擎、MVC/OOP/SOLID 深度重構與三層自動化測試 (Unit + Robot + Performance)

- [x] 視覺與 UI/UX 重塑：導入「電資工程儀表板 / 亮色電路藍圖 (EE/CS Light Schematic)」設計系統（亮色為主、工程網格、等寬遙測字體、硬體狀態 LED、IC 晶片品牌圖示、高對比可讀性與深色示波器副主題）
- [x] 全模組零卡頓效能引擎：移除卡片與區塊昂貴 `backdrop-filter` 合成負擔、建立預先索引查詢引擎 (`RepositoryQueryEngine`)、快取 `Intl.DateTimeFormat`、實作分區髒檢查局部重繪 (Dirty-Check Partial DOM Updates)、`requestAnimationFrame` 繪製排程、被動捲動監聽與 CSS `content-visibility: auto` 隔離
- [x] 前端 MVC / OOP / SOLID 模組化重構：將 `web/js/` 依單一責任與依賴反轉原則拆分為 `services/` (`StorageService`, `GitHubDataSource`, `RepositoryQueryEngine`, `AnalyticsEngine`, `CsvExportService`, `PerformanceMonitor`) 與 `views/` (`ViewHelpers`, `RepositoryRenderer`, `AnalyticsRenderer`, `StarView`)，並以 `app.js` 作為 Composition Root
- [x] 後端 Python SOLID/DIP 強化：新增 `IAnalyticsCalculator` 抽象介面並強化 `SyncController` 建構子依賴注入與 `renderers.py` 文件同步
- [x] 互動體驗強化：搜尋欄快速清除鈕、常用語言依專案數降冪排序、點擊卡片 Topic 標籤直接篩選、點擊數據分析語言/Topic 互動篩選、視覺化柱狀時間軸直方圖、新增快捷鍵 (`a`, `r`) 與即時渲染延遲遙測顯示
- [x] 三層自動化測試建設：
  - [x] Python 單元測試 (`tests/unit/`：23 項測試全數 PASS)
  - [x] 效能基準測試 (`tests/performance/`：7 項高規模 2,000～5,000 筆壓測 SLA 與前端防卡頓契約測試全數 PASS)
  - [x] Robot Framework 驗收測試擴充 (`tests/*.robot`：42 項契約與整合測試全數 PASS)
- [x] CI/CD 升級：更新 `.github/workflows/ci-pages.yml` 與 `schedules.yml` 完整執行 Unit + Performance + Robot 三層測試驗證
- [x] 本機全套測試驗證與真實瀏覽器桌面 (1440px) / 手機 (390px) 零卡頓、零水平溢位與零 console 錯誤 QA
- [x] 同步更新所有活文件 (`docs/AGENT.md`, `docs/architecture.md`, `docs/iterate.md`, `docs/task.md`, `README.md`)
- [x] Commit 並 Push 至 `main` 分支，追蹤確認 GitHub Actions CI/CD 全數成功部署

## Phase 32：星群關聯圖譜、多維精確數據分析、去 AI 味工程介面與 Swagger OpenAPI 3.1

- [x] 後端圖論與多維分析引擎 (`app/services/`)：
  - [x] 建立 `IGraphBuilder` / `StarGraphBuilder` (`app/services/graph_builder.py`)：依真實共同 Topic、同作者／組織與可選同語言建立對稱加權邊，執行連通分量分群（BFS）、樞紐節點度數（Hub Degree）與圖密度計算
  - [x] 擴充 `AnalyticsCalculator` (`app/services/analytics.py`)：新增中位數／P90 Stars、Fork/Star 比率、星等對數規模區間、維護活躍度健康分層、收藏距創建年齡分佈、近月度活躍度、熱門作者排行榜、Topic 共現配對矩陣，所有加總與分桶數學精確一致
  - [x] 建立 `OpenAPISpecBuilder` (`app/services/openapi_spec.py`)：產生合規 OpenAPI 3.1.0 規格書 (`web/api/openapi.json`)，涵蓋本機即時查詢端點與 GitHub Pages 靜態 JSON API 端點
- [x] Swagger UI 與 Python REST API 伺服器 (`app/api/` & `web/swagger/`)：
  - [x] 建立模組化 MVC/SOLID API 層 (`app/api/service.py`, `app/api/router.py`, `app/api/server.py`) 並整合進 `main.py --serve`（支援 `/api/v1/health`, `/api/v1/meta`, `/api/v1/repositories`, `/api/v1/repositories/{owner}/{name}`, `/api/v1/analytics`, `/api/v1/graph`, `/api/openapi.json`, `/docs`, `/swagger/`）
  - [x] `SyncController` 原子同步產出靜態 API 端點（`web/api/v1/repositories.json`, `analytics.json`, `graph.json`, `meta.json`, `web/api/openapi.json`）使 GitHub Pages 亦可實測 Try it out
  - [x] 建立 `web/swagger/index.html` 與 `explorer.js`：線上載入官方 Swagger UI 5，離線自動降級為內建零依賴 OpenAPI 互動測試器
- [x] 前端星群關聯圖譜與多維分析（Zero-Lag Canvas + SOLID）：
  - [x] 建立 `GraphEngine.js`（前端圖譜計算與連通分量分群，演算法與後端完全一致）
  - [x] 建立 `GraphCanvasView.js`（HiDPI HTML5 Canvas 力導向佈局、自動冷卻休眠 CPU 0%、螢幕空間標籤防碰撞、拖曳節點、平移縮放、懸停一跳鄰居高亮、點擊右側節點檢視器與鄰居跳轉）
  - [x] 升級 `AnalyticsEngine.js` 與 `AnalyticsRenderer.js`：呈現 8 大分析維度（含中位數／P90、語言多指標切換、星等區間分佈、維護健康度、收藏年齡差、熱門作者、Topic 共現點擊 AND 篩選、星群圖樞紐節點）
- [x] 全面去除 AI 味與工程級亮色 UI/UX 打磨：
  - [x] 移除樣板科幻文案與多餘 emoji，改採簡潔克制的實務工程術語與統一線框 SVG 圖示
  - [x] 整合 `Table`｜`關聯圖譜`｜`Cards` 三模式檢視與 Swagger 入口，保留 Table 預設與 390px 行動版零溢位
- [x] 三層自動化測試與資料正確性驗證：
  - [x] 單元測試 (`tests/unit/`：31 項全數 PASS，含圖譜握手定理與真實邊驗證、8 維數學不變量、OpenAPI 3.1 與即時 HTTP API 測試)
  - [x] 效能測試 (`tests/performance/`：9 項全數 PASS，含 1,000 節點圖譜、5,000 筆統計與 API 100 次查詢 SLA)
  - [x] Robot Framework (`tests/*.robot`：45 項全數 PASS，含 `test_swagger_api.robot` 靜態快照一致性契約)
- [x] 更新活文件（`docs/AGENT.md`, `docs/architecture.md`, `docs/iterate.md`, `docs/task.md`, `README.md`）與 CI/CD 契約檢查
- [x] 本機三層測試 + 真實瀏覽器（清單／圖譜／分析／Swagger／390px）零錯誤 QA
- [x] Push 至 `main` 並驗證 GitHub Actions CI/CD 全部通過部署

## Phase 33：授權改為 MIT License（保留署名）、互動探索遊樂場、初次訪客快速上手與獨立 Swagger API 測試套件

- [x] 根目錄 `LICENSE` 變更為 MIT License（Copyright (c) 2026 Andy87877 (Andy Hsieh)，允許商用與修改，散布時須保留作者版權聲明與授權條款）
- [x] 全站與文件授權同步：更新 `app/services/renderers.py`、`app/services/openapi_spec.py`、`web/index.html`、`README.md`、`language.md` 與 `docs/` 全面改為 MIT License
- [x] 後端探索與比較引擎 (`app/services/discovery.py`)：
  - [x] 建立 `IDiscoveryService` / `StarDiscoveryService`：依真實資料計算 6 大主題尋寶路線（冷門寶藏、殿堂經典、近期收藏、台灣／在地足跡、AI Agent 工具鏈、系統與硬體底層）、6 軸技術雷達分數、每日精選盲盒、無平手之真實專案對決抽樣 (`generate_duel`) 與雙專案並排比較 (`compare_repositories`)
  - [x] 擴充 `SyncController` 原子發布 `web/api/v1/discovery.json`，並擴充 `OpenAPISpecBuilder` 與 `app/api/` 新增 `/api/v1/discovery.json`、`/api/v1/discovery`、`/api/v1/duel`、`/api/v1/compare`
- [x] 前端初次訪客引導與探索遊樂場 (MVC / OOP / SOLID + Zero-Lag)：
  - [x] 建立可收合之「初次訪客快速上手引導條」(`#onboardingBanner`)：一眼看懂網站玩法，一鍵直達關聯圖譜、探索遊樂場、深度分析或低調寶藏
  - [x] 建立 `DiscoveryEngine.js`（與後端演算法完全一致）與 `ExplorePlaygroundView.js`（主題尋寶路線一鍵套用篩選、誰的星星多互動對決小遊戲含連勝與最高紀錄、純 SVG 6 軸技術雷達圖、每日精選盲盒）
  - [x] 檢視模式擴充為 `Table`（預設）｜`關聯圖譜`｜`探索遊樂場`｜`Cards`（新增快捷鍵 `e`）
- [x] 四層自動化測試完整建設：
  - [x] 單元測試 (`tests/unit/`：35 項全數 PASS，含 `test_discovery.py`)
  - [x] 獨立 Swagger API 測試套件 (`tests/api/test_swagger_api.py`：6 項全數 PASS，自動遍歷全數 14 條 OpenAPI 3.1 端點與 400/404/405 契約)
  - [x] 效能測試 (`tests/performance/`：10 項全數 PASS，含 1,000 筆探索引擎 `10.20ms` 與 API 混合查詢 `1.35ms/req`)
  - [x] Robot Framework (`tests/*.robot`：46 項全數 PASS，含 MIT License 契約與獨立 Swagger API 測試整合)
- [x] 更新 `.github/workflows/ci-pages.yml` 與 `schedules.yml` 執行四層測試（Unit + Swagger API + Performance + Robot）
- [x] 同步更新 `docs/`（`AGENT.md`, `architecture.md`, `iterate.md`, `task.md`）與 `README.md`
- [x] 本機四層測試 + 真實瀏覽器 QA（初次引導、探索遊樂場對決與雷達圖、MIT 頁尾、Swagger 新端點、390px 手機零溢位）
- [x] Commit 並 Push 至 `main`，驗證 GitHub Actions CI/CD 全數成功部署











