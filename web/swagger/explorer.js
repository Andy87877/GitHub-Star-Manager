/**
 * Swagger UI bootstrapper with automatic offline OpenAPI 3.1 interactive fallback.
 */

const SPEC_URL = '../api/openapi.json';

function escapeHtml(value) {
  return String(value ?? '').replace(/[&<>"']/g, ch => ({
    '&': '&amp;',
    '<': '&lt;',
    '>': '&gt;',
    '"': '&quot;',
    "'": '&#039;'
  })[ch]);
}

function mountSwaggerUI() {
  if (typeof window.SwaggerUIBundle !== 'function') return false;
  window.SwaggerUIBundle({
    url: SPEC_URL,
    dom_id: '#swagger-ui',
    deepLinking: true,
    tryItOutEnabled: true,
    displayRequestDuration: true,
    defaultModelsExpandDepth: 1,
    docExpansion: 'list'
  });
  return true;
}

async function mountFallbackExplorer() {
  const container = document.getElementById('swagger-fallback');
  const swaggerEl = document.getElementById('swagger-ui');
  if (!container) return;
  if (swaggerEl) swaggerEl.hidden = true;
  container.hidden = false;

  try {
    const res = await fetch(SPEC_URL, { cache: 'no-store' });
    if (!res.ok) throw new Error(`無法載入 ${SPEC_URL} (HTTP ${res.status})`);
    const spec = await res.json();

    const groups = new Map();
    for (const [path, methods] of Object.entries(spec.paths || {})) {
      for (const [method, op] of Object.entries(methods)) {
        const tag = (op.tags && op.tags[0]) || 'Default';
        if (!groups.has(tag)) groups.set(tag, []);
        groups.get(tag).push({ path, method: method.toUpperCase(), op });
      }
    }

    const sectionsHtml = Array.from(groups.entries())
      .map(([tag, endpoints]) => {
        const cards = endpoints
          .map(({ path, method, op }, idx) => {
            const cardId = `ep-${tag.replace(/\W+/g, '-')}-${idx}`;
            const params = op.parameters || [];
            const paramInputs = params
              .map(
                p => `
                <div class="param-field">
                  <label for="${cardId}-${escapeHtml(p.name)}">${escapeHtml(p.name)} (${escapeHtml(p.in)})</label>
                  <input id="${cardId}-${escapeHtml(p.name)}" data-param-name="${escapeHtml(p.name)}" data-param-in="${escapeHtml(p.in)}"
                    placeholder="${escapeHtml(p.description || '')}" value="${escapeHtml(p.schema?.default ?? '')}">
                </div>`
              )
              .join('');

            return `
              <article class="endpoint-card" data-path="${escapeHtml(path)}" data-method="${escapeHtml(method)}">
                <button type="button" class="endpoint-summary" aria-expanded="false">
                  <span class="http-method">${escapeHtml(method)}</span>
                  <span class="endpoint-path">${escapeHtml(path)}</span>
                  <span class="endpoint-desc">${escapeHtml(op.summary || '')}</span>
                </button>
                <div class="endpoint-body" hidden>
                  ${op.description ? `<p style="font-size:0.84rem;color:#59636e;margin-bottom:8px;">${escapeHtml(op.description)}</p>` : ''}
                  ${paramInputs ? `<div class="param-grid">${paramInputs}</div>` : ''}
                  <button type="button" class="api-btn api-btn-primary execute-btn">Execute</button>
                  <div class="response-meta" hidden></div>
                  <pre class="response-pre" hidden></pre>
                </div>
              </article>`;
          })
          .join('');
        return `<section class="endpoint-group"><h2>${escapeHtml(tag)}</h2>${cards}</section>`;
      })
      .join('');

    container.innerHTML = `
      <div class="fallback-banner">
        <strong>${escapeHtml(spec.info?.title || 'OpenAPI Explorer')}</strong> (${escapeHtml(spec.info?.version || '')}) — 內建互動測試模式（直接呼叫 <code>${escapeHtml(SPEC_URL)}</code> 與站內端點）。
      </div>
      ${sectionsHtml}`;

    container.addEventListener('click', async event => {
      const summaryBtn = event.target.closest('.endpoint-summary');
      if (summaryBtn) {
        const body = summaryBtn.nextElementSibling;
        const expanded = summaryBtn.getAttribute('aria-expanded') === 'true';
        summaryBtn.setAttribute('aria-expanded', String(!expanded));
        if (body) body.hidden = expanded;
        return;
      }

      const execBtn = event.target.closest('.execute-btn');
      if (execBtn) {
        const card = execBtn.closest('.endpoint-card');
        const body = execBtn.closest('.endpoint-body');
        const metaEl = body.querySelector('.response-meta');
        const preEl = body.querySelector('.response-pre');
        let resolvedPath = card.dataset.path;
        const query = new URLSearchParams();

        body.querySelectorAll('input[data-param-name]').forEach(input => {
          const val = input.value.trim();
          if (!val) return;
          if (input.dataset.paramIn === 'path') {
            resolvedPath = resolvedPath.replace(`{${input.dataset.paramName}}`, encodeURIComponent(val));
          } else if (input.dataset.paramIn === 'query') {
            query.set(input.dataset.paramName, val);
          }
        });

        const base = new URL('..', window.location.href);
        const targetUrl = new URL(resolvedPath.replace(/^\//, ''), base);
        if ([...query.keys()].length) targetUrl.search = query.toString();

        const start = performance.now();
        try {
          const resp = await fetch(targetUrl.toString(), { cache: 'no-store' });
          const elapsed = (performance.now() - start).toFixed(1);
          const text = await resp.text();
          let formatted = text;
          try {
            formatted = JSON.stringify(JSON.parse(text), null, 2);
          } catch {
            // Keep raw response if not JSON
          }
          metaEl.hidden = false;
          metaEl.textContent = `HTTP ${resp.status} · ${elapsed} ms · ${targetUrl.pathname}${targetUrl.search}`;
          preEl.hidden = false;
          preEl.textContent = formatted.length > 16000 ? `${formatted.slice(0, 16000)}\n... (已截斷顯示前 16KB)` : formatted;
        } catch (err) {
          metaEl.hidden = false;
          metaEl.textContent = `Request Error: ${err.message}`;
          preEl.hidden = true;
        }
      }
    });
  } catch (error) {
    container.innerHTML = `<div class="fallback-banner">載入 OpenAPI 規格失敗：${escapeHtml(error.message)}</div>`;
  }
}

document.addEventListener('DOMContentLoaded', () => {
  if (mountSwaggerUI()) return;
  const script = document.getElementById('swaggerBundleScript');
  let settled = false;

  const fallbackTimer = window.setTimeout(() => {
    if (!settled) {
      settled = true;
      mountFallbackExplorer();
    }
  }, 2500);

  if (script) {
    script.addEventListener('load', () => {
      if (settled) return;
      settled = true;
      window.clearTimeout(fallbackTimer);
      if (!mountSwaggerUI()) mountFallbackExplorer();
    });
    script.addEventListener('error', () => {
      if (settled) return;
      settled = true;
      window.clearTimeout(fallbackTimer);
      mountFallbackExplorer();
    });
  } else {
    window.clearTimeout(fallbackTimer);
    mountFallbackExplorer();
  }
});
