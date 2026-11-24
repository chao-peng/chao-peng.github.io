import { email, esc, icon, markdown } from './shared.mjs';
import { renderFeatured } from './publications.mjs';
import { renderNewsFeed } from './team-news.mjs';

const socials = {
  google_scholar: ['Google Scholar', 'scholar'],
  github: ['GitHub', 'github'],
  dblp: ['DBLP', 'dblp'],
  linkedin: ['LinkedIn', 'linkedin'],
  twitter: ['X', 'x'],
};

function hero(profile, lang, researchUrl) {
  const en = lang === 'en';
  const name = profile['name_' + lang];
  const words = name.split(/\s+/);
  const styledName =
    en && words.length > 1
      ? esc(words.slice(0, -1).join(' ')) +
        ' <em>' +
        esc(words.at(-1)) +
        '</em>'
      : esc(name);
  const links = Object.entries(socials)
    .filter(([key]) => profile.social[key])
    .map(
      ([key, [name, symbol]]) =>
        `<a href="${esc(profile.social[key])}">${icon(symbol, 16)} ${name}</a>`,
    )
    .join('');
  return `<section class="hero" id="profile" aria-labelledby="profile-name">
    <div class="hero-pattern" aria-hidden="true"></div>
    <div class="wrap hero-grid"><div class="hero-copy">
      <div class="hero-identity">
        <p class="field-label"><span aria-hidden="true"></span>${esc(profile['field_' + lang])}</p>
        <h1 id="profile-name">${styledName}</h1>
        <p class="hero-role">${esc(profile['title_' + lang])}<span class="role-dot" aria-hidden="true">·</span>${esc(profile['affiliation_' + lang])}</p>
      </div>
      <p class="hero-summary">${esc(profile['summary_' + lang])}</p>
      <div class="hero-actions"><a class="button primary" href="${researchUrl}">${en ? 'Explore research' : '探索研究'} ${icon('arrow-right', 16)}</a>
      ${email(profile.email, en ? 'Email me' : '联系我')}
      <a class="button secondary" href="cv-chaopeng-en.pdf" type="application/pdf" hreflang="en" aria-label="${en ? 'CV (English PDF)' : '英文简历（PDF）'}">${icon('file-text', 16)} ${en ? 'CV' : '英文简历'}</a></div>
      <div class="socials" role="group" aria-label="${en ? 'Academic and social profiles' : '学术与社交主页'}">${links}</div>
    </div><figure class="portrait"><div class="portrait-tape" aria-hidden="true"></div><img src="${esc(profile.photo)}" width="250" height="250" fetchpriority="high" alt="${esc(en ? 'Portrait of ' + name : name + '的照片')}">
    <figcaption><span lang="zh">${esc(profile.name_zh)}</span><span lang="en">${esc(profile.name_en)}</span></figcaption></figure></div>
  </section>`;
}

function focusPanel(research, topics, lang, researchUrl) {
  const en = lang === 'en';
  const tracks = [
    ['llm_for_se', 'llm-for-se', 'LLM4SE', 'network'],
    ['software_testing', 'software-testing', 'SoftwareTesting', 'layers'],
  ];
  const rows = tracks
    .map(([key, anchor, area, symbol]) => {
      const topic = topics.find((record) => record.area === area);
      return `<a class="focus-item" href="${researchUrl}#${anchor}"><span class="focus-icon">${icon(symbol, 21)}</span><div><h3>${esc(topic['area_' + lang])}</h3><p>${esc(research[key]['summary_' + lang])}</p></div>${icon('arrow-up-right', 16)}</a>`;
    })
    .join('');
  return `<aside class="focus-panel" aria-labelledby="focus-title"><div class="panel-heading"><span class="section-rule" aria-hidden="true"></span><h2 id="focus-title">${en ? 'Research focus' : '研究方向'}</h2></div>${rows}</aside>`;
}

