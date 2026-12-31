/**
 * RepositoryRenderer (SRP, OCP, Strategy Pattern)
 * Clean, understated engineering Table and Card renderers with crisp inline SVG icons.
 */

import {
  escapeHtml,
  formatDate,
  formatShortDate,
  languageColor,
  safeUrl
} from './ViewHelpers.js';

const ICON_COPY = '<svg width="14" height="14" viewBox="0 0 16 16" fill="none" stroke="currentColor" stroke-width="1.6" aria-hidden="true"><rect x="5" y="5" width="8" height="9" rx="1.5"/><path d="M11 5V3.5A1.5 1.5 0 0 0 9.5 2h-6A1.5 1.5 0 0 0 2 3.5v7A1.5 1.5 0 0 0 3.5 12H5"/></svg>';
const ICON_NOTE = '<svg width="14" height="14" viewBox="0 0 16 16" fill="none" stroke="currentColor" stroke-width="1.6" aria-hidden="true"><path d="M11.5 2.5l2 2L6 12H4v-2l7.5-7.5z"/></svg>';

export class IRepositoryViewRenderer {
  render(_repositories, _context) {
    throw new Error('IRepositoryViewRenderer.render() must be implemented.');
  }
}

export class TableViewRenderer extends IRepositoryViewRenderer {
  getContainerClassName() {
    return 'table-shell';
  }

  render(repositories, { notes = {}, favorites = {}, sortBy = 'starred-desc' } = {}) {
    const starsIndicator = sortBy === 'stars-desc' ? ' ▼' : sortBy === 'stars-asc' ? ' ▲' : '';
    const nameIndicator = sortBy === 'name-asc' ? ' ▲' : '';
    const starredIndicator = sortBy === 'starred-desc' ? ' ▼' : '';
    const createdIndicator = sortBy === 'created-desc' ? ' ▼' : sortBy === 'created-asc' ? ' ▲' : '';

    const rows = new Array(repositories.length);
    for (let i = 0; i < repositories.length; i += 1) {
      const repo = repositories[i];
      const fullName = escapeHtml(repo.fullName);
      const url = safeUrl(repo.url);
      const note = notes[repo.fullName] || '';
      const isFav = Boolean(favorites[repo.fullName]);
      const favStar = isFav ? '★' : '☆';
      const status = repo.isArchived ? '已封存' : '使用中';
      const lang = escapeHtml(repo.language || 'Others');
      const langColor = languageColor(repo.language);
      const createdShort = formatShortDate(repo.createdAt);
      const starredShort = formatShortDate(repo.starredAt);

      rows[i] = `
        <tr class="${repo.isArchived ? 'is-archived' : ''}${isFav ? ' is-favorite' : ''}">
          <th scope="row" class="repo-cell">
            <a class="repo-slug-link" href="${url}" target="_blank" rel="noopener noreferrer">${fullName}</a>
            <span class="repo-cell-desc">${escapeHtml(repo.description || '未提供專案描述。')}</span>
            ${note ? `<small class="repo-cell-note">筆記：${escapeHtml(note)}</small>` : ''}
          </th>
          <td>
            <span class="language-cell">
              <span class="lang-indicator" style="--language-color:${langColor}"></span>
              <span class="mono-label">${lang}</span>
            </span>
          </td>
          <td class="numeric-cell mono-num">${repo.stars.toLocaleString()}</td>
          <td class="numeric-cell mono-num">${repo.forks.toLocaleString()}</td>
          <td class="mono-date"><time datetime="${escapeHtml(repo.createdAt)}">${createdShort}</time></td>
          <td class="mono-date"><time datetime="${escapeHtml(repo.starredAt)}">${starredShort}</time></td>
          <td><span class="status-badge ${repo.isArchived ? 'archived' : 'active'}">${status}</span></td>
          <td class="action-cell">
            <div class="action-group">
              <button type="button" class="btn-micro copy-url-btn"
                aria-label="複製 ${fullName} 的 URL"
                title="複製連結"
                data-url="${url}">${ICON_COPY}</button>
              <button type="button" class="btn-micro toggle-fav-btn${isFav ? ' active' : ''}"
                aria-label="${isFav ? '取消最愛' : '標註為最愛'} ${fullName}"
                title="${isFav ? '取消最愛' : '標註為最愛'}"
                data-full-name="${fullName}">${favStar}</button>
              <button type="button" class="btn-micro edit-note-btn${note ? ' has-note' : ''}"
                aria-label="編輯 ${fullName} 的研究筆記"
                title="${note ? '編輯筆記' : '新增筆記'}"
                data-full-name="${fullName}">${ICON_NOTE}</button>
            </div>
          </td>
        </tr>`;
    }

    return `
      <table class="repo-table">
        <caption class="sr-only">目前篩選的 GitHub Star 專案</caption>
        <thead>
          <tr>
            <th scope="col" class="sortable-th${sortBy === 'name-asc' ? ' is-sorted' : ''}" data-sort-by="name-asc" title="按專案名稱排序">專案名稱${nameIndicator}</th>
            <th scope="col">語言</th>
            <th scope="col" class="numeric-cell sortable-th${sortBy.startsWith('stars-') ? ' is-sorted' : ''}" data-sort-by="${sortBy === 'stars-desc' ? 'stars-asc' : 'stars-desc'}" title="點擊切換 Stars 排序">Stars${starsIndicator}</th>
            <th scope="col" class="numeric-cell">Forks</th>
            <th scope="col" class="sortable-th${sortBy.startsWith('created-') ? ' is-sorted' : ''}" data-sort-by="${sortBy === 'created-desc' ? 'created-asc' : 'created-desc'}" title="點擊切換創建日期排序">創建日期${createdIndicator}</th>
            <th scope="col" class="sortable-th${sortBy === 'starred-desc' ? ' is-sorted' : ''}" data-sort-by="starred-desc" title="按收藏日期排序">收藏日期${starredIndicator}</th>
            <th scope="col">狀態</th>
            <th scope="col"><span class="sr-only">操作</span>操作</th>
          </tr>
        </thead>
        <tbody>${rows.join('')}</tbody>
      </table>`;
  }
}

