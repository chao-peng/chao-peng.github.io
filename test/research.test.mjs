import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import test from 'node:test';
import { parse } from 'yaml';
import { parseBibliography } from '../src/publications.mjs';
import { renderResearch, validateResearch } from '../src/research.mjs';
import { inline } from '../src/shared.mjs';

const data = (name) =>
  readFileSync(new URL('../data/' + name, import.meta.url), 'utf8');
const research = parse(data('research.yaml'));
const papers = parseBibliography(data('publications.bib'));
const descriptions = parse(data('research-descriptions.yaml'));

test('jump links follow both tracks and their topics, with a localized introduction before the first topic', () => {
  const tracks = [
    {
      id: 'software-testing',
      data: research.software_testing,
      topics: research.software_testing.domains,
    },
    {
      id: 'llm-for-se',
      data: research.llm_for_se,
      topics: research.llm_for_se.approaches,
    },
  ];
  for (const lang of ['en', 'zh']) {
    const html = renderResearch(research, papers, lang, descriptions);
    const header = html.match(/<header\b[^>]*>([\s\S]*?)<\/header>/)[1];
    const nav = header.match(/<nav\b[^>]*>([\s\S]*?)<\/nav>/)[1];
    const groups = [...nav.matchAll(/<div\b[^>]*>([\s\S]*?)<\/div>/g)];
    const sections = [
      ...html.matchAll(
        /<section\b[^>]*\bid="([^"]+)"[^>]*>([\s\S]*?)<\/section>/g,
      ),
    ];
    assert.equal(groups.length, tracks.length);
    assert.equal(sections.length, tracks.length);
    const ids = [...html.matchAll(/\bid="([^"]+)"/g)].map((match) => match[1]);
    for (const [index, track] of tracks.entries()) {
      const expected = [track.id, ...track.topics.map((topic) => topic.id)];
      const links = [...groups[index][1].matchAll(/href="#([^"]+)"/g)].map(
        (match) => match[1],
      );
      const [, sectionId, body] = sections[index];
      const articles = [...body.matchAll(/<article\b[^>]*\bid="([^"]+)"/g)].map(
        (match) => match[1],
      );
      assert.deepEqual(links, expected);
      assert.deepEqual([sectionId, ...articles], links);
      for (const target of links)
        assert.equal(ids.filter((id) => id === target).length, 1);
      const beforeTopics = body.slice(0, body.indexOf('<article'));
      assert.ok(
        beforeTopics.includes(
          `<p class="research-intro">${inline(track.data['intro_' + lang])}</p>`,
        ),
      );
    }
  }
});

test('both narratives cover the categorized bibliography, including translated detail cards', () => {
  validateResearch(research, papers);
  const expected = papers
    .map((paper) => paper.key)
    .filter((key) => !research.excluded_publications.includes(key))
    .sort();
  for (const lang of ['en', 'zh']) {
    const html = renderResearch(research, papers, lang, descriptions);
    const keys = [...html.matchAll(/<template id="citation-([^"]+)"/g)].map(
      (match) => match[1],
    );
    assert.deepEqual(keys.sort(), expected);
    assert.equal(
      html.split(`class="citation-description" lang="${lang}"`).length - 1,
      expected.length,
    );
    assert.doesNotMatch(html, /\[\[[\w:.-]+\]\]/);
    assert.match(html, /data-citation="peng2020automated"[^>]*>PPoPP&#39;20 Workshops<\/a>/);
  }
});

test('classification rejects unknown, uncategorized and multiply assigned publications', () => {
  const duplicate = structuredClone(research);
  const [key] = Object.keys(duplicate.llm_for_se.publications);
  duplicate.excluded_publications.push(key);
  assert.throws(() => validateResearch(duplicate, papers), /appears in both/);

  const unknown = structuredClone(research);
  unknown.excluded_publications.push('unknown-publication');
  assert.throws(
    () => validateResearch(unknown, papers),
    /Unknown publication unknown-publication/,
  );
  assert.throws(
    () => validateResearch(research, [...papers, { key: 'uncategorized' }]),
    /Uncategorized publications: uncategorized/,
  );
});

test('same-venue, same-year labels get stable suffixes across tracks and languages', () => {
  const examples = [
    { key: 'b', misc_prefix: "FSE'25 Industry Track", year: 2025 },
    { key: 'a', misc_prefix: "FSE'25", year: 2025 },
    { key: 'c', misc_prefix: "FSE'26", year: 2026 },
  ];
  const section = {
    excluded_publications: [],
    software_testing: {
      domains: [
        {
          id: 'testing',
          name_en: 'Testing',
          name_zh: '测试',
          description_en: 'See [[b]], [[a]], [[c]].',
          description_zh: '见 [[b]]、[[a]]、[[c]]。',
          publications: ['a', 'b', 'c'],
        },
      ],
    },
    llm_for_se: { approaches: [], tasks: [], publications: {}, narratives: {} },
  };
  for (const lang of ['en', 'zh']) {
    const html = renderResearch(section, examples, lang);
    const labels = [
      ...html.matchAll(/data-citation="([^"]+)"[^>]+>([^<]+)<\/a>/g),
    ].map((match) => match.slice(1));
    assert.deepEqual(labels, [
      ['b', 'FSE&#39;25b'],
      ['a', 'FSE&#39;25a'],
      ['c', 'FSE&#39;26'],
    ]);
  }
});
