import assert from 'node:assert/strict';
import { mkdtempSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import test from 'node:test';
import { loadArticles, renderArticle } from '../src/articles.mjs';
import { prepareNews, renderNewsFeed } from '../src/team-news.mjs';

function source(lang) {
  return `---
type: blog
slug: field-notes
lang: ${lang}
created: 2026-12-05
title: Field notes
authors:
  - name: A
  - name: B
    url: https://example.org/
revisions:
  - date: 2026-12-06
    summary: Added an example
---
## First steps

Some **details**.
`;
}

test('article links select a translation when available and work without a news body', t => {
  const dir = mkdtempSync(join(tmpdir(), 'homepage-articles-'));
  t.after(() => rmSync(dir, { recursive: true, force: true }));
  const news = [{ date: '2026-12-05', article: 'field-notes' }];
  assert.throws(() => prepareNews(news, loadArticles(dir)), /Unknown article/);
  writeFileSync(join(dir, 'field-notes.md'), source('en'));
  const articles = loadArticles(dir);
  const onlyEnglish = renderNewsFeed(prepareNews(news, articles), 'zh');
  assert.match(onlyEnglish, /href="articles\/field-notes.html" hreflang="en" target="_blank"/);
  assert.doesNotMatch(onlyEnglish, /data-news-expand/);
  const html = renderArticle(articles.get('field-notes').en);
  assert.match(html, /A, <a href="https:\/\/example.org\/" target="_blank" rel="noopener noreferrer">B<\/a>/);
  assert.match(html, /Revision history/);
  assert.match(html, /Added an example/);
  assert.match(html, /<strong>details<\/strong>/);
  writeFileSync(join(dir, 'field-notes_zh.md'), source('zh'));
  const linked = prepareNews([{ ...news[0], content_zh: '简讯' }], loadArticles(dir));
  const chinese = renderNewsFeed(linked, 'zh');
  assert.match(chinese, /href="articles\/field-notes_zh.html" hreflang="zh" target="_blank"/);
  assert.ok(chinese.indexOf('阅读全文') < chinese.indexOf('简讯'));

  writeFileSync(join(dir, 'duplicate.md'), source('en'));
  assert.throws(() => loadArticles(dir), /Duplicate article route/);
});
