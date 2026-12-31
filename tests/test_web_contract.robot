*** Settings ***
Documentation     Static Web accessibility, Star Graph, 8-dimension analytics, Swagger API link, SOLID modularity, and zero-lag contracts.
Library           OperatingSystem

*** Test Cases ***
Page Exposes Loading Status And Accessible Main Controls
    ${html}=    Get File    ${CURDIR}${/}..${/}web${/}index.html
    Should Contain    ${html}    id="dataStatus"
    Should Contain    ${html}    aria-live="polite"
    Should Contain    ${html}    id="clearFiltersBtn"
    Should Contain    ${html}    aria-label=
    Should Contain    ${html}    role="dialog"
    Should Contain    ${html}    id="viewModeToggle"
    Should Contain    ${html}    data-view-mode="cards"
    Should Contain    ${html}    data-view-mode="table"
    Should Contain    ${html}    data-view-mode="graph"
    Should Contain    ${html}    data-view-mode="explore"
    Should Contain    ${html}    id="onboardingBanner"

Frontend Model Uses Live GitHub API With Cached Fallback
    ${model}=         Get File    ${CURDIR}${/}..${/}web${/}js${/}models${/}StarModel.js
    ${datasource}=    Get File    ${CURDIR}${/}..${/}web${/}js${/}services${/}GitHubDataSource.js
    Should Contain    ${datasource}    application/vnd.github.star+json
    Should Contain    ${datasource}    https://api.github.com/users/
    Should Contain    ${datasource}    encodeURIComponent(username)
    Should Contain    ${datasource}    AbortController
    Should Contain    ${model}    loadCachedDataset
    Should Contain    ${model}    refreshFromGitHub

Frontend Supports Clear Filters And Keyboard Modal Exit
    ${controller}=    Get File    ${CURDIR}${/}..${/}web${/}js${/}controllers${/}StarController.js
    Should Contain    ${controller}    clearFilters
    Should Contain    ${controller}    Escape

Frontend Supports Card Table And Star Graph Views
    ${model}=         Get File    ${CURDIR}${/}..${/}web${/}js${/}models${/}StarModel.js
    ${view}=          Get File    ${CURDIR}${/}..${/}web${/}js${/}views${/}StarView.js
    ${renderer}=      Get File    ${CURDIR}${/}..${/}web${/}js${/}views${/}RepositoryRenderer.js
    ${graph_view}=    Get File    ${CURDIR}${/}..${/}web${/}js${/}views${/}GraphCanvasView.js
    ${controller}=    Get File    ${CURDIR}${/}..${/}web${/}js${/}controllers${/}StarController.js
    Should Contain    ${model}    setViewMode
    Should Contain    ${model}    gsm_view_mode
    Should Contain    ${model}    buildStarGraph
    Should Contain    ${view}    renderRepoTable
    Should Contain    ${renderer}    class="repo-table"
    Should Contain    ${renderer}    class TableViewRenderer
    Should Contain    ${renderer}    class CardViewRenderer
    Should Contain    ${graph_view}    id="starGraphCanvas"
    Should Contain    ${graph_view}    id="graphInspector"
    Should Contain    ${controller}    data-view-mode

Frontend Defaults To Table And Preserves Explicit Preference
    ${html}=    Get File    ${CURDIR}${/}..${/}web${/}index.html
    ${model}=    Get File    ${CURDIR}${/}..${/}web${/}js${/}models${/}StarModel.js
    Should Contain    ${html}    id="tableViewBtn"
    Should Contain    ${html}    data-view-mode="table"
    Should Contain    ${html}    aria-pressed="true"
    ${table_position}=    Evaluate    $html.index('id="tableViewBtn"')
    ${cards_position}=    Evaluate    $html.index('id="cardsViewBtn"')
    Should Be True    ${table_position} < ${cards_position}
    Should Contain    ${model}    const storedViewMode
    Should Contain    ${model}    ['table', 'cards', 'graph', 'explore'].includes(storedViewMode)
    Should Contain    ${model}    : 'table';