export class CardViewRenderer extends IRepositoryViewRenderer {
  getContainerClassName() {
    return 'repo-grid';
  }

  render(repositories, { notes = {}, favorites = {} } = {}) {
    const cards = new Array(repositories.length);
    for (let i = 0; i < repositories.length; i += 1) {
      const repo = repositories[i];
      const fullName = escapeHtml(repo.fullName);
      const url = safeUrl(repo.url);
      const note = notes[repo.fullName] || '';
      const isFav = Boolean(favorites[repo.fullName]);
      const favStar = isFav ? '★' : '☆';
      const lang = escapeHtml(repo.language || 'Others');
      const langColor = languageColor(repo.language);

      const topics = repo.topics
        .slice(0, 5)
        .map(topic => {
          const safeTopic = escapeHtml(topic);
          return `<button type="button" class="topic-tag" data-card-topic="${safeTopic}" title="篩選 #${safeTopic}">#${safeTopic}</button>`;
        })
        .join('');

      const archivedBadge = repo.isArchived
        ? '<span class="archive-badge">Archived</span>'
        : '';

      cards[i] = `
        <article class="repo-card${repo.isArchived ? ' is-archived' : ''}${isFav ? ' is-favorite' : ''}">
          <div class="repo-card-top">
            <div class="repo-header">
              <h2 class="repo-title">
                <a href="${url}" target="_blank" rel="noopener noreferrer">${fullName}</a>
              </h2>
              <div class="repo-actions">
                <button type="button" class="btn-micro copy-url-btn"
                  aria-label="複製 ${fullName} 的 URL"
                  title="複製連結"
                  data-url="${url}">${ICON_COPY}</button>
                <button type="button" class="btn-micro toggle-fav-btn${isFav ? ' active' : ''}"
                  aria-label="${isFav ? '取消最愛' : '標註為最愛'} ${fullName}"
                  title="${isFav ? '取消最愛' : '標註為最愛'}"
                  data-full-name="${fullName}">${favStar}</button>
                <button type="button" class="btn-micro edit-note-btn${note ? ' has-note' : ''}"
                  aria-label="編輯 ${fullName} 的研究筆記"
                  title="${note ? '編輯筆記' : '新增筆記'}"
                  data-full-name="${fullName}">${ICON_NOTE}</button>
              </div>
            </div>
            ${archivedBadge}
            <p class="repo-description">${escapeHtml(repo.description || '未提供專案描述。')}</p>
            ${note ? `<div class="repo-note-box"><span>${escapeHtml(note)}</span></div>` : ''}
            ${topics ? `<div class="repo-tags">${topics}</div>` : ''}
          </div>
          <footer class="repo-footer">
            <div class="meta-item">
              <span class="lang-indicator" style="--language-color:${langColor}"></span>
              <span class="mono-label">${lang}</span>
            </div>
            <div class="meta-stats" aria-label="專案統計">
              ${repo.createdAt ? `<span class="meta-chip" title="創建時間：${formatDate(repo.createdAt)}">建於 ${formatShortDate(repo.createdAt)}</span>` : ''}
              <span class="meta-chip mono-num" title="GitHub Stars">★ ${repo.stars.toLocaleString()}</span>
              <span class="meta-chip mono-num" title="Forks">⑂ ${repo.forks.toLocaleString()}</span>
            </div>
          </footer>
        </article>`;
    }

    return cards.join('');
  }
}
