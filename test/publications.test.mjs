import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { runInNewContext } from 'node:vm';
import { parse as yaml } from 'yaml';
import bibtexParse from 'bibtex-parse';
import {
  parseBibliography,
  renderAuthors,
  renderFeatured,
  renderPublications,
} from '../src/publications.mjs';
import { esc } from '../src/shared.mjs';

const papers = parseBibliography(
  readFileSync(new URL('../data/publications.bib', import.meta.url), 'utf8'),
);
const metadata = yaml(
  readFileSync(new URL('../data/publications.yaml', import.meta.url), 'utf8'),
);
const research = yaml(
  readFileSync(new URL('../data/research.yaml', import.meta.url), 'utf8'),
);

test('exported citations are standalone BibTeX, including protected capitalization and expanded macros', () => {
  const [paper] = parseBibliography(`@string{venue = "Journal of Examples"}
    @article{example, title={{API} Testing}, author={Peng, Chao}, journal=venue,
      year=2026, month=jun, pdf={publication/example.pdf}, topics={SoftwareTesting}}`);
  assert.equal(paper.month, 6);
  assert.match(paper.bibtex, /title = \{\{API\} Testing\}/);
  const [citation] = bibtexParse.entries(paper.bibtex);
  assert.equal(citation.JOURNAL, 'Journal of Examples');
  assert.equal(citation.MONTH, 'June');
  assert.equal(citation.PDF, undefined);
  assert.equal(citation.TOPICS, undefined);
  for (const item of papers) {
    const [exported] = bibtexParse.entries(item.bibtex);
    assert.deepEqual(
      [exported.key, exported.TITLE, exported.AUTHOR],
      [item.key, item.title, item.author],
    );
  }
});

test('sorting uses year, month, and day, including the legacy momth field', () => {
  const rows = [
    '@article{old,title={Old},year={2025},month={12},author={A}}',
    '@article{earlier,title={Earlier},year={2026},month={3},author={B}}',
    '@article{later,title={Later},year={2026},momth={4},author={C}}',
    '@article{dated,title={Day-specific},year={2026},month={4},day={20},author={D}}',
  ];
  assert.deepEqual(
    parseBibliography(rows.join('\n')).map((p) => p.key),
    ['dated', 'later', 'earlier', 'old'],
  );
  assert.throws(
    () => parseBibliography(rows[0] + '\n' + rows[0]),
    /Duplicate bibliography key: old/,
  );
});

test('author annotations preserve distinct names and separately credited corresponding authors', () => {
  const paper = {
    author: 'Peng, Chao and Peng, Chuang and others',
    first_authors: 'Peng, Chao and Peng, Chuang',
    corresponding_authors: 'Peng, Chao and Ye, He',
  };
  const html = renderAuthors(paper, 'en');
  assert.match(
    html,
    /<strong>Chao Peng<\/strong><sup title="Co-first author">\*<\/sup><sup title="Corresponding author">✉/,
  );
  assert.match(html, /Chuang Peng<sup/);
  assert.match(html, /et al\..*Corresponding: He Ye/);
  assert.match(renderAuthors(paper, 'zh'), /通讯作者：He Ye/);
});

