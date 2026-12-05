import { readdirSync, readFileSync } from 'node:fs';
import path from 'node:path';
import { parse } from 'yaml';
import { pageFile } from './layout.mjs';
import { esc, icon, markdown } from './shared.mjs';

function isDate(value) {
  if (typeof value !== 'string' || !/^\d{4}-\d{2}-\d{2}$/.test(value)) return false;
  const date = new Date(value);
  return !Number.isNaN(date.getTime()) && date.toISOString().slice(0, 10) === value;
}

function hasText(value) {
  return typeof value === 'string' && value.trim().length > 0;
}

function parseArticle(source) {
  const match = /^---[^\S\n]*\n([\s\S]*?)\n---[ \t]*(?:\n|$)([\s\S]*)$/.exec(
    source.replaceAll('\r\n', '\n'),
  );
  if (!match) throw new Error('Expected YAML front matter between --- lines');
  const { slug, lang, title, type, created, authors, revisions = [] } = parse(match[1]) ?? {};
  if (typeof slug !== 'string' || !/^[a-z0-9]+(?:-[a-z0-9]+)*$/.test(slug))
    throw new Error('Expected a lowercase, hyphen-separated slug');
  if (!['en', 'zh'].includes(lang) || !['news', 'blog'].includes(type))
    throw new Error('Expected lang en or zh and type news or blog');
  if (!hasText(title) || !isDate(created) || !hasText(match[2]))
    throw new Error('Expected a title, an ISO creation date, and Markdown body');
  if (!Array.isArray(authors) || !authors.length || !authors.every(author => hasText(author?.name)))
    throw new Error('Each article needs named authors');
  for (const { url } of authors) {
    if (url !== undefined && !(typeof url === 'string' && /^https?:\/\//i.test(url) && URL.canParse(url)))
      throw new Error('Expected an HTTP or HTTPS author homepage');
  }
  if (!Array.isArray(revisions) || !revisions.every(rev => isDate(rev?.date) && hasText(rev.summary)))
    throw new Error('Each revision needs an ISO date and a summary');
  return { slug, lang, title, type, created, authors, revisions, body: match[2], file: 'articles/' + pageFile(slug, lang) };
}

export function loadArticles(directory) {
  const articles = new Map();
  for (const file of readdirSync(directory, { withFileTypes: true })) {
    if (!file.isFile() || !file.name.endsWith('.md')) continue;
    try {
      const article = parseArticle(readFileSync(path.join(directory, file.name), 'utf8'));
      const versions = articles.get(article.slug) ?? {};
      if (versions[article.lang]) throw new Error('Duplicate article route: ' + article.file);
      versions[article.lang] = article;
      articles.set(article.slug, versions);
    } catch (error) {
      throw new Error(`${file.name}: ${error.message}`, { cause: error });
    }
  }
  return articles;
}

export function renderArticle(article) {
  const { title, lang, type, created, authors, revisions, body } = article;
  const en = lang === 'en';
  const byline = authors.map(({ name, url }) => url
    ? `<a href="${esc(url)}" target="_blank" rel="noopener noreferrer">${esc(name)}</a>`
    : esc(name)).join(en ? ', ' : '、');
  const labels = en ? { news: 'News', blog: 'Blog' } : { news: '新闻', blog: '博客' };
  const history = revisions.map(({ date, summary }) =>
    `<li><time datetime="${date}">${date}</time> · ${esc(summary)}</li>`).join('');
  return `<article class="news-article">
    <a class="back-link" href="../${pageFile('index', lang)}#news">${icon('arrow-left', 16)} ${en ? 'Back to news' : '返回首页动态'}</a>
    <header><p>${labels[type]} · <time datetime="${created}">${created}</time></p>
      <h1>${esc(title)}</h1><p>${byline}</p></header>
    <div class="article-body">${markdown(body, { prefix: '../', citationLang: lang })}</div>
    ${history ? `<section><h2>${en ? 'Revision history' : '修订记录'}</h2><ul>${history}</ul></section>` : ''}
  </article>`;
}
