import { esc, inline, paperTrigger } from './shared.mjs';
import { renderPaperPopovers } from './paper-popovers.mjs';
import { citationLabels } from './publications.mjs';

const citationPattern = /\[\[([\w:.-]+)\]\]/g;
const languages = ['en', 'zh'];

function validateNarrative(record, field, keys, location) {
  const expected = new Set(keys);
  for (const lang of languages) {
    const text = record?.[`${field}_${lang}`];
    if (!text)
      throw new Error(`Missing ${lang} research narrative for ${location}`);
    const cited = new Set(
      [...text.matchAll(citationPattern)].map((match) => match[1]),
    );
    for (const key of cited) {
      if (!expected.has(key))
        throw new Error(
          `Research citation ${key} is not assigned to ${location} (${lang})`,
        );
    }
    for (const key of expected) {
      if (!cited.has(key))
        throw new Error(
          `Missing research citation ${key} in ${location} (${lang})`,
        );
    }
  }
}

export function validateResearch(research, papers) {
  const known = new Set(papers.map((paper) => paper.key));
  const assigned = new Map();
  function assign(key, location) {
    if (!known.has(key))
      throw new Error(`Unknown publication ${key} in ${location}`);
    if (assigned.has(key))
      throw new Error(
        `Publication ${key} appears in both ${assigned.get(key)} and ${location}`,
      );
    assigned.set(key, location);
  }
  for (const key of research.excluded_publications)
    assign(key, 'excluded publications');
  for (const domain of research.software_testing.domains) {
    for (const key of domain.publications) assign(key, domain.id);
    validateNarrative(domain, 'description', domain.publications, domain.id);
  }

  const llm = research.llm_for_se;
  const approachIds = new Set(llm.approaches.map((item) => item.id));
  const taskIds = new Set(llm.tasks.map((item) => item.id));
  const pairs = new Map();
  for (const [key, { approach, tasks }] of Object.entries(llm.publications)) {
    assign(key, approach);
    if (!approachIds.has(approach))
      throw new Error(`Unknown research approach ${approach} for ${key}`);
    if (!Array.isArray(tasks) || !tasks.length)
      throw new Error(`Missing research task for ${key}`);
    if (new Set(tasks).size !== tasks.length)
      throw new Error(`Repeated research task for ${key}`);
    for (const task of tasks) {
      if (!taskIds.has(task))
        throw new Error(`Unknown research task ${task} for ${key}`);
      const group = `${approach}/${task}`;
      if (!pairs.has(group)) pairs.set(group, []);
      pairs.get(group).push(key);
    }
  }
  for (const [approach, tasks] of Object.entries(llm.narratives)) {
    for (const [task, record] of Object.entries(tasks)) {
      const group = `${approach}/${task}`;
      if (!pairs.has(group))
        throw new Error(`Research narrative ${group} has no assigned papers`);
      validateNarrative(record, 'text', pairs.get(group), group);
      pairs.delete(group);
    }
  }
  if (pairs.size)
    throw new Error(
      `Missing research narratives for ${[...pairs.keys()].join(', ')}`,
    );
  const missing = [...known].filter((key) => !assigned.has(key));
  if (missing.length)
    throw new Error(`Uncategorized publications: ${missing.join(', ')}`);
}

function researchLabel(paper) {
  const prefix = (paper.misc_prefix || paper.prefix).split(/\s*['’]\s*\d{2}/)[0].trim();
  const venue = /^arxiv/i.test(paper.journal || '') ? 'arXiv' : prefix;
  return `${venue}'${String(paper.year).slice(-2)}`;
}

export function renderResearch(research, papers, lang, descriptions = {}) {
  const chinese = lang === 'zh';
  const excluded = new Set(research.excluded_publications);
  const cited = papers.filter((paper) => !excluded.has(paper.key));
  const labels = citationLabels(cited, researchLabel);
  const llm = research.llm_for_se;

  function prose(source) {
    return inline(source).replace(citationPattern, (_, key) => {
      const label = esc(labels.get(key));
      return paperTrigger({ key }, label, lang, { className: 'citation' });
    });
  }

  const testingTrack = research.software_testing;
  const testing = testingTrack.domains
    .map(
      (domain) => `
    <article class="research-topic" id="${esc(domain.id)}" tabindex="-1">
      <h3>${esc(domain['name_' + lang])}</h3>
      <p>${prose(domain['description_' + lang])}</p>
    </article>`,
    )
    .join('');
  const approaches = llm.approaches
    .map((approach) => {
      const tasks = llm.tasks.flatMap((task) => {
        const narrative = llm.narratives[approach.id]?.[task.id];
        if (!narrative) return [];
        return [
          `<li><h4>${esc(task['name_' + lang])}</h4><p>${prose(narrative['text_' + lang])}</p></li>`,
        ];
      });
      return `<article class="research-topic" id="${esc(approach.id)}" tabindex="-1">
      <h3>${esc(approach['name_' + lang])}</h3><ul class="task-list">${tasks.join('')}</ul>
    </article>`;
    })
    .join('');
  const tracks = [
    {
      id: 'software-testing',
      title: chinese ? '软件测试' : 'Software Testing',
      intro: testingTrack['intro_' + lang],
      topics: testingTrack.domains,
      body: testing,
    },
    {
      id: 'llm-for-se',
      title: chinese ? '大语言模型与软件工程' : 'LLMs for Software Engineering',
      intro: llm['intro_' + lang],
      topics: llm.approaches,
      body: approaches,
    },
  ];
  const navigation = tracks
    .map(({ id, title, topics }) => {
      const links = topics
        .map(
          (topic) =>
            `<li><a href="#${esc(topic.id)}">${esc(topic['name_' + lang])}</a></li>`,
        )
        .join('');
      return `<div class="research-jump-group"><a class="research-jump-track" href="#${id}">${esc(title)}</a>
      <ul class="research-jump-links">${links}</ul></div>`;
    })
    .join('');
  const sections = tracks
    .map(
      ({ id, title, intro, body }) =>
        `<section class="research-track" id="${id}" aria-labelledby="${id}-heading" tabindex="-1">
      <h2 id="${id}-heading">${esc(title)}</h2>
      ${intro ? `<p class="research-intro">${inline(intro)}</p>` : ''}
      ${body}
    </section>`,
    )
    .join('');
  return `<div class="research-page">
    <header class="page-heading"><h1>${chinese ? '研究概览' : 'Research Overview'}</h1>
      <nav class="research-jumps" aria-label="${chinese ? '研究方向与子主题' : 'Research tracks and topics'}">${navigation}</nav>
    </header>
    ${sections}
    ${renderPaperPopovers(cited, lang, descriptions, { labels })}
  </div>`;
}