function serviceList(items = []) {
  return items
    .map((item) => {
      const name = item.url
        ? `<a href="${esc(item.url)}">${esc(item.name)}</a>`
        : esc(item.name);
      const years = (item.years || []).map(({ year, url }) =>
        url ? `<a href="${esc(url)}">${esc(year)}</a>` : esc(year),
      );
      return `<span class="service-item">${name}${years.length ? ' (' + years.join(', ') + ')' : ''}</span>`;
    })
    .join('<span class="service-separator" aria-hidden="true"> · </span>');
}

function serviceSection(service, lang) {
  const en = lang === 'en';
  const rows = service.service_table
    .map((role) => {
      const detail = role.groups
        ? role.groups
            .map(
              (group) =>
                `<div><strong>${esc((!en && group.subrole_zh) || group.subrole)}</strong><span class="subrole-items">${serviceList(group.items)}</span></div>`,
            )
            .join('')
        : serviceList(role.items);
      return `<tr><th scope="row">${esc(role['role_' + lang])}</th><td>${detail}</td></tr>`;
    })
    .join('');
  return `<section class="home-section" id="service"><div class="section-heading"><h2>${en ? 'Academic service' : '学术服务'}</h2></div>
    <table class="service-table" aria-label="${en ? 'Academic service' : '学术服务'}"><thead><tr><th scope="col">${en ? 'Role' : '角色'}</th><th scope="col">${en ? 'Venues and years' : '会议、期刊与年份'}</th></tr></thead><tbody>${rows}</tbody></table></section>`;
}

function teachingSection(profile, lang) {
  const en = lang === 'en';
  const months = [
    'Jan',
    'Feb',
    'Mar',
    'Apr',
    'May',
    'Jun',
    'Jul',
    'Aug',
    'Sep',
    'Oct',
    'Nov',
    'Dec',
  ];
  function period(value) {
    if (en) return esc(value);
    return esc(
      value
        .replace(/([A-Z][a-z]{2}) (\d{4})/g, (all, m, y) =>
          months.includes(m) ? y + '年' + (months.indexOf(m) + 1) + '月' : all,
        )
        .replaceAll(' - ', '至')
        .replaceAll('Present', '今')
        .replaceAll(', ', '、'),
    );
  }
  return `<section class="home-section" id="teaching"><div class="section-heading"><h2>${en ? 'Teaching' : '教学经历'}</h2></div>
    <ul class="teaching-list">${profile.teaching.map((item) => `<li><div><h3>${esc(item['role_' + lang])}</h3><p>${esc(item['institution_' + lang])}</p></div><span>${period(item.period)}</span></li>`).join('')}</ul></section>`;
}

function awardsSection(awards, lang) {
  return `<section class="home-section" id="awards"><div class="section-heading"><h2>${lang === 'en' ? 'Awards' : '荣誉与奖项'}</h2></div>
    <div class="awards-grid">${[
      ['honours', 'Honours', '荣誉'],
      ['scholarships', 'Scholarships', '奖学金'],
    ]
      .map(
        ([key, en, zh]) =>
          `<div><h3>${lang === 'en' ? en : zh}</h3><ul>${awards[key].map((item) => `<li>${esc(item['title_' + lang])}</li>`).join('')}</ul></div>`,
      )
      .join('')}</div></section>`;
}

export function renderHome(
  { profile, research, papers, publications, news, service },
  lang,
) {
  const en = lang === 'en';
  const researchUrl = en ? 'research.html' : 'research_zh.html';
  return (
    hero(profile, lang, researchUrl) +
    `<div class="wrap home-content">
    <div class="overview-grid">${renderNewsFeed(news, lang)}
      <div class="overview-side">${focusPanel(research, publications.topics, lang, researchUrl)}
        <a class="bio-link" href="#about">${icon('user', 17)}${en ? 'About me' : '关于我'} ${icon('arrow-right', 15)}</a>
      </div></div>
    <section class="home-section" id="about"><div class="section-heading"><h2>${en ? 'About me' : '关于我'}</h2></div>
      <div class="bio-prose">${markdown(profile['bio_' + lang])}</div></section>
    ${renderFeatured(papers, publications, lang, research)}${serviceSection(service, lang)}${teachingSection(profile, lang)}${awardsSection(profile.awards, lang)}
  </div>`
  );
}
