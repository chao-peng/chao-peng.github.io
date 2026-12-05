import test from 'node:test';
import assert from 'node:assert/strict';
import { mkdtempSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { registerPaperLinks } from '../src/shared.mjs';
import {
  newsFile,
  prepareNews,
  renderNewsArticle,
  renderNewsFeed,
  renderTeam,
  validateTeam,
} from '../src/team-news.mjs';

test('pinned items precede chronological updates and count toward the ten-item page', () => {
  const dates = Array.from(
    { length: 11 },
    (_, i) => `2026-04-${String(i + 1).padStart(2, '0')}`,
  );
  const news = prepareNews(
    dates.map((date, i) => ({ date, pinned: i === 2 || i === 4 })),
  );
  assert.deepEqual(
    news.map((item) => item.date),
    [
      dates[4],
      dates[2],
      ...dates
        .toReversed()
        .filter((date) => date !== dates[4] && date !== dates[2]),
    ],
  );
  const feed = renderNewsFeed(news, 'en');
  assert.equal(feed.match(/class="pinned-badge"/g)?.length, 2);
  assert.match(feed, /data-page-size="10"/);
  assert.match(feed, /data-news-next/);
  assert.ok(feed.indexOf('data-news-next') < feed.indexOf('<ol class="news-list"'));
  assert.doesNotMatch(
    renderNewsFeed(news.slice(0, 10), 'en'),
    /data-news-next/,
  );
});

test('two extended announcements on one date get distinct bilingual routes and usable return links', () => {
  const [first, second] = prepareNews([
    { date: '2026-04-01', content_en: 'First announcement' },
    { date: '2026-04-01', content_zh: '第二条动态' },
  ]);
  assert.ok(first.hasBody && second.hasBody);
  assert.deepEqual(
    [newsFile(first, 'en'), newsFile(second, 'en')],
    ['news/2026-04-01.html', 'news/2026-04-01-2.html'],
  );
  assert.deepEqual(
    [newsFile(first, 'zh'), newsFile(second, 'zh')],
    ['news/2026-04-01_zh.html', 'news/2026-04-01-2_zh.html'],
  );
  assert.match(renderNewsArticle(first, 'en'), /href="\.\.\/index\.html#news"/);
  assert.match(
    renderNewsArticle(second, 'zh'),
    /href="\.\.\/index_zh\.html#news"/,
  );
  assert.match(renderNewsArticle(first, 'zh'), /First announcement/);
});

test('news paper titles open the matching citation while venue and PDF actions remain ordinary links', (t) => {
  registerPaperLinks([{ key: 'sample', pdf: 'publication/Sample/paper.pdf' }]);
  t.after(() => registerPaperLinks([]));
  const title = '[Short name](paper:sample) at [Conference](https://example.org/venue)';
  const content = '*[Full title](/publication/sample/)* [[PDF]](publication/Sample/paper.pdf)';
  const [item] = prepareNews([{ date: '2026-04-01', title_en: title, content_en: content }]);
  for (const lang of ['en', 'zh']) {
    for (const [html, prefix] of [
      [renderNewsFeed([item], lang), ''],
      [renderNewsArticle(item, lang), '../'],
    ]) {
      assert.equal(html.match(/data-citation="sample"/g)?.length, 2);
      assert.ok(html.includes(`href="${prefix}publications${lang === 'zh' ? '_zh' : ''}.html#sample"`));
      assert.ok(html.includes('<a href="https://example.org/venue">Conference</a>'));
      assert.ok(html.includes(`<a href="${prefix}publication/Sample/paper.pdf">[PDF]</a>`));
    }
  }
});

test('team tags distinguish papers across members and languages and retain track names', () => {
  const papers = [
    { key: 'second', title: 'Paper two', prefix: "ASE'25 Industry Showcase" },
    { key: 'first', title: 'Paper one', prefix: "ASE'25" },
    { key: 'single', title: 'Other year', prefix: "ASE'24" },
  ];
  const team = {
    full_time_researchers: [{ name_en: 'A', publications: ['second', 'first'] }],
    research_interns: [{ name_en: 'B', publications: ['single', 'second'] }],
  };
  const expected = [
    [papers[0], 'ASE&#39;25b Industry Showcase'],
    [papers[1], 'ASE&#39;25a'],
    [papers[2], 'ASE&#39;24'],
    [papers[0], 'ASE&#39;25b Industry Showcase'],
  ];
  for (const lang of ['en', 'zh']) {
    const html = renderTeam(team, papers, lang, tmpdir());
    const tags = [...html.matchAll(/<a\b([^>]+class="pub-tag"[^>]*)>(.*?)<\/a>/g)];
    assert.equal(tags.length, expected.length);
    for (const [i, [, attrs, label]] of tags.entries()) {
      const [{ key, title }, expectedLabel] = expected[i];
      assert.equal(label, expectedLabel);
      assert.ok(attrs.includes(`data-citation="${key}"`));
      assert.ok(attrs.includes(`href="publications${lang === 'zh' ? '_zh' : ''}.html#${key}"`));
      assert.ok(attrs.includes(`aria-label="${expectedLabel} · ${title}"`));
    }
  }
});

test('team validation reports the member and paper when a bibliography key or local PDF is missing', (t) => {
  const assetRoot = mkdtempSync(join(tmpdir(), 'homepage-pdf-'));
  t.after(() => rmSync(assetRoot, { recursive: true }));
  const team = {
    research_interns: [{ name_en: 'A. Researcher', publications: ['sample'] }],
  };
  const papers = [{ key: 'sample', pdf: 'paper.pdf' }];
  assert.throws(
    () => validateTeam(team, [], assetRoot),
    /A\. Researcher: unknown publication "sample"/,
  );
  assert.throws(
    () => validateTeam(team, papers, assetRoot),
    /A\. Researcher: missing PDF for "sample"/,
  );
  assert.throws(
    () => validateTeam(team, [{ key: 'sample' }], assetRoot),
    /missing PDF or paper URL for "sample"/,
  );
  const paperWithLandingPage = { key: 'sample', url: 'https://journal.example/paper' };
  assert.doesNotThrow(() => validateTeam(team, [paperWithLandingPage], assetRoot));
  writeFileSync(join(assetRoot, 'paper.pdf'), '%PDF-1.4\n');
  assert.doesNotThrow(() => validateTeam(team, papers, assetRoot));
  papers[0].pdf = 'https://journal.example/paper.pdf';
  assert.doesNotThrow(() => validateTeam(team, papers, assetRoot));
});