Frontend Topic Navigation Includes A Bottom Other Bucket
    ${model}=     Get File    ${CURDIR}${/}..${/}web${/}js${/}models${/}StarModel.js
    ${engine}=    Get File    ${CURDIR}${/}..${/}web${/}js${/}services${/}RepositoryQueryEngine.js
    ${view}=      Get File    ${CURDIR}${/}..${/}web${/}js${/}views${/}StarView.js
    Should Contain    ${model}    otherTopic: 'other'
    Should Contain    ${model}    focusedTopicNames
    Should Contain    ${engine}    isOtherFilter
    Should Contain    ${engine}    _hasFocusedTopic
    Should Contain    ${view}    const otherTopic
    Should Contain    ${view}    其他 / other

Frontend Exposes Rich Multi Dimensional Analytics Modal
    ${html}=         Get File    ${CURDIR}${/}..${/}web${/}index.html
    ${model}=        Get File    ${CURDIR}${/}..${/}web${/}js${/}models${/}StarModel.js
    ${engine}=       Get File    ${CURDIR}${/}..${/}web${/}js${/}services${/}AnalyticsEngine.js
    ${view}=         Get File    ${CURDIR}${/}..${/}web${/}js${/}views${/}StarView.js
    ${analytics}=    Get File    ${CURDIR}${/}..${/}web${/}js${/}views${/}AnalyticsRenderer.js
    Should Contain    ${html}    id="analyticsBtn"
    Should Contain    ${html}    id="analyticsModal"
    Should Contain    ${model}    calculateAnalytics
    Should Contain    ${engine}    medianStars
    Should Contain    ${engine}    p90Stars
    Should Contain    ${engine}    topicCooccurrences
    Should Contain    ${engine}    maintenanceHealth
    Should Contain    ${engine}    discoveryAge
    Should Contain    ${view}    renderAnalyticsContent
    Should Contain    ${analytics}    renderHistogram
    Should Contain    ${analytics}    data-analytics-lang
    Should Contain    ${analytics}    data-analytics-topic
    Should Contain    ${analytics}    data-analytics-pair
    Should Contain    ${analytics}    data-analytics-owner

Frontend Supports Repository Favorites Marking
    ${html}=        Get File    ${CURDIR}${/}..${/}web${/}index.html
    ${model}=       Get File    ${CURDIR}${/}..${/}web${/}js${/}models${/}StarModel.js
    ${renderer}=    Get File    ${CURDIR}${/}..${/}web${/}js${/}views${/}RepositoryRenderer.js
    Should Contain    ${html}    <option value="favorites">⭐ 僅限最愛</option>
    Should Contain    ${model}    toggleFavorite
    Should Contain    ${model}    gsm_repo_favorites
    Should Contain    ${renderer}    toggle-fav-btn

Frontend Supports Pagination Navigation Controls
    ${html}=          Get File    ${CURDIR}${/}..${/}web${/}index.html
    ${model}=         Get File    ${CURDIR}${/}..${/}web${/}js${/}models${/}StarModel.js
    ${view}=          Get File    ${CURDIR}${/}..${/}web${/}js${/}views${/}StarView.js
    ${controller}=    Get File    ${CURDIR}${/}..${/}web${/}js${/}controllers${/}StarController.js
    Should Contain    ${html}    id="paginationBar"
    Should Contain    ${html}    id="pageSizeSelect"
    Should Contain    ${html}    id="pageIndicator"
    Should Contain    ${html}    id="firstPageBtn"
    Should Contain    ${html}    id="lastPageBtn"
    Should Contain    ${model}    getPaginatedRepositories
    Should Contain    ${model}    setPageSize
    Should Contain    ${view}    renderPagination
    Should Contain    ${view}    this.pageIndicator
    Should Contain    ${controller}    firstPageBtn
    Should Contain    ${controller}    lastPageBtn

Dataset Snapshot Integrity Contract
    ${stars_content}=    Get File    ${CURDIR}${/}..${/}web${/}data${/}stars.json
    ${meta_content}=     Get File    ${CURDIR}${/}..${/}web${/}data${/}sync-meta.json
    Should Not Contain   ${stars_content}    <<<<<<<
    Should Not Contain   ${meta_content}     <<<<<<<
    ${stars}=            Evaluate            json.loads($stars_content)    modules=json
    ${meta}=             Evaluate            json.loads($meta_content)     modules=json
    Should Be True       len($stars) == $meta['repositoryCount']
    Should Be Equal      ${meta['username']}   Andy87877
    Should Be True       ${meta['isLiveSnapshot']}

