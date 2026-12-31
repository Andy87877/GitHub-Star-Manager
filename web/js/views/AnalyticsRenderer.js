/**
 * AnalyticsRenderer (SRP)
 * Renders the 8-dimension mathematically exact Analytics Dashboard:
 * 1. Overview KPIs (Count, Stars, Median/P90, Fork Ratio, Owners, Notes/Favs)
 * 2. Language Multi-Metric Breakdown (switchable Count / Total Stars / Avg Stars)
 * 3. Star Scale Tiers (Log buckets)
 * 4. Maintenance Health (30d / 90d / 365d / Stale / Archived)
 * 5. Discovery Age (Starred - Created median days & stage distribution)
 * 6. Starred Yearly, Recent Monthly & Created Yearly Histograms
 * 7. Top Owners / Organizations (click to search owner)
 * 8. Top Topics & Topic Co-occurrence Pairs (click pair to apply AND filter)
 */

import { escapeHtml, formatCompactNumber, languageColor } from './ViewHelpers.js';

export class AnalyticsRenderer {
  constructor() {
    this.languageMetric = 'count'; // 'count' | 'totalStars' | 'avgStars'
  }

  setLanguageMetric(metric) {
    if (['count', 'totalStars', 'avgStars'].includes(metric)) {
      this.languageMetric = metric;
    }
  }

