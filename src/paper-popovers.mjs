import { esc } from './shared.mjs';
import { renderAuthors, renderResources } from './publications.mjs';

export function renderPaperPopovers(papers, lang, descriptions, { prefix = '', labels } = {}) {
  if (!papers.length) return '';
  const chinese = lang === 'zh';
  const templates = papers.map((paper) => {
    const award = chinese ? paper.award_zh || paper.award : paper.award;
    const translation = chinese && (descriptions[paper.key] || paper.misc_description_zh);
    return `<template id="citation-${esc(paper.key)}">
      <button type="button" class="citation-close" aria-label="${chinese ? '关闭' : 'Close'}">×</button>
      <span class="citation-prefix">${esc(labels?.get(paper.key) ?? paper.prefix)}</span>
      <h3 id="citation-title">${esc(paper.title)}</h3>
      <p class="citation-description" lang="${translation ? 'zh' : 'en'}">${esc(translation || paper.misc_description)}</p>
      <p class="citation-authors">${renderAuthors(paper, lang)}</p>
      <p class="citation-venue">${esc(paper.venue)} · ${paper.year}</p>
      ${award ? `<p class="citation-award">${esc(award)}</p>` : ''}
      ${renderResources(paper, lang, prefix)}
    </template>`;
  }).join('');
  return `<div class="citation-popover" id="citation-popover" role="dialog" aria-labelledby="citation-title" hidden></div>${templates}`;
}
