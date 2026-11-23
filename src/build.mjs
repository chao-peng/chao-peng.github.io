import {
  cpSync,
  copyFileSync,
  existsSync,
  mkdirSync,
  mkdtempSync,
  readFileSync,
  renameSync,
  rmSync,
  statSync,
  writeFileSync,
} from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { parse } from 'yaml';
import { isExternalPdf, registerPaperLinks } from './shared.mjs';
import { citationLabels, parseBibliography, renderPublications } from './publications.mjs';
import { renderResearch, validateResearch } from './research.mjs';
import {
  newsFile,
  prepareNews,
  renderNewsArticle,
  renderTeam,
  validateTeam,
} from './team-news.mjs';
import { renderHome } from './home.mjs';
import { pageFile, renderPage } from './layout.mjs';
import { renderPaperPopovers } from './paper-popovers.mjs';
import { copyLegacyPaperPdfs } from './legacy-pdfs.mjs';
import { renderNotFound } from './not-found.mjs';

export const root = fileURLToPath(new URL('../', import.meta.url));
const read = (file) => readFileSync(path.join(root, file), 'utf8');
const data = (name) => parse(read('data/' + name + '.yaml'));
const assets = path.join(root, 'static');

export function build() {
  const start = performance.now();
  const profile = data('profile'),
    publications = data('publications'),
    research = data('research');
  const team = data('team'),
    service = data('service'),
    descriptions = data('research-descriptions');
  const news = prepareNews(data('news')),
    papers = parseBibliography(read('data/publications.bib'));
  validateResearch(research, papers);
  validateTeam(team, papers, assets);
  for (const file of [
    profile.photo,
    ...papers.map((paper) => paper.pdf).filter((pdf) => pdf && !isExternalPdf(pdf)),
  ]) {
    if (!statSync(path.join(assets, file), { throwIfNoEntry: false })?.isFile())
      throw new Error('Missing asset: ' + file);
  }
  registerPaperLinks(papers);
  const papersByKey = new Map(papers.map((paper) => [paper.key, paper]));
  const teamLabels = citationLabels(papers);
  const pages = new Map();
  for (const lang of ['en', 'zh']) {
    const en = lang === 'en';
    const other = en ? 'zh' : 'en';
    pages.set(
      pageFile('404', lang),
      renderNotFound(lang, profile, process.env.PAGES_BASE_PATH),
    );
    function withPaperCards(body, options) {
      const keys = new Set(
        Array.from(body.matchAll(/data-citation="([^"]+)"/g), (match) => match[1]),
      );
      const cited = Array.from(keys, (key) => {
        const paper = papersByKey.get(key);
        if (!paper) throw new Error(`Unknown paper citation: ${key}`);
        return paper;
      });
      return body + renderPaperPopovers(cited, lang, descriptions, options);
    }
    function add(page, title, body, scripts = [], sections = []) {
      pages.set(
        pageFile(page, lang),
        renderPage({
          page,
          title,
          body,
          lang,
          profile,
          alternate: pageFile(page, other),
          scripts,
          sections,
        }),
      );
    }
    add(
      'index',
      '',
      withPaperCards(
        renderHome({ profile, publications, research, news, papers, service }, lang),
      ),
      ['news', 'publications'],
    );
    add(
      'research',
      en ? 'Research Overview' : '研究概览',
      renderResearch(research, papers, lang, descriptions),
      [],
      [
        ['software-testing', 'Software Testing', '软件测试'],
        ['llm-for-se', 'LLMs for Software Engineering', '大语言模型与软件工程'],
      ],
    );
    add(
      'publications',
      en ? 'Publications' : '发表论文',
      renderPublications(
        papers,
        publications,
        lang,
        profile.name_en,
        descriptions,
      ),
      ['publications'],
      [...new Set(papers.map((paper) => paper.year))].map((year) => [
        'year-' + year,
        year,
        year,
      ]),
    );
    add(
      'team',
      en ? 'Team' : '研究团队',
      withPaperCards(renderTeam(team, papers, lang, assets, teamLabels), { labels: teamLabels }),
      ['team'],
      [
        ['full-time', 'Full-time researchers', '全职研究员'],
        ['interns', 'Research interns', '研究实习生'],
      ],
    );
    for (const item of news.filter((item) => item.hasBody)) {
      const title = (item['title_' + lang] || item['title_' + other])
        .replace(/\[([^\]]+)\]\([^)]*\)/g, '$1')
        .replace(/\*/g, '');
      pages.set(
        newsFile(item, lang),
        renderPage({
          page: 'article',
          title,
          body: withPaperCards(renderNewsArticle(item, lang), { prefix: '../' }),
          lang,
          profile,
          alternate: path.basename(newsFile(item, other)),
          prefix: '../',
        }),
      );
    }
  }

  const staging = mkdtempSync(path.join(root, '.dist-'));
  const output = path.join(root, 'dist');
  const bundle = path.join(staging, 'bundle');
  const previous = path.join(staging, 'previous');
  try {
    cpSync(assets, bundle, { recursive: true });
    copyLegacyPaperPdfs(bundle, data('legacy-publication-pdfs'));
    const cv = path.join(root, 'data', 'cv-chaopeng-en.pdf');
    for (const filename of ['cv-chaopeng-en.pdf', 'cv-chaopeng-zh.pdf']) {
      copyFileSync(cv, path.join(bundle, filename));
    }
    mkdirSync(path.join(bundle, 'assets', 'fonts'), { recursive: true });
    for (const name of [
      'site.css',
      'site.js',
      'news-client.js',
      'team-client.js',
      'paper-popovers-client.js',
      'publications-client.js',
      'favicon.svg',
      'contours.svg',
    ]) {
      copyFileSync(
        path.join(root, 'src', name),
        path.join(bundle, 'assets', name),
      );
    }
    for (const [pkg, files] of [
      [
        '@fontsource/instrument-serif',
        [
          'instrument-serif-latin-400-normal.woff2',
          'instrument-serif-latin-400-italic.woff2',
        ],
      ],
      ['@fontsource-variable/dm-sans', ['dm-sans-latin-wght-normal.woff2']],
    ]) {
      const source = path.join(root, 'node_modules', pkg);
      for (const file of files)
        copyFileSync(
          path.join(source, 'files', file),
          path.join(bundle, 'assets/fonts', file),
        );
      copyFileSync(
        path.join(source, 'LICENSE'),
        path.join(
          bundle,
          'assets/fonts',
          pkg.split('/').pop() + '-LICENSE.txt',
        ),
      );
    }
    mkdirSync(path.join(bundle, 'news'));
    for (const [file, html] of pages)
      writeFileSync(path.join(bundle, file), html);
    writeFileSync(path.join(bundle, '.nojekyll'), '');
    if (existsSync(output)) renameSync(output, previous);
    try {
      renameSync(bundle, output);
    } catch (error) {
      if (existsSync(previous)) renameSync(previous, output);
      throw error;
    }
  } finally {
    rmSync(staging, { recursive: true, force: true });
  }
  console.log(
    `Built ${pages.size} pages from ${papers.length} publications and ${news.length} announcements in ${((performance.now() - start) / 1000).toFixed(2)}s.`,
  );
}

if (
  process.argv[1] &&
  path.resolve(process.argv[1]) === fileURLToPath(import.meta.url)
)
  build();
