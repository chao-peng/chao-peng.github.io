import assert from 'node:assert/strict';
import { mkdtempSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import test from 'node:test';
import { loadArticles, renderArticle, renderBlogs } from '../src/articles.mjs';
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

test('a blog author note is optional, local to its translation, and follows the byline', t => {
  const dir = mkdtempSync(join(tmpdir(), 'homepage-author-note-'));
  t.after(() => rmSync(dir, { recursive: true, force: true }));
  const file = join(dir, 'en.md');
  const withNote = value => source('en').replace('revisions:', `author_note: ${value}\nrevisions:`);
  writeFileSync(file, withNote('"Translated from the [Chinese original](articles/field-notes_zh.html)."'));
  writeFileSync(join(dir, 'zh.md'), source('zh'));
  const versions = loadArticles(dir).get('field-notes');
  const html = renderArticle(versions.en);
  assert.match(html, /B<\/a><\/p><p class="article-author-note" role="note">Translated from the <a href="\.\.\/articles\/field-notes_zh.html">Chinese original<\/a>\.<\/p><\/header>/);
  assert.doesNotMatch(renderArticle(versions.zh), /article-author-note/);
  writeFileSync(file, withNote('"   "'));
  assert.doesNotMatch(renderArticle(loadArticles(dir).get('field-notes').en), /article-author-note/);
  writeFileSync(file, withNote('[invalid]'));
  assert.throws(() => loadArticles(dir), /author_note to be text/);
});

test('blog lists select one blog per slug, prefer the list language, and sort newest first', t => {
  const dir = mkdtempSync(join(tmpdir(), 'homepage-blogs-'));
  t.after(() => rmSync(dir, { recursive: true, force: true }));
  writeFileSync(join(dir, 'news.md'), source('en').replace('type: blog', 'type: news').replace('slug: field-notes', 'slug: report'));
  assert.match(renderBlogs(loadArticles(dir), 'en'), /No blog posts yet/);
  for (const lang of ['en', 'zh']) writeFileSync(join(dir, lang + '.md'), source(lang));
  writeFileSync(join(dir, 'older.md'), source('en').replace('slug: field-notes', 'slug: older').replace('created: 2026-12-05', 'created: 2026-10-01'));
  const articles = loadArticles(dir);
  for (const lang of ['en', 'zh']) {
    const list = renderBlogs(articles, lang);
    const links = [...list.matchAll(/<a href="([^"]+)"/g)].map(match => match[1]);
    assert.deepEqual(links, [articles.get('field-notes')[lang].file, articles.get('older').en.file]);
    assert.match(list, /href="articles\/older.html" hreflang="en"/);
  }
});

test('a linked local MP4 poster becomes a player while normal linked figures stay links', () => {
  const html = renderArticle({
    type: 'blog', lang: 'en', created: '2026-12-04', authors: [], revisions: [], title: 'Demo',
    body: '[![Play walkthrough](example/poster.jpg)](example/demo.mp4)\n\n[![Screenshot](example/image.png)](https://example.org/)',
  });
  assert.match(html, /<video controls playsinline preload="none" src="example\/demo.mp4" poster="example\/poster.jpg" aria-label="Play walkthrough">/);
  assert.match(html, /<a href="https:\/\/example.org\/"><img/);
});