Page Renders MIT License Attribution Footer And Swagger Link
    ${html}=    Get File    ${CURDIR}${/}..${/}web${/}index.html
    Should Contain        ${html}    class="site-footer"
    Should Contain        ${html}    Andy87877
    Should Contain        ${html}    MIT License
    Should Not Contain    ${html}    CC0-1.0
    Should Contain        ${html}    id="swaggerApiLink"
    Should Contain        ${html}    href="swagger/index.html"

Frontend Supports Keyboard Shortcuts Modal
    ${html}=          Get File    ${CURDIR}${/}..${/}web${/}index.html
    ${view}=          Get File    ${CURDIR}${/}..${/}web${/}js${/}views${/}StarView.js
    ${controller}=    Get File    ${CURDIR}${/}..${/}web${/}js${/}controllers${/}StarController.js
    Should Contain    ${html}    id="shortcutsModal"
    Should Contain    ${html}    id="shortcutsBtn"
    Should Contain    ${view}    openShortcutsModal
    Should Contain    ${controller}    toggleShortcutsModal

Frontend Renders Clickable Table Headers And Active Filter Bar
    ${html}=          Get File    ${CURDIR}${/}..${/}web${/}index.html
    ${view}=          Get File    ${CURDIR}${/}..${/}web${/}js${/}views${/}StarView.js
    ${renderer}=      Get File    ${CURDIR}${/}..${/}web${/}js${/}views${/}RepositoryRenderer.js
    ${controller}=    Get File    ${CURDIR}${/}..${/}web${/}js${/}controllers${/}StarController.js
    Should Contain    ${html}    id="activeFiltersBar"
    Should Contain    ${html}    id="activeFiltersContainer"
    Should Contain    ${view}    renderActiveFilters
    Should Contain    ${renderer}    sortable-th
    Should Contain    ${controller}    clearAllActiveFiltersBtn

Frontend CSV Export Escapes Formula Prefixes
    ${model}=    Get File    ${CURDIR}${/}..${/}web${/}js${/}models${/}StarModel.js
    ${csv}=      Get File    ${CURDIR}${/}..${/}web${/}js${/}services${/}CsvExportService.js
    Should Contain    ${model}    exportToCSV
    Should Contain    ${csv}    csvSafe
    Should Contain    ${csv}    /^[\\t\\r ]*[=+\\-@]/

Frontend Supports Created Time Tracking And Sorting
    ${engine}=       Get File    ${CURDIR}${/}..${/}web${/}js${/}services${/}RepositoryQueryEngine.js
    ${analytics}=    Get File    ${CURDIR}${/}..${/}web${/}js${/}services${/}AnalyticsEngine.js
    ${renderer}=     Get File    ${CURDIR}${/}..${/}web${/}js${/}views${/}RepositoryRenderer.js
    ${html}=         Get File    ${CURDIR}${/}..${/}web${/}index.html
    Should Contain    ${engine}    createdAt
    Should Contain    ${engine}    created-desc
    Should Contain    ${engine}    created-asc
    Should Contain    ${analytics}    createdYearlyTrend
    Should Contain    ${renderer}    創建日期
    Should Contain    ${html}    value="created-desc"
    Should Contain    ${html}    value="created-asc"

Frontend Supports Multi-Select Filter Contracts
    ${model}=         Get File    ${CURDIR}${/}..${/}web${/}js${/}models${/}StarModel.js
    ${view}=          Get File    ${CURDIR}${/}..${/}web${/}js${/}views${/}StarView.js
    ${controller}=    Get File    ${CURDIR}${/}..${/}web${/}js${/}controllers${/}StarController.js
    Should Contain    ${model}    toggleLanguage
    Should Contain    ${model}    toggleTopic
    Should Contain    ${model}    topicMatchMode
    Should Contain    ${model}    isLanguageSelected
    Should Contain    ${model}    isTopicSelected
    Should Contain    ${view}    chip-check
    Should Contain    ${controller}    toggleTopicMatchModeBtn

