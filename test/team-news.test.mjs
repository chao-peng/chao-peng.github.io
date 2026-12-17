import test from 'node:test';
import assert from 'node:assert/strict';
import { mkdtempSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { registerPaperLinks } from '../src/shared.mjs';
import {
  prepareNews,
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

test('short updates expand inline and same-day items have distinct controls', () => {
  const items = prepareNews([
    { date: '2026-04-01', content_en: 'First update' },
    { date: '2026-04-01', content_zh: '第二条动态' },
  ]);
  for (const lang of ['en', 'zh']) {
    const feed = renderNewsFeed(items, lang);
    assert.match(feed, /aria-controls="news-content-2026-04-01"/);
    assert.match(feed, /aria-controls="news-content-2026-04-01-2"/);
    assert.match(feed, /First update/);
    assert.match(feed, /第二条动态/);
    assert.doesNotMatch(feed, /href="(?:news|articles)\//);
  }
});

test('news paper titles open the matching citation while venue and PDF actions remain ordinary links', (t) => {
  registerPaperLinks([{ key: 'sample', pdf: 'publication/Sample/paper.pdf' }]);
  t.after(() => registerPaperLinks([]));
  const title = '[Short name](paper:sample) at [Conference](https://example.org/venue)';
  const content = '*[Full title](/publication/sample/)* [[PDF]](publication/Sample/paper.pdf)';
  const [item] = prepareNews([{ date: '2026-04-01', title_en: title, content_en: content }]);
  for (const lang of ['en', 'zh']) {
    const html = renderNewsFeed([item], lang);
    assert.equal(html.match(/data-citation="sample"/g)?.length, 2);
    assert.ok(html.includes(`href="publications${lang === 'zh' ? '_zh' : ''}.html#sample"`));
    assert.ok(html.includes('<a href="https://example.org/venue">Conference</a>'));
    assert.ok(html.includes('<a href="publication/Sample/paper.pdf">[PDF]</a>'));
  }
});

test('work at the lab is optional, localised and independent of the member’s paper list', (t) => {
  const papers = [{ key: 'sample', title: 'Sample paper', prefix: "ASE'25" }];
  registerPaperLinks(papers);
  t.after(() => registerPaperLinks([]));
  const member = {
    name_en: 'Alex Lin',
    name_zh: '林一',
    work_en: 'Built a [tool](https://example.org/) for a [study](paper:sample).',
    work_zh: '开发了[研究工具](paper:sample)。',
  };
  const team = { full_time_researchers: [member] };
  const render = (lang) => renderTeam(team, papers, lang, tmpdir());
  const english = render('en');
  assert.match(english, /At the lab/);
  assert.ok(english.includes('Built a <a href="https://example.org/">tool</a>'));
  assert.ok(english.includes('href="publications.html#sample"'));
  assert.doesNotMatch(english, /研究工具|member-publications/);
  const chinese = render('zh');
  assert.match(chinese, /在组期间/);
  assert.match(chinese, /研究工具/);
  assert.doesNotMatch(chinese, /Built a/);

  member.work_zh = '  ';
  const fallback = render('zh');
  assert.ok(fallback.includes('<p lang="en-GB">Built a'));
  assert.ok(fallback.includes('href="publications_zh.html#sample"'));
  delete member.work_en;
  assert.doesNotMatch(render('en') + render('zh'), /member-work|member-research/);
  member.work_zh = ['unexpected list'];
  assert.throws(() => validateTeam(team, papers, tmpdir()), /Alex Lin.*work_zh/);
});

test('intern cards show the same university and student role once and keep distinct degrees', () => {
  const member = {
    name_en: 'Alex Lin', name_zh: '林一', photo: 'missing.jpg',
    job_title_en: 'PhD Student', job_title_zh: '博士生',
    affiliation_en: 'Example University', affiliation_zh: '示例大学',
    education_en: 'Example University (PhD Student)', education_zh: '示例大学（博士生）',
    work_zh: '分析测试结果。',
  };
  const team = { research_interns: [member] };
  const english = renderTeam(team, [], 'en', tmpdir());
  const chinese = renderTeam(team, [], 'zh', tmpdir());
  assert.equal(english.match(/Example University/g)?.length, 1);
  assert.equal(english.match(/PhD Student/g)?.length, 1);
  assert.equal(chinese.match(/示例大学/g)?.length, 1);
  assert.equal(chinese.match(/博士生/g)?.length, 1);
  assert.match(english, /aria-hidden="true">AL<\/span>/);
  assert.match(english, /lang="zh-CN">分析测试结果。/);
  member.education_en = 'Example University (MSc)';
  assert.ok(renderTeam(team, [], 'en', tmpdir()).includes('Example University (MSc)'));
});

test('current roles and affiliations read as a single phrase even when one field is missing', () => {
  const team = {
    full_time_researchers: [
      { name_en: 'A', job_title_en: 'Senior Researcher', job_title_zh: '高级研究员',
        affiliation_en: 'Example Lab', affiliation_zh: '示例实验室' },
      { name_en: 'B', job_title_en: 'Independent Researcher', job_title_zh: '独立研究员' },
    ],
    research_interns: [
      { name_en: 'C', affiliation_en: 'Example Lab', affiliation_zh: '示例实验室' },
      { name_en: 'D' },
    ],
  };
  const positions = (lang) => {
    const html = renderTeam(team, [], lang, tmpdir());
    assert.doesNotMatch(html, /team-diagram|data-pair|team-client/);
    return [...html.matchAll(/<p class="member-position">(.*?)<\/p>/g)]
      .map(([, text]) => text.replace(/<[^>]*>/g, ''));
  };
  assert.deepEqual(positions('en'), [
    'Now Senior Researcher at Example Lab', 'Now Independent Researcher', 'Now at Example Lab',
  ]);
  assert.deepEqual(positions('zh'), ['现为示例实验室高级研究员', '现为独立研究员', '现就职于示例实验室']);
});

test('team papers use localised short names for longer lists and full titles for one or two papers', () => {
  const papers = [
    { key: 'second', title: 'Paper two', year: 2025, prefix: "ASE'25 Industry Showcase" },
    { key: 'first', title: 'Paper one', year: 2025, prefix: "ASE'25" },
    { key: 'single', title: 'Other year', year: 2024, prefix: "ASE'24" },
  ];
  const team = {
    paper_short_names: {
      first: { en: 'Search & repair', zh: '搜索与修复' },
      second: { en: 'Tool', zh: '工具' },
      single: { en: 'Benchmark', zh: '评测' },
    },
    full_time_researchers: [{ name_en: 'A', publications: ['second', 'single', 'first'] }],
    research_interns: [
      { name_en: 'B', publications: ['single', 'second'] },
      { name_en: 'C', publications: ['single'] },
      { name_en: 'D', publications: [] },
    ],
  };
  const expected = [
    [papers[1], 'ASE&#39;25a'],
    [papers[0], 'ASE&#39;25b Industry Showcase'],
    [papers[2], 'ASE&#39;24'],
    [papers[0], 'ASE&#39;25b Industry Showcase'],
    [papers[2], 'ASE&#39;24'],
    [papers[2], 'ASE&#39;24'],
  ];
  for (const lang of ['en', 'zh']) {
    const html = renderTeam(team, papers, lang, tmpdir());
    assert.doesNotMatch(html, /<details|<summary|<button/);
    assert.equal(html.match(/class="member-publications"/g)?.length, 3);
    assert.deepEqual([...html.matchAll(/<dt>(\d{4})<\/dt>/g)].map(m => m[1]),
      ['2025', '2024', '2025', '2024', '2024']);
    assert.equal(html.match(/class="member-paper-title"/g)?.length, 3);
    assert.equal(html.match(/class="member-short-list"/g)?.length, 1);
    assert.ok(html.includes(lang === 'en' ? '2 joint papers' : '合著论文 2 篇'));
    assert.ok(html.includes(lang === 'en' ? '1 joint paper' : '合著论文 1 篇'));
    const tags = [...html.matchAll(/<a\b([^>]+class="pub-tag"[^>]*)>(.*?)<\/a>/g)];
    assert.equal(tags.length, expected.length);
    const names = lang === 'en' ? ['Search &amp; repair', 'Tool', 'Benchmark'] : ['搜索与修复', '工具', '评测'];
    for (const [i, [, attrs, label]] of tags.entries()) {
      const [{ key, title }, expectedLabel] = expected[i];
      if (i < 3) {
        const venue = key === 'second' ? 'ASE Industry' : 'ASE';
        assert.equal(label, `<span>${names[i]}</span> <small>${venue}</small>`);
      } else {
        assert.ok(label.includes(`<span class="member-paper-title" lang="en">${title}</span>`));
        if (key === 'second') {
          assert.ok(label.includes('ASE<sup>b</sup>'));
          assert.ok(label.includes('Industry Showcase'));
        }
      }
      assert.ok(attrs.includes(`data-citation="${key}"`));
      assert.ok(attrs.includes(`href="publications${lang === 'zh' ? '_zh' : ''}.html#${key}"`));
      assert.ok(attrs.includes(`title="${title}"`));
      const accessibleName = [names[i], expectedLabel, title].filter(Boolean).join(' · ');
      assert.ok(attrs.includes(`aria-label="${accessibleName}"`));
    }
  }
});

test('a missing short name falls back to the full title and an invalid entry identifies its key', () => {
  const papers = ['a', 'b', 'c'].map((key) => ({
    key, title: `Paper ${key}`, year: 2026, prefix: "ICSE'26", url: 'https://example.org/',
  }));
  const team = {
    research_interns: [{ name_en: 'A', publications: ['a', 'b', 'c'] }],
    paper_short_names: { a: { en: 'Agent', zh: '  ' }, b: { en: 'Study' } },
  };
  assert.doesNotThrow(() => validateTeam(team, papers, tmpdir()));
  const html = renderTeam(team, papers, 'zh', tmpdir());
  for (const { key, title } of papers) {
    assert.ok(html.includes(`href="publications_zh.html#${key}"`));
    assert.ok(html.includes(`<span lang="en">${title}</span> <small>ICSE</small>`));
  }
  team.paper_short_names.b.en = ['bad'];
  assert.throws(() => validateTeam(team, papers, tmpdir()), /paper_short_names\.b/);
  team.paper_short_names = { typo: { zh: '示例' } };
  assert.throws(() => validateTeam(team, papers, tmpdir()), /unknown publication "typo"/);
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
