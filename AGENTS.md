# Updating the academic homepage

## English style

Use British English throughout the website, including blog posts, news, research summaries, captions and interface text. Use spellings such as `visualisation`, `analyse` and `behaviour`. Use `programme` for a conference or research programme and `program` for software. Write prose dates in day–month–year order. Preserve the original spelling of publication titles, official names, direct quotations, code and URLs.

## News and articles

Keep short updates in `data/news.yaml`. Put long-form news and blog posts in `articles/` with the Markdown front matter described in the README. To link a homepage update to a published article, set its `article` field to the article’s slug.

## Academic service

Record an accepted role in the matching committee or track in `data/service.yaml`. Add a dated English and Chinese announcement in `data/news.yaml`. If the invitation already has a news entry, keep it and add the accepted role to Service. For recurring roles, append the new year to the existing conference entry.

## Publications

- Add or update the paper in `data/publications.bib`. Reuse its bibliography key across the site. Verify the title, author order, authorship notes, date, and venue against the paper. Include the paper page, PDF, code repository, and project homepage when available.
- For conference papers, check the acceptance notice or official programme for the track and paper type. A paper about benchmarks can still be a main-track paper. Omit `misc_ccf` if the conference has no CCF rank.
  - For full or regular papers in the main research track, set `misc_ccf` to the conference's CCF rank (`A`, `B` or `C`).
  - For other tracks or formats, including Industry, SEIP, Datasets and Benchmarks, Findings, demos, short papers and workshops, use `A_event`, `B_event` or `C_event`. The suffix indicates that the rank belongs to the main conference.
  - Include the track in `misc_prefix`, e.g. `EMNLP'26 Findings` with `misc_ccf={B_event}`. For workshops, use a single label such as `PPoPP'20 Workshops` with `misc_ccf={A_event}` and retain the full workshop title in `booktitle`.
- Add the related announcement to `data/news.yaml` with an ISO date and English and Chinese titles. Link to the paper as `[paper title](paper:bibkey)`. If the author asks to review the wording, send both versions and wait for confirmation before adding the entry.
- Update the classification and both language narratives in `data/research.yaml`, citing the paper as `[[bibkey]]`. Add the Chinese paper description to `data/research-descriptions.yaml`. Use the existing exclusions for papers outside the Research Overview.
- Compare the author list with researchers and interns in `data/team.yaml`, including alternate spellings such as hyphenated given names. Add the bibliography key to each matching member’s `publications` list.
- Ask whether the paper should appear in Featured Publications. If selected, add it under the relevant area in `data/publications.yaml` with short English and Chinese introductions.

Run `npm test` and `npm run build`. Check the affected English and Chinese pages in `dist/`, including the paper links on member cards. On both Publications pages, verify that the CCF badge appears immediately before the venue, e.g. `CCF-A` followed by `FSE'26`. For `_event` entries, keep the venue and track on the left and show a right-aligned plain-text note in place of the badge. Use “Associated with a CCF-X conference” in English and “关联主会为 CCF-X 类会议” in Chinese, with the main conference's rank in place of X.
