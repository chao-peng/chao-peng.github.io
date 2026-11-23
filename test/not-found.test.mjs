import assert from 'node:assert/strict';
import test from 'node:test';
import { renderNotFound } from '../src/not-found.mjs';

test('missing nested pages use the published site root for navigation and assets', () => {
  const profile = { name_en: 'Chao Peng', name_zh: '彭超' };
  for (const base of ['', '/project']) {
    for (const lang of ['en', 'zh']) {
      const html = renderNotFound(lang, profile, base);
      const current = new URL(`https://example.org${base}/publication/old-paper/`);
      const links = Array.from(html.matchAll(/(?:href|src)="([^"]+)"/g), (match) => match[1]);
      const destinations = links.filter(href => !href.startsWith('#'))
        .map(href => new URL(href, current).pathname);
      const suffix = lang === 'zh' ? '_zh' : '';
      for (const page of ['index', 'research', 'publications', 'team'])
        assert.ok(destinations.includes(`${base}/${page}${suffix}.html`));
      const other = lang === 'en' ? '404_zh.html' : '404.html';
      assert.ok(destinations.includes(`${base}/${other}`));
      assert.ok(destinations.includes(`${base}/assets/site.css`));
      assert.ok(destinations.includes(`${base}/assets/site.js`));
      assert.ok(destinations.every(path => !path.includes('old-paper')));
      assert.ok(html.includes(`class="button primary" href="${base}/index${suffix}.html"`));
    }
  }
});
