import bibtexParse from 'bibtex-parse';
import { esc, icon, paperTrigger } from './shared.mjs';

const months = [
  'jan',
  'feb',
  'mar',
  'apr',
  'may',
  'jun',
  'jul',
  'aug',
  'sep',
  'oct',
  'nov',
  'dec',
];
const siteFields = new Set([
  'topics',
  'pdf',
  'code',
  'project',
  'award',
  'award_zh',
  'first_authors',
  'corresponding_authors',
]);

function formatCitation(entry, raw) {
  const fields = [];
  for (const field of raw.fields) {
    const name = field.name.toLowerCase();
    if (siteFields.has(name) || name.startsWith('misc_')) continue;
    // Keep protected capitalization in braced/quoted fields. Expand shared macros
    // so the copied entry also works in a different .bib file.
    const literal = ['braced', 'quoted'].includes(field.datatype);
    const value = literal ? field.value : entry[field.name.toUpperCase()];
    fields.push(`  ${name === 'momth' ? 'month' : name} = {${value}}`);
  }
  return `@${raw.type}{${raw.key},\n${fields.join(',\n')}\n}`;
}

function publicationPrefix(fields) {
  const year = `'${String(fields.year).slice(-2)}`;
  const supplied = fields.misc_prefix?.trim();
  if (!supplied) {
    return `${/^arxiv/i.test(fields.journal || '') ? 'arXiv' : fields.journal || fields.booktitle || 'Publication'}${year}`;
  }
  const existingYear = /\s*['’]\s*\d{2}/;
  if (existingYear.test(supplied)) return supplied.replace(existingYear, year);
  return supplied + year;
}

// Continue with aa, ab, … after z.
function citationSuffix(index) {
  const letter = String.fromCharCode(97 + (index % 26));
  return index < 26 ? letter : citationSuffix(Math.floor(index / 26) - 1) + letter;
}

export function citationLabels(papers, labelFor = (paper) => paper.prefix) {
  const labels = new Map();
  const groups = new Map();
  for (const paper of papers) {
    const label = labelFor(paper);
    // Group by venue and year, retaining any track name after the year.
    const base = label.match(/^.*?'\d{2}/)?.[0] ?? label;
    labels.set(paper.key, label);
    if (!groups.has(base)) groups.set(base, []);
    groups.get(base).push(paper.key);
  }
  for (const [base, keys] of groups) {
    if (keys.length < 2) continue;
    keys.sort().forEach((key, index) => {
      const track = labels.get(key).slice(base.length);
      labels.set(key, base + citationSuffix(index) + track);
    });
  }
  return labels;
}

export function parseBibliography(text) {
  const parsed = bibtexParse
    .parse(text)
    .filter((item) => item.itemtype === 'entry');
  const seen = new Set();
  const papers = bibtexParse.entries(text).map((entry, index) => {
    const fields = Object.fromEntries(
      Object.entries(entry).map(([key, value]) => [key.toLowerCase(), value]),
    );
    if (seen.has(entry.key))
      throw new Error(`Duplicate bibliography key: ${entry.key}`);
    seen.add(entry.key);
    for (const field of ['title', 'year', 'author']) {
      if (!fields[field])
        throw new Error(`Publication ${entry.key} is missing ${field}`);
    }
    const month = fields.month || fields.momth || '';
    return {
      ...fields,
      year: Number(fields.year),
      month:
        Number(month) ||
        months.indexOf(String(month).slice(0, 3).toLowerCase()) + 1,
      day: Number(fields.day) || 0,
      topics: String(fields.topics || '')
        .split(',')
        .map((topic) => topic.trim())
        .filter(Boolean),
      prefix: publicationPrefix(fields),
      venue: fields.booktitle || fields.journal || fields.publisher || '',
      bibtex: formatCitation(entry, parsed[index]),
    };
  });
  return papers.sort(
    (a, b) =>
      b.year - a.year ||
      b.month - a.month ||
      b.day - a.day ||
      a.title.localeCompare(b.title, 'en'),
  );
}

function names(value = '') {
  return value
    .split(/\s+and\s+/i)
    .map((name) => {
      const [family, ...given] = name.trim().split(/,\s*/);
      return given.length
        ? `${given.pop()} ${family}${given.length ? ', ' + given.join(', ') : ''}`
        : family;
    })
    .filter(Boolean);
}

export function renderAuthors(paper, lang, ownerName = 'Chao Peng') {
  const chinese = lang === 'zh';
  const coFirst = new Set(names(paper.first_authors));
  const corresponding = new Set(names(paper.corresponding_authors));
  const authors = names(paper.author);
  const list = authors
    .map((name) => {
      if (name.toLowerCase() === 'others') return chinese ? '等' : 'et al.';
      const rendered =
        name === ownerName ? `<strong>${esc(name)}</strong>` : esc(name);
      const first = coFirst.has(name)
        ? `<sup title="${chinese ? '共同第一作者' : 'Co-first author'}">*</sup>`
        : '';
      const contact = corresponding.has(name)
        ? `<sup title="${chinese ? '通讯作者' : 'Corresponding author'}">✉</sup>`
        : '';
      return rendered + first + contact;
    })
    .join(', ');
  // A source may abbreviate its author list with "and others" while separately
  // crediting a corresponding author whose name is absent from the short list.
  const omitted = [...corresponding].filter((name) => !authors.includes(name));
  return omitted.length
    ? `${list} <span class="author-note">(${chinese ? '通讯作者：' : 'Corresponding: '}${omitted.map(esc).join(', ')})</span>`
    : list;
}

export function renderResources(paper, lang, prefix = '') {
  const chinese = lang === 'zh';
  const links = [
    [paper.pdf, 'PDF', 'file-text'],
    [paper.code, chinese ? '代码' : 'Code', 'code'],
    [paper.project, chinese ? '项目主页' : 'Project', 'globe'],
  ];
  if (paper.url && links.every(([href]) => href !== paper.url)) {
    links.push([
      paper.url,
      chinese ? '论文页面' : 'Paper page',
      'arrow-up-right',
    ]);
  }
  const actions = links
    .filter(([url]) => url)
    .map(([url, label, symbol]) => {
      const relative = !/^(?:[a-z][\w+.-]*:|\/|#)/i.test(url);
      const href = relative ? prefix + url : url;
      return `<a class="paper-action" href="${esc(href)}">${icon(symbol, 14)}${label}</a>`;
    })
    .join('');
  return `<div class="paper-links">${actions}<button type="button" class="paper-action bib-copy" data-copy-label="${chinese ? '已复制' : 'Copied'}" data-failed-label="${chinese ? '请手动复制' : 'Copy manually'}" title="${chinese ? '复制 BibTeX 引文' : 'Copy BibTeX citation'}">${icon('copy', 14)}<span aria-live="polite">BibTeX</span></button><pre hidden class="bib-source">${esc(paper.bibtex)}</pre></div>`;
}

function recognition(paper, lang) {
  const text = lang === 'zh' ? paper.award_zh || paper.award : paper.award;
  return text
    ? `<span class="award-badge">${icon('award', 14)}${esc(text)}</span>`
    : '';
}

export function venueParts(prefix) {
  const match = /^(.+?'\d{2})\s+(.+)$/.exec(prefix);
  // Keep the workshop proceedings distinct from the main conference in short citations too.
  if (!match || match[2] === 'Workshops') return { venue: prefix, track: '' };
  return { venue: match[1], track: match[2] };
}

function catalogMeta(paper, lang) {
  const { venue, track } = venueParts(paper.prefix);
  const trackBadge = track ? `<span class="track-badge">${esc(track)}</span>` : '';
  const tags = `<span class="venue-tags"><span class="venue-badge">${esc(venue)}</span>${trackBadge}</span>`;
  const rank = String(paper.misc_ccf || '');
  if (rank.toLowerCase() === 'arxiv')
    return `${tags}<span class="rank-badge rank-arxiv">arXiv</span>`;
  const match = /^([ABC])(_event)?$/.exec(rank);
  if (!match) return tags;
  const [, grade, event] = match;
  if (event) {
    const note = lang === 'zh'
      ? `关联主会为 CCF-${grade} 类会议`
      : `Associated with a CCF-${grade} conference`;
    return `${tags}<span class="companion-note">${note}</span>`;
  }
  return `<span class="rank-badge rank-${grade.toLowerCase()}">CCF-${grade}</span>${tags}`;
}

export function paperBrief(paper, lang, descriptions = {}) {
  const translation = lang === 'zh' && (descriptions[paper.key] || paper.misc_description_zh);
  return translation
    ? { text: translation, lang: 'zh' }
    : { text: paper.misc_description || '', lang: 'en' };
}

function catalogCard(paper, lang, ownerName, searchText, descriptions) {
  const pages = String(paper.pages || '').replace(/(\d)-+(?=\d)/g, '$1–');
  const pageText = pages
    ? ` · ${lang === 'zh' ? '页码 ' : 'pp. '}${esc(pages)}`
    : '';
  const brief = paperBrief(paper, lang, descriptions);
  const briefLabel = lang === 'zh' ? '论文简介' : 'Brief description';
  return `<article class="publication-card" id="${esc(paper.key)}" data-topics="${esc(paper.topics.join(' '))}" data-search="${esc(searchText)}">
    <div class="paper-meta">${catalogMeta(paper, lang)}</div>
    <h3>${esc(paper.title)}</h3>
    <p class="paper-authors">${renderAuthors(paper, lang, ownerName)}</p>
    <p class="paper-venue">${esc(paper.venue)}${pageText}</p>
    ${recognition(paper, lang)}${renderResources(paper, lang)}
    ${brief.text ? `<details class="paper-brief">
      <summary aria-label="${esc(briefLabel + ' · ' + paper.title)}" title="${briefLabel}">${icon('chevron-down', 16)}</summary>
      <div><p lang="${brief.lang}">${esc(brief.text)}</p></div>
    </details>` : ''}
  </article>`;
}

export function renderPublications(
  papers,
  metadata,
  lang,
  ownerName = 'Chao Peng',
  descriptions = {},
) {
  const chinese = lang === 'zh';
  const topics = new Map(metadata.topics.map((topic) => [topic.area, topic]));
  const introductions = new Map(
    metadata.featured
      .flatMap((group) => group.publications)
      .filter((item) => typeof item === 'object')
      .map((item) => [item.bibkey, item]),
  );
  function searchText(paper) {
    const featured = introductions.get(paper.key);
    return [
      paper.title,
      paper.abstract,
      paper.misc_description,
      paper.misc_description_zh,
      descriptions[paper.key],
      featured?.introduction_en,
      featured?.introduction_zh,
      ...paper.topics.flatMap((id) => {
        const topic = topics.get(id);
        return [
          id,
          topic?.area_en,
          topic?.area_zh,
          topic?.short_en,
          topic?.short_zh,
        ];
      }),
    ]
      .filter(Boolean)
      .join(' ');
  }
  const groups = new Map();
  for (const paper of papers) {
    if (!groups.has(paper.year)) groups.set(paper.year, []);
    groups.get(paper.year).push(paper);
  }
  const allTopics = { area: '', area_en: 'All', area_zh: '全部' };
  const pills = [allTopics, ...metadata.topics]
    .map((topic) => {
      const fullName = topic['area_' + lang];
      const label = topic['short_' + lang] || fullName;
      const title = label !== fullName ? ` title="${esc(fullName)}"` : '';
      return `<button type="button" class="topic-pill" data-topic="${esc(topic.area)}" aria-pressed="${topic.area === ''}" aria-controls="publication-results"${title}>${esc(label)}</button>`;
    })
    .join('');
  const sections = [...groups]
    .map(
      ([year, entries]) =>
        `<section class="publication-year" id="year-${year}"><h2 class="publication-year-title">${year}</h2><div class="publication-list">${entries.map((paper) => catalogCard(paper, lang, ownerName, searchText(paper), descriptions)).join('')}</div></section>`,
    )
    .join('');
  return `<div class="publications-page">
    <header class="publication-header page-heading"><h1>${chinese ? '发表论文' : 'Publications'}</h1><p class="author-legend">${chinese ? '* 共同第一作者 · ✉ 通讯作者' : '* Co-first author · ✉ Corresponding author'}</p></header>
    <div class="publication-filters" role="search" aria-label="${chinese ? '筛选论文' : 'Filter publications'}">
      <div class="publication-search-field"><label for="publication-search">${chinese ? '搜索' : 'Search'}</label>
        <input id="publication-search" type="search" aria-controls="publication-results" placeholder="${chinese ? '搜索标题、摘要和主题' : 'Search titles, summaries, and topics'}">
      </div>
      <div class="publication-topics" role="group" aria-label="${chinese ? '研究主题' : 'Research topics'}">${pills}</div>
    </div>
    <p class="result-count" role="status" aria-live="polite" data-locale="${lang}"></p>
    <div id="publication-results">${sections}</div></div>`;
}

export function renderFeatured(papers, metadata, lang, research) {
  const chinese = lang === 'zh';
  const catalog = chinese ? 'publications_zh.html' : 'publications.html';
  const byKey = new Map(papers.map((paper) => [paper.key, paper]));
  const domains = research.software_testing.domains;
  const tracks = {
    SoftwareTesting: {
      sections: domains,
      sectionFor: (key) => domains.find((domain) => domain.publications.includes(key))?.id,
    },
    LLM4SE: {
      sections: research.llm_for_se.approaches,
      sectionFor: (key) => research.llm_for_se.publications[key]?.approach,
    },
  };
  let hasIntroductions = false;
  const groups = metadata.featured.map((group) => {
    const topic = metadata.topics.find((topic) => topic.area === group.area);
    if (!topic)
      throw new Error(`Unknown featured publication topic: ${group.area}`);
    const track = tracks[group.area];
    const sections = track?.sections ?? [{ id: group.area }];
    const lists = new Map(sections.map(({ id }) => [id, []]));
    const heading = track ? 'h5' : 'h4';
    for (const item of group.publications) {
      const key = typeof item === 'string' ? item : item.bibkey;
      const paper = byKey.get(key);
      if (!paper) throw new Error(`Unknown featured publication: ${key}`);
      const section = track ? track.sectionFor(key) : group.area;
      const rows = lists.get(section);
      if (!rows) throw new Error(`Missing ${group.area} research category for ${key}`);
      const intro = item['introduction_' + lang];
      const introId = `intro-${group.area}-${key}`;
      const titleLink = paperTrigger(paper, esc(paper.title), lang, {
        title: intro,
        describedBy: intro ? introId : '',
      });
      if (intro) hasIntroductions = true;
      rows.push(`<li class="featured-paper">
        <div class="featured-citation"><span class="venue-badge">${esc(paper.prefix)}</span> ${recognition(paper, lang)}
        <${heading} class="featured-title">${titleLink}</${heading}>
        ${renderResources(paper, lang)}</div>
        ${intro ? `<p class="featured-intro" id="${esc(introId)}">${esc(intro)}</p>` : ''}</li>`);
    }
    const content = sections.map((section) => {
      const rows = lists.get(section.id);
      if (!rows.length) return '';
      const list = `<ul class="featured-list">${rows.join('')}</ul>`;
      return track
        ? `<section class="featured-subgroup"><h4>${esc(section['name_' + lang])}</h4>${list}</section>`
        : list;
    }).join('');
    return content && `<section class="featured-group"><h3>${esc(topic['area_' + lang])}</h3>${content}</section>`;
  });
  const toggle = hasIntroductions
    ? `<label class="featured-summary-toggle"><input type="checkbox" aria-controls="featured-groups" checked> ${chinese ? '显示简介' : 'Show summaries'}</label>`
    : '';
  return `<section class="home-section" id="featured"><div class="section-heading"><h2>${chinese ? '代表性论文' : 'Featured publications'}</h2>
    <div class="featured-options">${toggle}<a class="text-link" href="${catalog}">${chinese ? '全部论文' : 'All publications'} ${icon('arrow-right', 16)}</a></div></div>
    <div id="featured-groups">${groups.join('')}</div></section>`;
}
