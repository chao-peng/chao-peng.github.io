# Chao Peng’s academic homepage

The generator builds English and Chinese HTML from the YAML and BibTeX records in `data/`. The site serves its fonts, photos, and most paper PDFs locally.

## Local development

Use Node.js 24. Run `npm ci` once, then `npm run dev` to build and preview the site at <http://127.0.0.1:4173/>. Content and asset edits trigger a rebuild. Restart the preview after editing generator code. Run `npm test` for the regression tests or `npm run build` to generate the standalone site in `dist/`.

## Content

- Edit `data/profile.yaml` for the profile, social links, biography, teaching, and awards. The contact email uses `base64:` followed by the Base64 encoding of its reversed comma-separated parts (for example, `org,example,name`). The browser decodes and assembles the address when the page opens.
- Replace `data/cv-chaopeng-en.pdf` to update the CV on both homepages. The legacy download URL `/cv-chaopeng-zh.pdf` also serves this English PDF.
- Add publications to `data/publications.bib`. Set `pdf` to the relative path under `static/` or a publisher's HTTPS PDF URL.
- Use `data/publications.yaml` for topic labels, featured selections, and bilingual introductions.
- Assign each paper to a testing domain, an LLM approach with one or more tasks, or the explicit exclusions in `data/research.yaml`. Cite papers as `[[bibkey]]` in each relevant narrative. Chinese paper descriptions belong in `data/research-descriptions.yaml`.
- Edit `data/team.yaml` for researchers, interns, and their publication tags. Place portraits in `static/images/`. For an email such as `name@example.org`, enter `org, example, name`.
- Add announcements to `data/news.yaml` with an ISO date, bilingual titles, and optional Markdown bodies. Link a paper by its bibliography key, for example `[TerminalWorld](paper:chu2026terminalworld)`, to show its detail card. Set `pinned: true` to keep an announcement first. An optional unique `slug` gives an extended announcement a custom URL.
- Edit `data/service.yaml` for committee, reviewing, and organising roles.

## GitHub Pages

The workflow in `.github/workflows/pages.yml` runs `npm ci`, `npm test`, and `npm run build` on pull requests targeting `main` and on pushes to `main`. Successful builds on `main` deploy `dist/` to GitHub Pages. To redeploy the current version, run **Deploy academic homepage** from the Actions tab on `main`. The repository’s Pages publishing source is **GitHub Actions**.

The build preserves the original publication PDF URLs listed in `data/legacy-publication-pdfs.yaml`. New paper versions can have their own filenames. Retired HTML pages return the custom 404 page, with links to the homepage and sections of the new site. The Pages workflow supplies the site’s base path so that these links also work from deeply nested missing URLs. For a manual build hosted under a subdirectory, run `PAGES_BASE_PATH=/repository-name npm run build`.
