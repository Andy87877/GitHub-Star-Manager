/**
 * ViewHelpers (SRP)
 * Pure stateless formatting, escaping, URL validation, and EE/CS language colors.
 * Caches Intl.DateTimeFormat instances once at module initialization to eliminate
 * repeated formatter allocations inside tight table/card render loops.
 */

const DATE_TIME_FORMATTER = new Intl.DateTimeFormat('zh-TW', {
  dateStyle: 'medium',
  timeStyle: 'short',
  timeZone: 'Asia/Taipei'
});

const SHORT_DATE_FORMATTER = new Intl.DateTimeFormat('zh-TW', {
  year: 'numeric',
  month: '2-digit',
  day: '2-digit',
  timeZone: 'Asia/Taipei'
});

const LANGUAGE_COLORS = Object.freeze({
  Python: '#2563eb',
  JavaScript: '#ca8a04',
  TypeScript: '#0284c7',
  'C++': '#e11d48',
  C: '#475569',
  'C#': '#7c3aed',
  Java: '#c2410c',
  Go: '#0891b2',
  Rust: '#b45309',
  Verilog: '#0d9488',
  Cuda: '#16a34a',
  CMake: '#dc2626',
  Vue: '#059669',
  Svelte: '#ea580c',
  HTML: '#dc2626',
  CSS: '#6366f1',
  Dart: '#0369a1',
  Kotlin: '#7e22ce',
  Shell: '#15803d',
  PowerShell: '#1d4ed8',
  Lua: '#1e40af',
  PHP: '#4f46e5',
  Lean: '#0f766e',
  'Jupyter Notebook': '#ea580c',
  Markdown: '#334155',
  MDX: '#d97706'
});

const ESCAPE_MAP = Object.freeze({
  '&': '&amp;',
  '<': '&lt;',
  '>': '&gt;',
  '"': '&quot;',
  "'": '&#039;'
});

const ESCAPE_REGEX = /[&<>"']/g;

export function escapeHtml(value) {
  return String(value ?? '').replace(ESCAPE_REGEX, ch => ESCAPE_MAP[ch]);
}

export function safeUrl(value) {
  try {
    const url = new URL(value);
    return url.protocol === 'https:' ? url.toString() : '#';
  } catch {
    return '#';
  }
}

export function formatDate(value) {
  if (!value) return '';
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) return '';
  return DATE_TIME_FORMATTER.format(date);
}

export function formatShortDate(value) {
  if (!value) return '—';
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) return '—';
  return SHORT_DATE_FORMATTER.format(date);
}

export function languageColor(language) {
  return LANGUAGE_COLORS[language] || '#0057ff';
}

export function formatCompactNumber(value) {
  const num = Number(value) || 0;
  if (num >= 1_000_000) return `${(num / 1_000_000).toFixed(2)}M`;
  if (num >= 10_000) return `${(num / 1_000).toFixed(1)}k`;
  return num.toLocaleString();
}
