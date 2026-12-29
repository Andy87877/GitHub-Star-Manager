/**
 * AnalyticsRenderer (SRP)
 * Renders EE/CS Telemetry & Spectrum Dashboard content inside the Analytics Modal,
 * including interactive language spectrum bars, clickable topic signals,
 * and proportional oscilloscope-style histogram charts for Starred & Created timelines.
 */

import { escapeHtml, languageColor } from './ViewHelpers.js';

export class AnalyticsRenderer {
  render(analytics) {
    if (!analytics) {
      return '<p class="empty-analytics">尚無可分析的資料。</p>';
    }

    const langRows = analytics.languages
      .slice(0, 10)
      .map(item => {
        const safeLang = escapeHtml(item.language);
        const color = languageColor(item.language);
        return `
          <button type="button" class="analytics-row analytics-filter-trigger" data-analytics-lang="${safeLang}" title="點擊篩選 ${safeLang} 專案">
            <div class="analytics-row-label">
              <span class="lang-indicator" style="--language-color:${color}"></span>
              <strong class="mono-label">${safeLang}</strong>
              <span class="analytics-row-count mono-num">${item.count} 筆 (${item.percentage}%)</span>
            </div>
            <div class="analytics-bar-track">
              <div class="analytics-bar-fill" style="width:${item.percentage}%;background-color:${color}"></div>
            </div>
          </button>`;
      })
      .join('');

    const topicItems = analytics.topTopics
      .map(item => {
        const safeTopic = escapeHtml(item.topic);
        return `<button type="button" class="chip analytics-topic-chip" data-analytics-topic="${safeTopic}" title="點擊篩選 #${safeTopic}">#${safeTopic} <strong class="mono-num">${item.count}</strong></button>`;
      })
      .join('');

    const starredHistogram = this.renderHistogram(analytics.yearlyTrend, 'primary');
    const createdHistogram = this.renderHistogram(analytics.createdYearlyTrend || [], 'secondary');

    return `
      <div class="analytics-summary-grid">
        <div class="analytics-card">
          <span class="telemetry-tag">CH-01</span>
          <strong class="mono-num">${analytics.totalRepos.toLocaleString()}</strong>
          <span>總 Stars 專案數（活躍 ${analytics.activeCount} / 封存 ${analytics.archivedCount}）</span>
        </div>
        <div class="analytics-card">
          <span class="telemetry-tag">CH-02</span>
          <strong class="mono-num">${analytics.totalStars.toLocaleString()}</strong>
          <span>專案累計 Stars（平均 ${analytics.avgStars.toLocaleString()}）</span>
        </div>
        <div class="analytics-card">
          <span class="telemetry-tag">CH-03</span>
          <strong class="mono-num">${(analytics.uniqueLanguagesCount || analytics.languages.length).toLocaleString()}</strong>
          <span>涵蓋語言種類（${(analytics.uniqueTopicsCount || 0).toLocaleString()} 個原始 Topics）</span>
        </div>
        <div class="analytics-card">
          <span class="telemetry-tag">CH-04</span>
          <strong class="mono-num">${analytics.notesCount.toLocaleString()} / ${analytics.favoritesCount.toLocaleString()}</strong>
          <span>本機研究筆記 / 最愛標註</span>
        </div>
      </div>

      <div class="analytics-section">
        <div class="analytics-section-head">
          <h3>SPECTRUM // 主要程式語言分佈 Top 10</h3>
          <span class="analytics-hint">點擊任意語言可直接套用篩選</span>
        </div>
        <div class="analytics-bars-container">${langRows}</div>
      </div>

      <div class="analytics-section">
        <div class="analytics-section-head">
          <h3>SIGNALS // 熱門 Topic 覆蓋 Top 15</h3>
          <span class="analytics-hint">點擊標籤可直接套用篩選</span>
        </div>
        <div class="analytics-topics-wrap">${topicItems}</div>
      </div>

      <div class="analytics-section">
        <div class="analytics-section-head">
          <h3>TIMELINE A // 年度 Star 收藏趨勢 (Starred Timeline)</h3>
        </div>
        ${starredHistogram}
      </div>

      ${
        createdHistogram
          ? `<div class="analytics-section">
              <div class="analytics-section-head">
                <h3>TIMELINE B // 專案創建年代分佈 (Created Timeline)</h3>
              </div>
              ${createdHistogram}
            </div>`
          : ''
      }
    `;
  }

  renderHistogram(items, variant = 'primary') {
    if (!items || !items.length) return '';
    const maxCount = Math.max(1, ...items.map(i => i.count));
    const bars = items
      .map(item => {
        const pct = Math.max(6, Math.round((item.count / maxCount) * 100));
        return `
          <div class="histogram-col" title="${escapeHtml(item.year)}：${item.count} 筆">
            <span class="histogram-val mono-num">${item.count}</span>
            <div class="histogram-track">
              <div class="histogram-bar histogram-bar-${variant}" style="height:${pct}%"></div>
            </div>
            <span class="histogram-year mono-num">${escapeHtml(item.year)}</span>
          </div>`;
      })
      .join('');
    return `<div class="histogram-grid">${bars}</div>`;
  }
}
