import { statSync } from 'node:fs';
import { join } from 'node:path';
import { citationLabels } from './publications.mjs';
import { email, esc, icon, inline, isExternalPdf, markdown, paperTrigger } from './shared.mjs';

const groups = [
  {
    key: 'full_time_researchers',
    id: 'full-time',
    en: 'Full-time Researchers',
    zh: '全职研究员',
  },
  {
    key: 'research_interns',
    id: 'interns',
    en: 'Research Interns',
    zh: '研究实习生',
  },
];

function field(record, key, lang) {
  return (
    record[`${key}_${lang}`] ||
    record[`${key}_${lang === 'en' ? 'zh' : 'en'}`] ||
    ''
  );
}

function existingFile(root, path) {
  return (
    path && statSync(join(root, path), { throwIfNoEntry: false })?.isFile()
  );
}

export function validateTeam(team, papers, assetRoot) {
  const byKey = new Map(papers.map((paper) => [paper.key, paper]));
  for (const [key, names] of Object.entries(team.paper_short_names ?? {})) {
    if (!byKey.has(key))
      throw new Error(`team.yaml: unknown publication "${key}" in paper_short_names`);
    const entries = Object.entries(names ?? {});
    if (!entries.length || entries.some(([lang, name]) =>
      !['en', 'zh'].includes(lang) || typeof name !== 'string'))
      throw new Error(`team.yaml: expected en or zh text for paper_short_names.${key}`);
  }
  const checked = new Set();
  for (const { key } of groups) {
    for (const member of team[key] ?? []) {
      for (const workKey of ['work_en', 'work_zh']) {
        if (member[workKey] != null && typeof member[workKey] !== 'string') {
          throw new Error(`${member.name_en}: expected ${workKey} to be text in team.yaml`);
        }
      }
      for (const paperKey of member.publications ?? []) {
        if (checked.has(paperKey)) continue;
        const paper = byKey.get(paperKey);
        if (!paper)
          throw new Error(
            `${member.name_en}: unknown publication "${paperKey}" in team.yaml`,
          );
        if (!paper.pdf && !paper.url) {
          throw new Error(`${member.name_en}: missing PDF or paper URL for "${paperKey}"`);
        }
        if (paper.pdf && !isExternalPdf(paper.pdf) && !existingFile(assetRoot, paper.pdf)) {
          throw new Error(
            `${member.name_en}: missing PDF for "${paperKey}" (${paper.pdf})`,
          );
        }
        checked.add(paperKey);
      }
    }
  }
}

function avatar(member, name, assetRoot, lang) {
  if (existingFile(assetRoot, member.photo)) {
    const alt = lang === 'en' ? `Portrait of ${name}` : `${name}的照片`;
    return `<img class="member-portrait" src="${esc(member.photo)}" loading="lazy" width="116" height="116" alt="${esc(alt)}">`;
  }
  const parts = name.trim().split(/\s+/);
  const initials = parts.length > 1 ? parts[0][0] + parts.at(-1)[0] : name.slice(0, 1);
  return `<span class="member-portrait" aria-hidden="true">${esc(initials.toUpperCase())}</span>`;
}

function memberWork(member, lang) {
  const other = lang === 'en' ? 'zh' : 'en';
  const source = member[`work_${lang}`]?.trim() ? lang : other;
  const work = member[`work_${source}`]?.trim();
  if (!work) return '';
  return `<div class="member-work">
    <h4>${lang === 'en' ? 'At the lab' : '在组期间'}</h4>
    <p lang="${source === 'en' ? 'en-GB' : 'zh-CN'}">${inline(work, { citationLang: lang })}</p>
  </div>`;
}

const venueOrder = ['ICSE', 'FSE', 'ASE', 'EMNLP', 'ACL', 'NeurIPS', 'SIGIR', 'Survey', 'Tech Report', 'arXiv'];
const shortTracks = {
  'Industry Track': 'Industry',
  'Industry Showcase': 'Industry',
  'Short Paper': 'Short',
};

