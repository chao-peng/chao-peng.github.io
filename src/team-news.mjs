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
  const checked = new Set();
  for (const { key } of groups) {
    for (const member of team[key] ?? []) {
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
  const photo = existingFile(assetRoot, member.photo) && member.photo;
  const alt = photo
    ? lang === 'en'
      ? `Portrait of ${name}`
      : `${name}的照片`
    : '';
  return `<div class="member-avatar"><img src="${esc(photo || 'images/default-avatar.svg')}" loading="lazy" width="72" height="72" alt="${esc(alt)}"></div>`;
}

function memberCard(member, byKey, lang, assetRoot, labels) {
  const en = lang === 'en';
  const name = field(member, 'name', lang);
  const role = field(member, 'job_title', lang);
  const affiliation = field(member, 'affiliation', lang);
  const position = [role, affiliation].filter(Boolean).join(en ? ', ' : '，');
  const education = field(member, 'education', lang);
  const papers = (member.publications ?? [])
    .map((key) => {
      const paper = byKey.get(key);
      const label = labels.get(key);
      return paperTrigger(paper, esc(label), lang, {
        className: 'pub-tag',
        title: paper.title,
        ariaLabel: `${label} · ${paper.title}`,
      });
    })
    .join('');
  const links = [
    member.homepage &&
      `<a href="${esc(member.homepage)}">${en ? 'Homepage' : '个人主页'} ${icon('arrow-up-right', 14)}</a>`,
    member.email && email(member.email, en ? 'Email' : '电子邮件'),
  ]
    .filter(Boolean)
    .join('');
  return `<article class="member-card">
    <div class="member-summary">
      ${avatar(member, name, assetRoot, lang)}
      <div class="member-identity">
        <h3>${esc(name)}</h3>
        ${position ? `<p class="member-affiliation"><span class="member-affiliation-label" lang="en">Now:</span> ${esc(position)}</p>` : ''}
      </div>
    </div>
    ${education ? `<p class="member-education">${esc(education)}</p>` : ''}
    ${links ? `<div class="member-links">${links}</div>` : ''}
    ${papers ? `<div class="member-publications" role="group" aria-label="${en ? 'Co-authored publications' : '合著论文'}">${papers}</div>` : ''}
  </article>`;
}

export function renderTeam(team, papers, lang, assetRoot, labels = citationLabels(papers)) {
  const byKey = new Map(papers.map((paper) => [paper.key, paper]));
  const intro = field(team, 'intro', lang);
  return `<header class="page-heading">
    <h1>${lang === 'en' ? 'Team' : '研究团队'}</h1>
    ${intro ? markdown(intro) : ''}
  </header>
  ${groups
    .map(
      (
        group,
      ) => `<section class="team-section" id="${group.id}" aria-labelledby="${group.id}-heading">
    <div class="section-heading"><h2 id="${group.id}-heading">${group[lang]}</h2></div>
    <div class="team-grid">${(team[group.key] ?? []).map((member) => memberCard(member, byKey, lang, assetRoot, labels)).join('')}</div>
  </section>`,
    )
    .join('')}`;
}

export function prepareNews(news) {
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
      return {
        ...item,
        date,
        slug,
        hasBody: Boolean(item.content_en?.trim() || item.content_zh?.trim()),
      };
    })
    .sort(
      (a, b) =>
        Number(Boolean(b.pinned)) - Number(Boolean(a.pinned)) ||
        b.date.localeCompare(a.date),
    );
}

export function newsFile(item, lang) {
  return `news/${item.slug}${lang === 'zh' ? '_zh' : ''}.html`;
}

const dates = Object.fromEntries(
  ['en', 'zh'].map((lang) => [
    lang,
    new Intl.DateTimeFormat(lang === 'en' ? 'en-US' : 'zh-CN', {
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
  const details = en ? 'Read announcement' : '阅读完整动态';
  const permalink = `<a class="news-permalink" aria-describedby="news-title-${item.slug}" href="${esc(newsFile(item, lang))}">${details} ${icon('arrow-up-right', 14)}</a>`;
  return `<li class="news-item">${newsDate(item, lang)}
    <div class="news-copy">
      <div class="news-title">
        ${item.pinned ? `<span class="pinned-badge">${en ? 'Pinned' : '置顶'}</span> ` : ''}<span id="news-title-${item.slug}">${inline(title, options)}</span>
        ${item.hasBody ? `<button class="news-expand" type="button" data-news-expand aria-expanded="false" aria-controls="${control}" aria-describedby="news-title-${item.slug}" aria-label="${en ? 'Show details' : '展开详情'}" title="${en ? 'Show details' : '展开详情'}" hidden>${icon('chevron-down', 16)}</button><noscript>${permalink}</noscript>` : ''}
      </div>
      ${item.hasBody ? `<div class="news-body" id="${control}" hidden>${markdown(content, options)}${permalink}</div>` : ''}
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

export function renderNewsArticle(item, lang) {
  const en = lang === 'en';
  const options = { prefix: '../', citationLang: lang };
  return `<article class="news-article">
    <a class="back-link" href="../index${en ? '' : '_zh'}.html#news">${icon('arrow-left', 16)} ${en ? 'Back to news' : '返回首页动态'}</a>
    <header>${newsDate(item, lang)}<h1>${inline(field(item, 'title', lang), options)}</h1></header>
    <div class="article-body">${markdown(field(item, 'content', lang), options)}</div>
  </article>`;
}
