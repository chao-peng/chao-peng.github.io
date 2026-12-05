import { esc, icon } from './shared.mjs';

const pages = [
  ['index', 'Home', '首页'],
  ['research', 'Research', '研究'],
  ['publications', 'Publications', '论文'],
  ['blogs', 'Blogs', '博客'],
  ['team', 'Team', '团队'],
];
const homeSections = [
  ['profile', 'Profile', '个人简介'],
  ['news', 'News', '动态'],
  ['about', 'About me', '关于我'],
  ['featured', 'Featured publications', '代表性论文'],
  ['service', 'Academic service', '学术服务'],
  ['teaching', 'Teaching', '教学经历'],
  ['awards', 'Awards', '荣誉与奖项'],
];

export function pageFile(page, lang) {
  return page + (lang === 'zh' ? '_zh' : '') + '.html';
}

function sectionNav(sections, lang) {
  if (!sections.length) return '';
  return `<nav class="section-nav" aria-label="${lang === 'en' ? 'On this page' : '本页目录'}">${sections
    .map(
      ([id, en, zh]) =>
        `<a href="#${esc(id)}" aria-label="${esc(lang === 'en' ? en : zh)}"><span>${esc(lang === 'en' ? en : zh)}</span></a>`,
    )
    .join('')}</nav>`;
}

export function renderPage({
  page,
  lang,
  title,
  body,
  profile,
  alternate,
  scripts = [],
  sections = [],
  prefix = '',
}) {
  const en = lang === 'en',
    home = page === 'index';
  const label = (a, b) => (en ? a : b);
  const local = (key) => prefix + pageFile(key, lang);
  const logo = prefix + 'assets/favicon.svg';
  const name = profile['name_' + lang];
  const siteTitle = home
    ? name + ' — ' + profile['field_' + lang]
    : title + ' — ' + name;
  const pageScripts = new Set(scripts);
  if (body.includes('id="citation-popover"')) {
    pageScripts.add('paper-popovers');
    pageScripts.add('publications');
  }
  const nav = pages
    .map(
      ([key, enName, zhName]) =>
        `<a href="${local(key)}"${key === page ? ' aria-current="page"' : ''}>${label(enName, zhName)}</a>`,
    )
    .join('');
  return `<!doctype html><html lang="${label('en-GB', 'zh-CN')}"><head>
  <meta charset="utf-8"><meta name="viewport" content="width=device-width, initial-scale=1">
  <title>${esc(siteTitle)}</title><meta name="description" content="${esc(home ? profile['summary_' + lang] : siteTitle)}">
  ${page === '404' ? '<meta name="robots" content="noindex">' : ''}
  <meta name="theme-color" content="#faf9f6"><link rel="icon" type="image/svg+xml" href="${logo}">
  ${alternate ? `<link rel="alternate" hreflang="${label('zh-CN', 'en-GB')}" href="${esc(alternate)}">` : ''}
  <link rel="stylesheet" href="${prefix}assets/site.css"><script src="${prefix}assets/site.js" defer></script>
  ${[...pageScripts].map((script) => `<script src="${prefix}assets/${script}-client.js" defer></script>`).join('')}
  </head><body id="top" class="${home ? 'home' : 'interior'}">
  <a class="skip-link" href="#main">${label('Skip to content', '跳至正文')}</a>
  <header class="site-header"><div class="wrap nav-inner"><a class="brand" href="${local('index')}" aria-label="${esc(name)} · ${label('Home', '首页')}"><img class="monogram" src="${logo}" alt="" width="34" height="34"><span>${esc(name)}</span></a>
  <nav class="main-nav" id="main-nav" aria-label="${label('Main navigation', '主导航')}">${nav}</nav>
  <div class="nav-tools">${alternate ? `<a class="lang-switch" href="${esc(alternate)}" hreflang="${label('zh-CN', 'en-GB')}" lang="${label('zh-CN', 'en-GB')}"${page === '404' ? ' data-skip-hash' : ''}>${icon('language', 16)}${label('中文', 'English')}</a>` : ''}
  <button class="menu-toggle" type="button" aria-label="${label('Menu', '菜单')}" aria-controls="main-nav" aria-expanded="false">${icon('menu', 22)}</button></div></div></header>
  <main id="main" class="${home ? '' : 'wrap inner-content'}">${body}</main>${sectionNav(home ? homeSections : sections, lang)}
  <footer><div class="wrap footer-inner"><span>© ${new Date().getUTCFullYear()} ${esc(name)}</span>
  <a href="#top">${label('Back to top', '返回顶部')} ${icon('arrow-up', 14)}</a></div></footer></body></html>`;
}