function teamPaper(paper, label, shortName) {
  // Keep the complete citation for assistive technology and the paper popover.
  const parts = label.match(/^(.+)'(\d{2})([a-z]*)(?: (.+))?$/);
  const matched = parts && parts[2] === String(paper.year).slice(-2);
  const venue = matched ? parts[1] : label;
  const rank = venueOrder.indexOf(venue);
  return {
    paper, label, shortName, venue,
    suffix: matched && parts[3],
    track: matched && parts[4],
    rank: rank < 0 ? venueOrder.length : rank,
  };
}

function paperLink({ paper, label, shortName, venue, suffix, track }, lang, compact) {
  let text;
  if (compact) {
    const detail = track ? `${venue} ${shortTracks[track] ?? track}` : venue;
    text = `<span${shortName ? '' : ' lang="en"'}>${esc(shortName || paper.title)}</span> <small>${esc(detail)}</small>`;
  } else {
    const citation = esc(venue) + (suffix ? `<sup>${suffix}</sup>` : '') +
      (track ? ` <span class="member-track">${esc(track)}</span>` : '');
    text = `<span>${citation}</span><span class="member-paper-title" lang="en">${esc(paper.title)}</span>`;
  }
  return paperTrigger(paper, text, lang, {
    className: 'pub-tag',
    title: paper.title,
    ariaLabel: [compact && shortName, label, paper.title].filter(Boolean).join(' · '),
  });
}

function memberPublications(keys, byKey, lang) {
  if (!keys?.length) return '';
  const compact = keys.length > 2;
  const byYear = Map.groupBy(keys.map((key) => byKey.get(key)), ({ paper }) => paper.year);
  const rows = [...byYear].sort(([a], [b]) => b - a).map(([year, group]) => {
    const links = group
      .sort((a, b) => (compact && a.rank - b.rank) || a.label.localeCompare(b.label, 'en'))
      .map((entry) => paperLink(entry, lang, compact));
    return `<div class="member-year">
      <dt>${esc(year)}</dt>
      <dd>${links.join('')}</dd>
    </div>`;
  });
  const heading = lang === 'en'
    ? `${keys.length} joint ${keys.length === 1 ? 'paper' : 'papers'}`
    : `合著论文 ${keys.length} 篇`;
  return `<div class="member-publications">
    <h4>${heading}</h4>
    <dl${compact ? ' class="member-short-list"' : ''}>${rows.join('')}</dl>
  </div>`;
}

function memberPosition(role, affiliation, lang) {
  if (!role && !affiliation) return '';
  const en = lang === 'en';
  const prefix = en ? 'Now' : role ? '现为' : '现就职于';
  const position = en
    ? [role, affiliation && `at ${affiliation}`].filter(Boolean).join(' ')
    : affiliation + role;
  return `<p class="member-position"><span>${prefix}</span>${en ? ' ' : ''}${esc(position)}</p>`;
}

function memberCard(member, byKey, lang, assetRoot) {
  const en = lang === 'en';
  const name = field(member, 'name', lang);
  const role = field(member, 'job_title', lang);
  const affiliation = field(member, 'affiliation', lang);
  const education = field(member, 'education', lang);
  const repeated = role && affiliation && education ===
    (en ? `${affiliation} (${role})` : `${affiliation}（${role}）`);
  const homepage = en ? `${name}’s homepage` : `${name}的个人主页`;
  const nameLink = member.homepage
    ? `<a href="${esc(member.homepage)}" title="${esc(homepage)}" aria-label="${esc(homepage)}">${esc(name)} ${icon('arrow-up-right', 18)}</a>`
    : esc(name);
  const work = memberWork(member, lang);
  const papers = memberPublications(member.publications, byKey, lang);
  return `<article class="member-card" id="${member.anchor}" tabindex="-1">
    <div class="member-profile">
      ${avatar(member, name, assetRoot, lang)}
      <div class="member-identity">
        <h3>${nameLink}</h3>
        ${memberPosition(role, affiliation, lang)}
        ${education && !repeated ? `<p class="member-education">${icon('scholar', 16)} ${esc(education)}</p>` : ''}
        ${member.email ? email(member.email, en ? 'Email' : '电子邮件') : ''}
      </div>
    </div>
    ${work || papers ? `<div class="member-research">${work}${papers}</div>` : ''}
  </article>`;
}

export function renderTeam(team, papers, lang, assetRoot, labels = citationLabels(papers)) {
  const byKey = new Map(papers.map((paper) => [
    paper.key,
    teamPaper(paper, labels.get(paper.key), team.paper_short_names?.[paper.key]?.[lang]?.trim()),
  ]));
  const intro = field(team, 'intro', lang);
  const sections = groups.map((group) => ({
    ...group,
    members: (team[group.key] ?? []).map((member, index) => ({
      ...member, anchor: `member-${group.id}-${index + 1}`,
    })),
  }));
  const jumps = sections.map(({ id, members, ...group }) => {
    const label = lang === 'en' ? (id === 'interns' ? 'interns' : 'researchers') : `位${group.zh}`;
    return `<a class="team-${id}" href="#${id}">${members.length} ${label} ${icon('arrow-up-right', 15)}</a>`;
  });
  return `<header class="team-heading">
    <div><h1>${lang === 'en' ? 'Team' : '研究团队'}</h1>
      ${intro ? markdown(intro) : ''}
    </div>
    <nav aria-label="${lang === 'en' ? 'Team groups' : '成员分组'}">${jumps.join('')}</nav>
  </header>
  ${sections.map(({ id, members, ...group }) => `<section class="team-section team-${id}" id="${id}" aria-labelledby="${id}-heading">
    <h2 id="${id}-heading">${group[lang]}</h2>
    ${members.map((member) => memberCard(member, byKey, lang, assetRoot)).join('')}
  </section>`).join('')}`;
}

export function prepareNews(news, articles = new Map()) {
  const used = new Set();
  return news
    .map((item) => {
      const date = String(item.date);
      if (
        !/^\d{4}-\d{2}-\d{2}$/.test(date) ||
        !Number.isFinite(Date.parse(date))
      ) {
        throw new Error(`Invalid news date "${date}"`);
      }
      let slug = item.slug || date;
      if (!/^[\w-]+$/.test(slug))
        throw new Error(`Invalid news slug "${slug}"`);
      if (item.slug && used.has(slug))
        throw new Error(`Duplicate news slug "${slug}"`);
      for (let suffix = 2; used.has(slug); suffix += 1)
        slug = `${date}-${suffix}`;
      used.add(slug);
      const articleVersions = articles.get(item.article);
      if (item.article !== undefined && !articleVersions)
        throw new Error(`Unknown article "${item.article}" for news item "${slug}"`);
      return {
        ...item,
        date,
        slug,
        articleVersions,
        hasBody: Boolean(item.content_en?.trim() || item.content_zh?.trim()),
      };
    })
    .sort(
      (a, b) =>
        Number(Boolean(b.pinned)) - Number(Boolean(a.pinned)) ||
        b.date.localeCompare(a.date),
    );
}

const dates = Object.fromEntries(
  ['en', 'zh'].map((lang) => [
    lang,
    new Intl.DateTimeFormat(lang === 'en' ? 'en-GB' : 'zh-CN', {
      year: 'numeric',
      month: 'short',
      day: 'numeric',
      timeZone: 'UTC',
    }),
  ]),
);

function newsDate(item, lang) {
  return `<time class="news-date" datetime="${esc(item.date)}">${dates[lang].format(new Date(`${item.date}T00:00:00Z`))}</time>`;
}

function newsItem(item, lang) {
  const en = lang === 'en';
  const options = { citationLang: lang };
  const title = field(item, 'title', lang);
  const content = field(item, 'content', lang);
  const control = `news-content-${item.slug}`;
  const versions = item.articleVersions;
  const article = versions && (versions[lang] ?? versions.en ?? versions.zh);
  const readMore = article ? `<a class="news-read-more" href="${esc(article.file)}" hreflang="${article.lang}" target="_blank" rel="noopener noreferrer" aria-describedby="news-title-${item.slug}">${en ? 'Read more' : '阅读全文'} ${icon('arrow-up-right', 14)}</a>` : '';
  return `<li class="news-item">${newsDate(item, lang)}
    <div class="news-copy">
      <div class="news-title">
        ${item.pinned ? `<span class="pinned-badge">${en ? 'Pinned' : '置顶'}</span> ` : ''}<span id="news-title-${item.slug}">${inline(title, options)}</span>
        ${item.hasBody ? `<button class="news-expand" type="button" data-news-expand aria-expanded="false" aria-controls="${control}" aria-describedby="news-title-${item.slug}" aria-label="${en ? 'Show details' : '展开详情'}" title="${en ? 'Show details' : '展开详情'}" hidden>${icon('chevron-down', 16)}</button>` : ''}
        ${readMore}
      </div>
      ${item.hasBody ? `<div class="news-body" id="${control}">${markdown(content, options)}</div>` : ''}
    </div>
  </li>`;
}

export function renderNewsFeed(items, lang) {
  const en = lang === 'en';
  const pageSize = 10;
  const pager = items.length > pageSize
    ? `<nav class="news-pagination" aria-label="${en ? 'News pages' : '动态分页'}" hidden>
        <span class="news-page-status" role="status" aria-live="polite"></span>
        <button type="button" data-news-prev aria-label="${en ? 'Previous page' : '上一页'}" aria-controls="news-items" disabled>${icon('chevron-left', 16)}</button>
        <button type="button" data-news-next aria-label="${en ? 'Next page' : '下一页'}" aria-controls="news-items">${icon('chevron-right', 16)}</button>
      </nav>`
    : '';
  return `<section class="news-section" id="news" data-news-feed data-page-size="${pageSize}" data-lang="${lang}" aria-labelledby="news-heading">
    <header class="news-header"><div class="section-heading">${icon('broadcast', 23)}<h2 id="news-heading">${en ? 'News &amp; updates' : '动态与消息'}</h2></div>${pager}</header>
    <ol class="news-list" id="news-items">${items.map((item) => newsItem(item, lang)).join('')}</ol>
  </section>`;
}
