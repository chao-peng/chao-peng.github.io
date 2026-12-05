import { Marked } from 'marked';

export function esc(value = '') {
  return String(value ?? '').replace(
    /[&<>"']/g,
    (char) =>
      ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[
        char
      ],
  );
}

export function paperTrigger(
  paper, labelHtml, lang,
  { className = '', title = '', prefix = '', ariaLabel = '', describedBy = '' } = {},
) {
  const catalog = lang === 'zh' ? 'publications_zh.html' : 'publications.html';
  const attrs = {
    class: className,
    href: `${prefix}${catalog}#${paper.key}`,
    'data-citation': paper.key,
    'aria-haspopup': 'dialog',
    'aria-controls': 'citation-popover',
    'aria-expanded': 'false',
    title,
    'aria-label': ariaLabel,
    'aria-describedby': describedBy,
  };
  const attributes = Object.entries(attrs)
    .filter(([, value]) => value)
    .map(([name, value]) => `${name}="${esc(value)}"`)
    .join(' ');
  return `<a ${attributes}>${labelHtml}</a>`;
}

const papersByKey = new Map();
const publicationPaths = new Map();
export function isExternalPdf(href) {
  return /^https:\/\//i.test(href) && URL.canParse(href);
}

export function registerPaperLinks(papers) {
  papersByKey.clear();
  publicationPaths.clear();
  for (const paper of papers) {
    papersByKey.set(paper.key, paper);
    const { pdf, url } = paper;
    if (url) publicationPaths.set(url, paper);
    if (pdf?.startsWith('publication/')) {
      publicationPaths.set(pdf.toLowerCase(), paper);
      publicationPaths.set(pdf.slice(0, pdf.lastIndexOf('/')).toLowerCase(), paper);
    } else if (isExternalPdf(pdf)) {
      publicationPaths.set(pdf, paper);
    }
  }
}

const parsers = new Map();
function parser(prefix, citationLang) {
  const parserKey = `${citationLang}:${prefix}`;
  if (!parsers.has(parserKey)) {
    const instance = new Marked({ gfm: true });
    instance.use({
      renderer: {
        link({ href, title, tokens }) {
          // A linked poster is readable Markdown and becomes a native video player on the site.
          const poster = tokens.length === 1 && tokens[0].type === 'image' && tokens[0];
          if (poster && /^(?:[\w-]+\/)*[\w.-]+\.mp4$/i.test(href) &&
              /^(?:[\w-]+\/)*[\w.-]+\.(?:jpe?g|png|webp)$/i.test(poster.href)) {
            return `<video controls playsinline preload="none" src="${esc(href)}" poster="${esc(poster.href)}" aria-label="${esc(poster.text)}"><a href="${esc(href)}">${esc(poster.text)}</a></video>`;
          }
          const label = this.parser.parseInline(tokens);
          if (citationLang && href.startsWith('paper:')) {
            const key = href.slice('paper:'.length);
            const paper = papersByKey.get(key);
            if (!paper) throw new Error('Unknown paper reference: ' + key);
            return paperTrigger(paper, label, citationLang, { prefix, title });
          }
          const external = /^https?:\/\//i.test(href);
          if (!external && /^[a-z][\w+.-]*:|^\/\/|\\/i.test(href)) return label;
          const path = external ? href : href.replace(/^\/+/, '').replace(/\/$/, '');
          const paper = publicationPaths.get(external ? path : path.toLowerCase());
          if (citationLang && paper && !/^\[?pdf\]?$/i.test(label)) {
            return paperTrigger(paper, label, citationLang, { prefix, title });
          }
          const url = external || href.startsWith('#') ? href : prefix + (paper?.pdf ?? path);
          return url ? `<a href="${esc(url)}"${title ? ` title="${esc(title)}"` : ''}>${label}</a>` : label;
        },
        html({ text }) {
          return esc(text);
        },
      },
    });
    parsers.set(parserKey, instance);
  }
  return parsers.get(parserKey);
}
export function inline(text = '', { prefix = '', citationLang = '' } = {}) {
  return parser(prefix, citationLang).parseInline(text);
}
export function markdown(text = '', { prefix = '', citationLang = '' } = {}) {
  return parser(prefix, citationLang).parse(text);
}

const paths = {
  'arrow-right': '<path d="M4 12h15m-6-6 6 6-6 6"/>',
  'arrow-left': '<path d="M20 12H5m6-6-6 6 6 6"/>',
  'arrow-up-right': '<path d="M6 18 18 6M6 6h12v12"/>',
  'arrow-up': '<path d="M12 20V4m-6 6 6-6 6 6"/>',
  'chevron-left': '<path d="m15 5-7 7 7 7"/>',
  'chevron-right': '<path d="m9 5 7 7-7 7"/>',
  'chevron-down': '<path d="m5 9 7 7 7-7"/>',
  mail: '<rect x="3" y="5" width="18" height="14" rx="2"/><path d="m4 7 8 6 8-6"/>',
  globe:
    '<circle cx="12" cy="12" r="9"/><ellipse cx="12" cy="12" rx="4" ry="9"/><path d="M3 12h18"/>',
  menu: '<path d="M3 6h18M3 12h18M3 18h18"/>',
  x: '<path d="m5 4 12 16h3L8 4zM5 20l6-7m3-3 5-6"/>',
  github:
    '<path d="M9 19c-4 1-4-2-6-2m12 5v-3.8c.1-1-.3-1.9-.8-2.4 2.8-.3 5.7-1.4 5.7-6.1 0-1.4-.5-2.5-1.3-3.4.1-.4.5-1.7-.1-3.3 0 0-1-.3-3.5 1.3A11 11 0 0 0 9 4.4C6.5 2.7 5.4 3 5.4 3c-.6 1.6-.2 2.9-.1 3.3A5 5 0 0 0 4 9.7c0 4.7 2.9 5.8 5.7 6.1-.5.5-.9 1.3-.8 2.4V22"/>',
  scholar: '<path d="m2 9 10-5 10 5-10 5zM6 11v5c4 3 8 3 12 0v-5m4-2v6"/>',
  linkedin:
    '<rect x="3" y="3" width="18" height="18" rx="2"/><path d="M7.4 10.5v6.6M7.4 7.2v.3m4 3v6.6m0-3.8c0-3.8 5.1-3.9 5.1-.4v4.2"/>',
  dblp: '<path d="m4 4 8 2 2 8-8-2zM9 15l5 1 2-4 4 1 2 8-9-2z"/>',
  'book-open':
    '<path d="M3 4.5c3.5-.5 6.5.4 9 2.2 2.5-1.8 5.5-2.7 9-2.2v14c-3.5-.5-6.5.4-9 2.2-2.5-1.8-5.5-2.7-9-2.2zM12 7v13"/>',
  'file-text': '<path d="M5 2.5h9l5 5v14H5zM14 3v5h5m-11 5h8m-8 4h6"/>',
  copy: '<rect x="8" y="8" width="12" height="13" rx="2"/><path d="M15 8V3H3v13h5"/>',
  code: '<path d="m7 7-5 5 5 5m10-10 5 5-5 5m-3-15-4 20"/>',
  link: '<path d="m10 14 4-4m-6 2-2 2a3.5 3.5 0 0 0 5 5l3-3m-4-8 3-3a3.5 3.5 0 0 1 5 5l-2 2"/>',
  award: '<circle cx="12" cy="8.5" r="5.5"/><path d="m8 13-2 8 6-3 6 3-2-8"/>',
  check: '<path d="m4 12 5 5L20 6"/>',
  broadcast:
    '<circle cx="12" cy="12" r="1.7" fill="currentColor" stroke="none"/><path d="M7.8 7.6a6.2 6.2 0 0 0 0 8.8m8.4-8.8a6.2 6.2 0 0 1 0 8.8M4.7 4.6a10.5 10.5 0 0 0 0 14.8m14.6-14.8a10.5 10.5 0 0 1 0 14.8"/>',
  network:
    '<rect x="9" y="2" width="6" height="6" rx="1.3"/><rect x="2" y="16" width="6" height="6" rx="1.3"/><rect x="16" y="16" width="6" height="6" rx="1.3"/><path d="M12 8v4M5 16v-4h14v4"/>',
  layers:
    '<path d="m2.5 8 9.5-5 9.5 5-9.5 5zM2.5 12l9.5 5 9.5-5m-19 4 9.5 5 9.5-5"/>',
  compass:
    '<circle cx="12" cy="12" r="9"/><path d="m15.7 8.3-2.2 5.2-5.2 2.2 2.2-5.2z"/>',
  user: '<circle cx="12" cy="8" r="3.4"/><path d="M5.5 20c0-7.4 13-7.4 13 0"/>',
  language:
    '<path d="M2 5h12M8 3v2m3 0c-.8 5.4-3.7 8-8.5 10.2M5 8c1.8 3.5 4.1 5.6 7.1 6.6M13 21l4.4-11 4.5 11m-7.2-3.8h5.3"/>',
};
export function icon(name, size = 20) {
  if (!paths[name]) throw new Error('Unknown icon: ' + name);
  return `<svg aria-hidden="true" focusable="false" width="${size}" height="${size}" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.65" stroke-linecap="round" stroke-linejoin="round">${paths[name]}</svg>`;
}

export function email(obfuscated, label) {
  if (!obfuscated) return '';
  const parts = obfuscated.startsWith('base64:')
    ? Buffer.from(obfuscated.slice('base64:'.length), 'base64')
    : Buffer.from(obfuscated, 'utf8');
  return `<a class="email-link" data-email="${parts.toString('base64')}" role="link">${icon('mail', 16)} <span>${esc(label)}</span></a>`;
}
