# Chao Peng’s academic homepage

The generator builds English and Chinese HTML from the YAML and BibTeX records in `data/` and Markdown articles in `articles/`. The site serves its fonts, photos, and most paper PDFs locally.

## Local development

Use Node.js 24. Run `npm ci` once, then `npm run dev` to build and preview the site at <http://127.0.0.1:4173/>. Content and asset edits trigger a rebuild. Restart the preview after editing generator code. Run `npm test` for the regression tests or `npm run build` to generate the standalone site in `dist/`.

## Content

- Edit `data/profile.yaml` for the profile, social links, biography, teaching, and awards. The contact email uses `base64:` followed by the Base64 encoding of its reversed comma-separated parts (for example, `org,example,name`). The browser decodes and assembles the address when the page opens.
- Replace `data/cv-chaopeng-en.pdf` to update the CV on both homepages. The legacy download URL `/cv-chaopeng-zh.pdf` also serves this English PDF.
- Add publications to `data/publications.bib`. Set `pdf` to the relative path under `static/` or a publisher's HTTPS PDF URL.
- Use `data/publications.yaml` for topic labels, featured selections, and bilingual introductions.
- Assign each paper to a testing domain, an LLM approach with one or more tasks, or the explicit exclusions in `data/research.yaml`. Cite papers as `[[bibkey]]` in each relevant narrative. Chinese paper descriptions belong in `data/research-descriptions.yaml`.
- Edit `data/team.yaml` for researchers, interns, and their publication tags. Place portraits in `static/images/`. For an email such as `name@example.org`, enter `org, example, name`.
- Add announcements to `data/news.yaml` with an ISO date, bilingual titles, and optional Markdown bodies. Link a paper by its bibliography key, for example `[TerminalWorld](paper:chu2026terminalworld)`, to show its detail card. Set `pinned: true` to keep an announcement first. The optional body expands on the homepage. Set `article: field-notes` to show a separate Read more link beside the title.
- Edit `data/service.yaml` for committee, reviewing, and organising roles.

## Describing a team member’s work

In `data/team.yaml`, use `job_title_*` and `affiliation_*` for the member’s current position. The optional `work_en` and `work_zh` fields describe what they did at the lab. This example shows both fields for a fictional member.

```yaml
    work_en: "Built a tool that replays user interactions to reproduce app crashes."
    work_zh: "开发了一个重放用户操作的工具，用于复现应用崩溃。"
```

The description appears before the member’s papers. Leave both fields empty to omit it. If you fill in only one, both pages show the available text. Inline Markdown supports project links and citations such as `[paper title](paper:bibkey)`.

The directory lists every entry in `publications` by year, newest first. Profiles with one or two papers show full titles. Longer lists show project names or short topic descriptions alongside the venue. Set these once per bibliography key under `paper_short_names` in `data/team.yaml`.

```yaml
paper_short_names:
  ma2026tool: { en: "Issue localisation", zh: "工具交互式问题定位" }
```

If a short name is missing for a language, that page shows the full title. Selecting a paper opens its details with the original title and available resources.

## Writing a long-form article

Place each language version in `articles/` as a Markdown file, for example `field-notes.md` and `field-notes_zh.md`. Give translations the same lowercase, hyphen-separated slug. English publishes at `/articles/field-notes.html` and Chinese at `/articles/field-notes_zh.html`. A news item linking to a single-language article opens the available version from either homepage.

```markdown
---
type: blog
slug: field-notes
lang: en
title: Field notes
created: 2026-12-05
authors:
  - name: Chao Peng
  - name: Coauthor
    url: https://example.org/
author_note: "Translated from the [Chinese original](articles/field-notes_zh.html)."
revisions:
  - date: 2026-12-06
    summary: Added a worked example.
---

Article text in Markdown.
```

Use `type: news` for a long-form news story and `type: blog` for a blog post. List authors in byline order. Homepage URLs and the revision history are optional. The article language is `en` or `zh`. As on the homepage, you can use `[paper title](paper:bibkey)` to cite a paper.

The Blogs navigation entry lists blog posts by creation date, newest first. Each post appears once per list. If a translation is missing, the list links to the available language.

Each blog translation can include its own optional `author_note`. It appears as a short paragraph beneath the authors and above the divider. It accepts inline Markdown, with local link paths relative to the site root.

Place article media in `static/articles/<slug>/` and reference it relative to the published article. For example, `![Goal tree](field-notes/tree.png)` embeds an image. A linked poster such as `[![Workbench demo](field-notes/demo.jpg)](field-notes/demo.mp4)` embeds an MP4 player with playback controls.

## GitHub Pages

The workflow in `.github/workflows/pages.yml` runs `npm ci`, `npm test`, and `npm run build` on pull requests targeting `main` and on pushes to `main`. Successful builds on `main` deploy `dist/` to GitHub Pages. To redeploy the current version, run **Deploy academic homepage** from the Actions tab on `main`. The repository’s Pages publishing source is **GitHub Actions**.

The build preserves the original publication PDF URLs listed in `data/legacy-publication-pdfs.yaml`. New paper versions can have their own filenames. Retired HTML pages return the custom 404 page, with links to the homepage and sections of the new site. The Pages workflow supplies the site’s base path so that these links also work from deeply nested missing URLs. For a manual build hosted under a subdirectory, run `PAGES_BASE_PATH=/repository-name npm run build`.
