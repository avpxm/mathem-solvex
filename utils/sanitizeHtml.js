/**
 * Lightweight, Edge/Turbopack-safe HTML sanitizer for rendered Markdown, KaTeX, and DB content.
 * Preserves KaTeX markup/styles while stripping executable tags, event handlers, and unsafe URLs.
 */
const DANGEROUS_PAIRED_TAGS = /<(script|iframe|object|embed|applet|style|noscript|template)[^>]*>[\s\S]*?<\/\1\s*>/gi;
const DANGEROUS_VOID_OR_OPEN_TAGS = /<\/?(script|iframe|object|embed|applet|style|noscript|template|base|meta|link|form|input|textarea|button|select|option)[^>]*\/?>/gi;
const EVENT_HANDLER_ATTRS = /\s+on[a-z]+\s*=\s*(?:"[^"]*"|'[^']*'|[^\s>]+)/gi;
const UNSAFE_URL_ATTRS = /\s+(href|src|xlink:href|action|formaction)\s*=\s*(["']?)\s*(?:javascript|vbscript|data\s*:\s*text\/html)\s*:[^"'\s>]*\2/gi;
const SRCDOC_ATTR = /\s+srcdoc\s*=\s*(?:"[^"]*"|'[^']*'|[^\s>]+)/gi;

export function sanitizeHtml(html = '') {
  if (!html || typeof html !== 'string') return '';
  return html
    .replace(DANGEROUS_PAIRED_TAGS, '')
    .replace(DANGEROUS_VOID_OR_OPEN_TAGS, '')
    .replace(EVENT_HANDLER_ATTRS, '')
    .replace(SRCDOC_ATTR, '')
    .replace(UNSAFE_URL_ATTRS, ' $1="#"');
}
