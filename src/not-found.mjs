import { pageFile, renderPage } from './layout.mjs';
import { esc, icon } from './shared.mjs';

export function renderNotFound(lang, profile, basePath = '') {
  // GitHub Pages serves this document at the original, possibly nested URL.
  const base = basePath.replace(/^\/+|\/+$/g, '');
  const prefix = base ? `/${encodeURI(base)}/` : '/';
  const en = lang === 'en';
  const title = en ? 'Page not found' : '找不到这个页面';
  const body = `<header class="page-heading">
    <span class="field-label">404</span>
    <h1>${title}</h1>
    <p>${en ? 'Visit my homepage to find my research, publications and team.' : '你可以从首页继续浏览我的研究、论文和团队介绍。'}</p>
  </header>
  <a class="button primary" href="${esc(prefix + pageFile('index', lang))}">${en ? 'Return to homepage' : '返回首页'} ${icon('arrow-right', 16)}</a>`;
  return renderPage({
    page: '404',
    lang,
    title,
    body,
    profile,
    prefix,
    alternate: prefix + pageFile('404', en ? 'zh' : 'en'),
  });
}