Frontend Uses Clean Light Engineering Theme Without Laggy Blur Or AI Clutter
    ${html}=    Get File    ${CURDIR}${/}..${/}web${/}index.html
    ${css}=     Get File    ${CURDIR}${/}..${/}web${/}css${/}style.css
    Should Contain        ${html}    data-theme="light"
    Should Contain        ${html}    id="renderLatencyBadge"
    Should Contain        ${html}    id="clearSearchBtn"
    Should Not Contain    ${html}    CH-01 //
    Should Not Contain    ${html}    SYS.SIGNAL
    Should Not Contain    ${html}    0x00 // NO SIGNAL
    Should Contain        ${css}    --font-mono
    Should Contain        ${css}    radial-gradient(var(--grid-dot)
    Should Contain        ${css}    content-visibility: auto
    Should Not Contain    ${css}    backdrop-filter:
    Should Not Contain    ${css}    transition: all

Frontend Follows Modular SOLID MVC Composition Root
    ${app}=    Get File    ${CURDIR}${/}..${/}web${/}js${/}app.js
    File Should Exist    ${CURDIR}${/}..${/}web${/}js${/}services${/}StorageService.js
    File Should Exist    ${CURDIR}${/}..${/}web${/}js${/}services${/}GitHubDataSource.js
    File Should Exist    ${CURDIR}${/}..${/}web${/}js${/}services${/}RepositoryQueryEngine.js
    File Should Exist    ${CURDIR}${/}..${/}web${/}js${/}services${/}AnalyticsEngine.js
    File Should Exist    ${CURDIR}${/}..${/}web${/}js${/}services${/}GraphEngine.js
    File Should Exist    ${CURDIR}${/}..${/}web${/}js${/}services${/}DiscoveryEngine.js
    File Should Exist    ${CURDIR}${/}..${/}web${/}js${/}services${/}CsvExportService.js
    File Should Exist    ${CURDIR}${/}..${/}web${/}js${/}services${/}PerformanceMonitor.js
    File Should Exist    ${CURDIR}${/}..${/}web${/}js${/}views${/}ViewHelpers.js
    File Should Exist    ${CURDIR}${/}..${/}web${/}js${/}views${/}RepositoryRenderer.js
    File Should Exist    ${CURDIR}${/}..${/}web${/}js${/}views${/}AnalyticsRenderer.js
    File Should Exist    ${CURDIR}${/}..${/}web${/}js${/}views${/}GraphCanvasView.js
    File Should Exist    ${CURDIR}${/}..${/}web${/}js${/}views${/}ExplorePlaygroundView.js
    Should Contain    ${app}    LocalStorageService
    Should Contain    ${app}    RepositoryQueryEngine
    Should Contain    ${app}    GraphEngine
    Should Contain    ${app}    DiscoveryEngine
    Should Contain    ${app}    GraphCanvasView
    Should Contain    ${app}    ExplorePlaygroundView
    Should Contain    ${app}    PerformanceMonitor
    Should Contain    ${app}    TableViewRenderer
    Should Contain    ${app}    CardViewRenderer
    Should Contain    ${app}    AnalyticsRenderer

Frontend Zero Lag Engine Uses Pre Indexing Dirty Checks Thermal Sleep And Passive Scroll
    ${engine}=        Get File    ${CURDIR}${/}..${/}web${/}js${/}services${/}RepositoryQueryEngine.js
    ${helpers}=       Get File    ${CURDIR}${/}..${/}web${/}js${/}views${/}ViewHelpers.js
    ${graph_view}=    Get File    ${CURDIR}${/}..${/}web${/}js${/}views${/}GraphCanvasView.js
    ${view}=          Get File    ${CURDIR}${/}..${/}web${/}js${/}views${/}StarView.js
    ${controller}=    Get File    ${CURDIR}${/}..${/}web${/}js${/}controllers${/}StarController.js
    Should Contain    ${engine}    _baseSearchIndex
    Should Contain    ${engine}    _starredTs
    Should Contain    ${helpers}    SHORT_DATE_FORMATTER
    Should Contain    ${graph_view}    this.alpha > 0.004
    Should Contain    ${view}    this._signatures
    Should Contain    ${controller}    scheduleRender
    Should Contain    ${controller}    passive: true