test('catalogue separates conference tracks from ranks and keeps workshop labels intact', () => {
  for (const lang of ['en', 'zh']) {
    const catalog = renderPublications(papers, metadata, lang);
    const byKey = new Map(
      [...catalog.matchAll(/<article class="publication-card" id="([^"]+)"[^>]*>\s*<div class="paper-meta">([\s\S]*?)<\/div>/g)]
        .map(([, key, meta]) => [key, meta]),
    );
    assert.equal(byKey.size, papers.length);
    for (const { key, misc_ccf: rank } of papers) {
      const meta = byKey.get(key);
      if (rank?.endsWith('_event')) {
        const note = lang === 'zh'
          ? `关联主会为 CCF-${rank[0]} 类会议`
          : `Associated with a CCF-${rank[0]} conference`;
        assert.ok(meta.includes(`<span class="companion-note">${note}</span>`), key);
        assert.doesNotMatch(meta, /rank-badge/, key);
        assert.match(meta, /class="venue-badge"[\s\S]*class="companion-note"/, key);
      } else {
        assert.doesNotMatch(meta, /companion-note/, key);
        if (rank && rank !== 'arxiv') {
          const badge = `<span class="rank-badge rank-${rank.toLowerCase()}">CCF-${rank}</span>`;
          assert.ok(meta.includes(badge), key);
          assert.ok(meta.indexOf(badge) < meta.indexOf('venue-badge'), key);
        }
      }
    }
    for (const key of ['sun2025bridging', 'xu2025scalable']) {
      assert.match(byKey.get(key), /class="venue-badge">EMNLP&#39;26<\/span><span class="track-badge">Findings<\/span>/);
      assert.match(byKey.get(key), /companion-note">[^<]*CCF-B/);
    }
    assert.match(byKey.get('hu2025benchmarking'), /class="track-badge">Industry Track<\/span>/);
    assert.match(byKey.get('chu2026terminalworld'), /class="track-badge">E&amp;D<\/span>/);
    const workshop = byKey.get('peng2020automated');
    assert.match(workshop, /class="venue-badge">PPoPP&#39;20 Workshops<\/span>/);
    assert.doesNotMatch(workshop, /track-badge/);
    assert.match(workshop, /companion-note">[^<]*CCF-A/);
  }
});

test('localized catalog and curated sections retain all papers, actions, and introductions', () => {
  for (const lang of ['en', 'zh']) {
    const catalog = renderPublications(papers, metadata, lang);
    const featured = renderFeatured(papers, metadata, lang, research);
    assert.equal(
      (catalog.match(/class="publication-card"/g) || []).length,
      papers.length,
    );
    assert.equal(
      (catalog.match(/class="award-badge"/g) || []).length,
      papers.filter((p) => p.award).length,
    );
    assert.equal(
      (catalog.match(/class="rank-badge /g) || []).length,
      papers.filter((p) => p.misc_ccf && !p.misc_ccf.endsWith('_event')).length,
    );
    const selections = metadata.featured.flatMap((group) => group.publications);
    assert.match(featured, /<input\b[^>]*aria-controls="featured-groups"[^>]*\bchecked\b/);
    assert.equal(
      (featured.match(/class="bib-source"/g) || []).length,
      selections.length,
    );
    for (const item of selections) {
      assert.ok(featured.includes(`data-citation="${item.bibkey}"`));
      assert.ok(featured.includes(`href="publications${lang === 'zh' ? '_zh' : ''}.html#${item.bibkey}"`));
      if (item['introduction_' + lang])
        assert.ok(featured.includes(esc(item['introduction_' + lang])));
    }
    for (const [, row] of featured.matchAll(/<li class="featured-paper">([\s\S]*?)<\/li>/g)) {
      assert.match(row, /class="featured-title"><a\b[^>]*data-citation="/);
      assert.equal(row.match(/data-citation=/g).length, 1);
      assert.match(row, /<\/h[45]>\s*<div class="paper-links">/);
      if (row.includes('class="featured-intro"'))
        assert.ok(row.indexOf('class="featured-intro"') > row.indexOf('class="bib-source"'));
      if (row.includes('class="award-badge"'))
        assert.match(row, /class="venue-badge">[^<]*<\/span>\s*<span class="award-badge">.*?<\/span>\s*<h[45] class="featured-title">/s);
    }
    assert.ok(catalog.includes('aria-controls="publication-results"'));
    assert.match(catalog, /<input\b[^>]*\bid="publication-search"/);
    assert.match(catalog, /<label\b[^>]*\bfor="publication-search"/);
    const buttons = [
      ...catalog.matchAll(
        /<button\b([^>]*\bdata-topic="([^"]*)"[^>]*)>([\s\S]*?)<\/button>/g,
      ),
    ];
    assert.deepEqual(
      buttons.map(([, , topic]) => topic).sort(),
      ['', ...metadata.topics.map((topic) => topic.area)].sort(),
    );
    for (const [, attributes, topic, content] of buttons) {
      assert.ok(attributes.includes(`aria-pressed="${!topic}"`));
      assert.ok(
        content.replace(/<[^>]*>/g, '').trim(),
        'Each topic button needs a visible label',
      );
    }
  }
});

test('featured headings follow research subgroups and curated paper order in both languages', () => {
  for (const lang of ['en', 'zh']) {
    const html = renderFeatured(papers, metadata, lang, research);
    const headings = [
      ...html.matchAll(/<h([345])\b[^>]*>([\s\S]*?)<\/h\1>/g),
    ].map(([, level, content]) => [
      Number(level),
      content.replace(/<[^>]*>/g, '').trim(),
    ]);
    const expected = [];
    for (const group of metadata.featured) {
      const topic = metadata.topics.find(({ area }) => area === group.area);
      expected.push([3, esc(topic['area_' + lang])]);
      const llm = group.area === 'LLM4SE';
      const subgroups = llm
        ? research.llm_for_se.approaches
        : research.software_testing.domains;
      const keys = group.publications.map((item) =>
        typeof item === 'string' ? item : item.bibkey,
      );
      for (const subgroup of subgroups) {
        const selected = keys.filter((key) =>
          llm
            ? research.llm_for_se.publications[key].approach === subgroup.id
            : subgroup.publications.includes(key),
        );
        if (selected.length === 0) continue;
        expected.push([4, esc(subgroup['name_' + lang])]);
        for (const key of selected) {
          const paper = papers.find((item) => item.key === key);
          expected.push([5, esc(paper.title)]);
        }
      }
    }
    assert.deepEqual(headings, expected);
  }
});

test('each catalog indexes the paper title, summaries, and topic names in both languages', () => {
  const [paper] = parseBibliography(`@article{sample,
    title={Owl Study}, author={Doe, Jane}, year={2026},
    topics={ModelTraining}, misc_description={Investigates parallel fine-tuning.}}`);
  const topics = [
    { area: 'ModelTraining', area_en: 'Model Training', area_zh: '模型训练' },
  ];
  for (const lang of ['en', 'zh']) {
    const html = renderPublications(
      [paper],
      { topics, featured: [] },
      lang,
      'Chao Peng',
      { sample: '研究并行优化技术。' },
    );
    const index = html
      .match(/<article\b[^>]*\bdata-search="([^"]*)"/)?.[1]
      .toLowerCase();
    assert.ok(index);
    const brief = html.match(/<details class="paper-brief">([\s\S]*?)<\/details>/)?.[1];
    assert.ok(brief);
    const description = lang === 'zh' ? '研究并行优化技术。' : paper.misc_description;
    assert.ok(brief.includes(`<p lang="${lang}">${esc(description)}</p>`));
    for (const term of [
      'owl study',
      'investigates parallel',
      '并行优化',
      'model training',
      '模型训练',
    ]) {
      assert.ok(
        index.includes(term),
        `Missing ${term} from the ${lang} search index`,
      );
    }
  }
});

test('search and topic pills combine, announce counts, and restore results independently', () => {
  const client = readFileSync(
    new URL('../src/publications-client.js', import.meta.url),
    'utf8',
  );
  const card = (topics, search) => ({ dataset: { topics, search } });
  const cards = [
    card('Evaluation Agents', 'robot evaluation 开发智能体'),
    card('BenchmarkEvaluation', 'robot benchmark 基准测试'),
    card('Agents', 'code completion 代码补全'),
  ];
  const years = [cards.slice(0, 2), cards.slice(2)].map((yearCards) => ({
    querySelectorAll: (selector) =>
      selector === '.publication-card' ? yearCards : [],
  }));
  const search = Object.assign(new EventTarget(), { value: '' });
  const buttons = ['', 'Agents', 'Evaluation'].map((topic) =>
    Object.assign(new EventTarget(), {
      dataset: { topic },
      setAttribute(name, value) {
        this[name] = value;
      },
    }),
  );
  const status = { dataset: { locale: 'en' } };
  const document = Object.assign(new EventTarget(), {
    getElementById: (id) => (id === 'publication-search' ? search : null),
    querySelectorAll: (selector) =>
      ({ '[data-topic]': buttons, '.publication-year': years })[selector],
    querySelector: (selector) => (selector === '.result-count' ? status : null),
  });
  runInNewContext(client, { document, window: new EventTarget(), Event });
  const enter = (term) => {
    search.value = term;
    search.dispatchEvent(new Event('input'));
  };
  const choose = (button) => {
    button.dispatchEvent(new Event('click'));
  };
  const hidden = (items) => items.map((item) => item.hidden);

  assert.equal(status.textContent, '3 publications');
  assert.equal(status.dataset.empty, 'false');
  enter('  ROBOT  ');
  assert.equal(status.textContent, '2 publications');
  assert.deepEqual(hidden(years), [false, true]);
  choose(buttons[1]);
  assert.equal(status.textContent, '1 publication');
  assert.deepEqual(hidden(cards), [false, true, true]);
  assert.deepEqual(
    buttons.map((button) => button['aria-pressed']),
    ['false', 'true', 'false'],
  );

  enter('代码补全');
  assert.deepEqual(hidden(years), [true, false]);
  choose(buttons[2]);
  assert.equal(status.textContent, '0 publications');
  assert.equal(status.dataset.empty, 'true');
  assert.deepEqual(hidden(years), [true, true]);

  choose(buttons[0]);
  assert.equal(status.textContent, '1 publication');
  assert.equal(status.dataset.empty, 'false');
  assert.deepEqual(hidden(cards), [true, true, false]);
  enter('');
  assert.equal(status.textContent, '3 publications');
  assert.deepEqual(hidden(cards), [false, false, false]);
  assert.deepEqual(hidden(years), [false, false]);
});

test('a delegated BibTeX button copies the adjacent citation and confirms success', async () => {
  const handlers = {};
  const document = {
    getElementById: () => null,
    addEventListener: (event, fn) => {
      handlers[event] = fn;
    },
  };
  const label = { textContent: 'BibTeX' };
  const source = { textContent: papers[0].bibtex, hidden: true };
  const button = {
    querySelector: () => label,
    nextElementSibling: source,
    dataset: { copyLabel: '已复制' },
    classList: { toggle() {}, remove() {} },
  };
  let copied;
  let reset;
  const navigator = {
    clipboard: {
      writeText: async (text) => {
        copied = text;
      },
    },
  };
  const client = readFileSync(
    new URL('../src/publications-client.js', import.meta.url),
    'utf8',
  );
  runInNewContext(client, {
    document,
    navigator,
    clearTimeout() {},
    setTimeout(fn) {
      reset = fn;
    },
  });
  await handlers.click({ target: { closest: () => button } });
  assert.equal(copied, source.textContent);
  assert.equal(label.textContent, '已复制');
  assert.equal(source.hidden, true);
  reset();
  assert.equal(label.textContent, 'BibTeX');
});

test('clicking a paper toggles its brief and leaves controls and text selection alone', () => {
  const brief = { open: false };
  const card = { querySelector: () => brief };
  let click;
  const results = { addEventListener: (event, listener) => { if (event === 'click') click = listener; } };
  const document = {
    getElementById: (id) => id === 'publication-results' ? results : null,
    addEventListener() {},
  };
  let selection = '';
  const window = { getSelection: () => selection };
  const client = readFileSync(new URL('../src/publications-client.js', import.meta.url), 'utf8');
  runInNewContext(client, { document, window });
  const clickTarget = (type) => click({ target: {
    closest(selector) {
      if (selector === '.publication-card') return card;
      return selector.split(', ').includes(type) ? this : null;
    },
  } });
  clickTarget('h3');
  assert.equal(brief.open, true);
  for (const type of ['a', 'button', 'summary', '.bib-source']) {
    clickTarget(type);
    assert.equal(brief.open, true);
  }
  selection = 'selected text';
  clickTarget('p');
  assert.equal(brief.open, true);
  selection = '';
  clickTarget('p');
  assert.equal(brief.open, false);
});