  render(analytics, graphMetrics = null) {
    if (!analytics) {
      return '<p class="empty-analytics">尚無可分析的資料。</p>';
    }

    const sortedLangs = [...analytics.languages].sort((a, b) => {
      if (this.languageMetric === 'totalStars') return b.totalStars - a.totalStars || b.count - a.count;
      if (this.languageMetric === 'avgStars') return b.avgStars - a.avgStars || b.count - a.count;
      return b.count - a.count || a.language.localeCompare(b.language);
    });
    const maxLangVal = Math.max(
      1,
      ...sortedLangs.slice(0, 10).map(item =>
        this.languageMetric === 'totalStars'
          ? item.totalStars
          : this.languageMetric === 'avgStars'
            ? item.avgStars
            : item.count
      )
    );

    const langRows = sortedLangs
      .slice(0, 10)
      .map(item => {
        const safeLang = escapeHtml(item.language);
        const color = languageColor(item.language);
        const rawVal =
          this.languageMetric === 'totalStars'
            ? item.totalStars
            : this.languageMetric === 'avgStars'
              ? item.avgStars
              : item.count;
        const barPct = Math.max(2, Math.round((rawVal / maxLangVal) * 100));
        const labelText =
          this.languageMetric === 'totalStars'
            ? `${formatCompactNumber(item.totalStars)} ★ (${item.starShare}%) · ${item.count} 筆`
            : this.languageMetric === 'avgStars'
              ? `均 ${item.avgStars.toLocaleString()} ★ · ${item.count} 筆`
              : `${item.count} 筆 (${item.percentage}%) · ${formatCompactNumber(item.totalStars)} ★`;
        return `
          <button type="button" class="analytics-row analytics-filter-trigger" data-analytics-lang="${safeLang}" title="點擊篩選 ${safeLang} 專案">
            <div class="analytics-row-label">
              <span class="lang-indicator" style="--language-color:${color}"></span>
              <strong class="mono-label">${safeLang}</strong>
              <span class="analytics-row-count mono-num">${labelText}</span>
            </div>
            <div class="analytics-bar-track">
              <div class="analytics-bar-fill" style="width:${barPct}%;background-color:${color}"></div>
            </div>
          </button>`;
      })
      .join('');

    const starTierRows = (analytics.starTiers || [])
      .map(tier => `
        <div class="dist-row">
          <span class="dist-label mono-label">${escapeHtml(tier.label)}</span>
          <div class="analytics-bar-track">
            <div class="analytics-bar-fill" style="width:${Math.max(tier.count ? 3 : 0, tier.percentage)}%;background-color:#0969da"></div>
          </div>
          <span class="dist-val mono-num">${tier.count} (${tier.percentage}%)</span>
        </div>`)
      .join('');

    const healthColors = {
      good: '#1a7f37',
      info: '#0969da',
      neutral: '#0e7490',
      warn: '#bf8700',
      muted: '#6e7781'
    };
    const healthRows = (analytics.maintenanceHealth || [])
      .map(item => `
        <div class="dist-row">
          <span class="dist-label">${escapeHtml(item.label)}</span>
          <div class="analytics-bar-track">
            <div class="analytics-bar-fill" style="width:${Math.max(item.count ? 3 : 0, item.percentage)}%;background-color:${healthColors[item.tone] || '#0969da'}"></div>
          </div>
          <span class="dist-val mono-num">${item.count} (${item.percentage}%)</span>
        </div>`)
      .join('');

    const discoveryRows = (analytics.discoveryAge?.buckets || [])
      .map(item => `
        <div class="dist-row">
          <span class="dist-label">${escapeHtml(item.label)}</span>
          <div class="analytics-bar-track">
            <div class="analytics-bar-fill" style="width:${Math.max(item.count ? 3 : 0, item.percentage)}%;background-color:#8250df"></div>
          </div>
          <span class="dist-val mono-num">${item.count} (${item.percentage}%)</span>
        </div>`)
      .join('');

    const ownersHtml = (analytics.topOwners || [])
      .slice(0, 8)
      .map(
        o => `
        <button type="button" class="owner-rank-item" data-analytics-owner="${escapeHtml(o.owner)}" title="搜尋作者 ${escapeHtml(o.owner)} 的專案">
          <strong class="mono-label">${escapeHtml(o.owner)}</strong>
          <span class="mono-num">${o.count} 筆 · ★ ${formatCompactNumber(o.totalStars)}</span>
        </button>`
      )
      .join('');

    const topicItems = analytics.topTopics
      .map(item => {
        const safeTopic = escapeHtml(item.topic);
        return `<button type="button" class="chip analytics-topic-chip" data-analytics-topic="${safeTopic}" title="點擊篩選 #${safeTopic}">#${safeTopic} <strong class="mono-num">${item.count}</strong></button>`;
      })
      .join('');

    const cooccurItems = (analytics.topicCooccurrences || [])
      .map(
        pair => `
        <button type="button" class="chip cooccur-chip" data-analytics-pair="${escapeHtml(pair.topicA)},${escapeHtml(pair.topicB)}" title="以 AND 篩選同時包含這兩個標籤的專案">
          #${escapeHtml(pair.topicA)} + #${escapeHtml(pair.topicB)} <strong class="mono-num">${pair.count}</strong>
        </button>`
      )
      .join('');

    const hubsHtml = (graphMetrics?.topHubs || [])
      .slice(0, 6)
      .map(
        hub => `
        <button type="button" class="owner-rank-item" data-analytics-graph-focus="${escapeHtml(hub.id)}" title="在星群關聯圖中定位此節點">
          <strong class="mono-label">${escapeHtml(hub.fullName)}</strong>
          <span class="mono-num">${hub.degree} 關聯 · 權重 ${hub.weightedDegree}</span>
        </button>`
      )
      .join('');

    const starredHistogram = this.renderHistogram(analytics.yearlyTrend, 'year', 'primary');
    const monthlyHistogram = this.renderHistogram(analytics.monthlyTrend || [], 'month', 'accent');
    const createdHistogram = this.renderHistogram(analytics.createdYearlyTrend || [], 'year', 'secondary');

    return `
      <div class="analytics-summary-grid">
        <div class="analytics-card">
          <span class="analytics-kpi-label">總收藏數 / 活躍率</span>
          <strong class="mono-num">${analytics.totalRepos.toLocaleString()}</strong>
          <span>活躍 ${analytics.activeCount} · 封存 ${analytics.archivedCount}（${((analytics.activeCount / analytics.totalRepos) * 100).toFixed(1)}%）</span>
        </div>
        <div class="analytics-card">
          <span class="analytics-kpi-label">中位數 / P90 Stars</span>
          <strong class="mono-num">${analytics.medianStars.toLocaleString()} / ${formatCompactNumber(analytics.p90Stars)}</strong>
          <span>累計 ${formatCompactNumber(analytics.totalStars)} · 均 ${analytics.avgStars.toLocaleString()}</span>
        </div>
        <div class="analytics-card">
          <span class="analytics-kpi-label">平均 Fork 率 / 作者數</span>
          <strong class="mono-num">${analytics.avgForkRatio}% · ${analytics.uniqueOwnersCount} 位</strong>
          <span>${analytics.uniqueLanguagesCount} 種語言 · ${analytics.uniqueTopicsCount} 個原始 Topics</span>
        </div>
        <div class="analytics-card">
          <span class="analytics-kpi-label">收藏時專案中位年齡</span>
          <strong class="mono-num">${analytics.discoveryAge?.medianDays ?? 0} 天</strong>
          <span>平均 ${analytics.discoveryAge?.avgDays ?? 0} 天 · 筆記 ${analytics.notesCount} / 最愛 ${analytics.favoritesCount}</span>
        </div>
      </div>

      <div class="analytics-section">
        <div class="analytics-section-head">
          <h3>程式語言多維分佈（Top 10）</h3>
          <div class="metric-switch" role="group" aria-label="語言排序指標">
            <button type="button" class="metric-switch-btn${this.languageMetric === 'count' ? ' active' : ''}" data-lang-metric="count">專案數</button>
            <button type="button" class="metric-switch-btn${this.languageMetric === 'totalStars' ? ' active' : ''}" data-lang-metric="totalStars">累計 Stars</button>
            <button type="button" class="metric-switch-btn${this.languageMetric === 'avgStars' ? ' active' : ''}" data-lang-metric="avgStars">平均 Stars</button>
          </div>
        </div>
        <div class="analytics-bars-container">${langRows}</div>
      </div>

      <div class="analytics-two-col">
        <div class="analytics-section">
          <div class="analytics-section-head">
            <h3>星等規模分佈（對數區間）</h3>
            <span class="analytics-hint">總計 ${analytics.totalRepos} 筆</span>
          </div>
          <div class="dist-list">${starTierRows}</div>
        </div>

        <div class="analytics-section">
          <div class="analytics-section-head">
            <h3>專案維護活躍度</h3>
            <span class="analytics-hint">依 updatedAt 計算</span>
          </div>
          <div class="dist-list">${healthRows}</div>
        </div>
      </div>

      <div class="analytics-two-col">
        <div class="analytics-section">
          <div class="analytics-section-head">
            <h3>收藏距創建時間分佈</h3>
            <span class="analytics-hint">中位 ${analytics.discoveryAge?.medianDays ?? 0} 天</span>
          </div>
          <div class="dist-list">${discoveryRows}</div>
        </div>

        <div class="analytics-section">
          <div class="analytics-section-head">
            <h3>常收錄作者 / 組織</h3>
            <span class="analytics-hint">點擊搜尋該作者</span>
          </div>
          <div class="owner-rank-grid">${ownersHtml}</div>
        </div>
      </div>

      ${
        cooccurItems
          ? `<div class="analytics-section">
              <div class="analytics-section-head">
                <h3>熱門 Topic 共現組合（Top 12）</h3>
                <span class="analytics-hint">點擊直接以 AND 篩選雙標籤</span>
              </div>
              <div class="analytics-topics-wrap">${cooccurItems}</div>
            </div>`
          : ''
      }

      <div class="analytics-section">
        <div class="analytics-section-head">
          <h3>熱門 Topic 覆蓋（Top 15）</h3>
          <span class="analytics-hint">點擊篩選單一標籤</span>
        </div>
        <div class="analytics-topics-wrap">${topicItems}</div>
      </div>

      ${
        hubsHtml
          ? `<div class="analytics-section">
              <div class="analytics-section-head">
                <h3>星群關聯樞紐節點（${graphMetrics.edgeCount} 條關聯 · ${graphMetrics.clusterCount} 個星群）</h3>
                <span class="analytics-hint">點擊前往關聯圖譜定位</span>
              </div>
              <div class="owner-rank-grid">${hubsHtml}</div>
            </div>`
          : ''
      }

      <div class="analytics-section">
        <div class="analytics-section-head">
          <h3>年度收藏趨勢 (Starred Timeline)</h3>
        </div>
        ${starredHistogram}
      </div>

      ${
        monthlyHistogram
          ? `<div class="analytics-section">
              <div class="analytics-section-head">
                <h3>近期月度收藏節奏（近 16 個活躍月份）</h3>
              </div>
              ${monthlyHistogram}
            </div>`
          : ''
      }

      ${
        createdHistogram
          ? `<div class="analytics-section">
              <div class="analytics-section-head">
                <h3>專案創建年代分佈 (Created Timeline)</h3>
              </div>
              ${createdHistogram}
            </div>`
          : ''
      }
    `;
  }

  renderHistogram(items, labelKey = 'year', variant = 'primary') {
    if (!items || !items.length) return '';
    const maxCount = Math.max(1, ...items.map(i => i.count));
    const bars = items
      .map(item => {
        const label = String(item[labelKey] || '');
        const shortLabel = labelKey === 'month' && label.length === 7 ? label.slice(2) : label;
        const pct = Math.max(6, Math.round((item.count / maxCount) * 100));
        return `
          <div class="histogram-col" title="${escapeHtml(label)}：${item.count} 筆">
            <span class="histogram-val mono-num">${item.count}</span>
            <div class="histogram-track">
              <div class="histogram-bar histogram-bar-${variant}" style="height:${pct}%"></div>
            </div>
            <span class="histogram-year mono-num">${escapeHtml(shortLabel)}</span>
          </div>`;
      })
      .join('');
    return `<div class="histogram-grid">${bars}</div>`;
  }
}
