High-Level Software Requirements Specification (SRS)

1. Overview & Scope

The Academic Personal Homepage is a data-driven static site generator that builds a bilingual (English and Chinese) academic portfolio website.

⚬ In Scope: Automated generation of static pages from structured content and bibliography records, covering researcher profile, research narrative, publications, team members, academic service, teaching, awards, and news announcements.
⚬ Out of Scope: Backend servers, databases, user authentication, dynamic server-side logic, or a web-based content management UI.

2. Core System & Cross-Cutting Features

⚬ Data-Driven Static Generation: Compiles structured content (Markdown, metadata, and BibTeX records) into a self-contained static site deployable to any static hosting service.
⚬ Bilingual Support (i18n): Generates parallel English and Chinese versions of every page at build time, paired with a navigation toggle to switch languages seamlessly.
⚬ Build-Time Integrity Validation: Verifies during compilation that all non-excluded papers are categorized exactly once in the research overview and that all team member publication tags reference valid bibliography entries and that any local PDFs they list exist.
⚬ Responsive Layout: Adapts across desktop, tablet, and mobile viewports, featuring a sticky glassmorphism navigation bar, a desktop floating section navigator, and a collapsible mobile menu.
⚬ Email Obfuscation: Protects researcher and team member email addresses from spam harvesters by storing them in an obfuscated format and decoding them client-side into clickable mailto: links on page load.
⚬ Smooth Navigation: Provides animated scrolling to page sections and dynamically highlights the active navigation link based on scroll position.

3. Page-Level Functional Requirements

3.1 Homepage

⚬ Researcher Profile: Displays the researcher's name, job title, affiliation, profile photo, obfuscated email, Markdown-rendered biography, and social profile links (Google Scholar, GitHub, Twitter/X, LinkedIn, DBLP).
⚬ News & Announcements Feed: Lists chronological updates with inline Markdown formatting. Supports pinning important items to the top with a "Pinned" badge, inline expand/collapse toggles for extended summaries, and client-side pagination (10 items per page).
⚬ Featured Publications: Highlights a curated subset of papers grouped by research topic in a compact format, displaying titles, resource links, optional hover introductions, and a link to the full publications catalog.
⚬ Academic Service: Presents committee memberships and editorial roles in a two-column table organized by role type, venue, and year links.
⚬ Teaching & Awards: Lists teaching history (role, institution, time period) and categorizes recognitions into Honours and Scholarships.

3.2 Research Overview Page

⚬ Research Taxonomy: Organizes research outputs into two primary tracks while excluding Master's and PhD theses from the narrative:
  ⚬ Software Testing: Classified by application domain (Mobile GUI, GPU Kernels, Smart Contracts, Concurrent Programs, and Developer & Service Testing).
  ⚬ LLM for Software Engineering: Classified across two dimensions—research approach (Evaluation & Empirical Study, Application, Model Training) and target task (Code Completion, Question Answering, Agents).
⚬ Narrative & Inline Citations: Presents research as narrative paragraphs and task-oriented bullet points supported by compact inline venue-year citations (automatically disambiguated with alphabetical suffixes such as a and b for same-venue, same-year papers). Visually emphasizes paper awards, presentation distinctions, and notable open-source adoption within the narrative.
⚬ Interactive Citation Popovers: Clicking any inline citation opens a single floating detail card displaying the paper's title, description, authors, venue, year, award, and action links. Clicking outside, scrolling, resizing the window, or pressing Escape dismisses the active card.

3.3 Publications Page

⚬ Chronological Catalog: Displays all publications as detailed cards sorted descending by year and month.
⚬ Rich Metadata & Badges: Each card displays a short venue-year prefix badge, color-coded CCF ranking badge (CCF-A, CCF-B, CCF-C, or ArXiv), paper title, publication venue, page numbers, and awards.
⚬ Author Formatting: Automatically bolds the site owner's name and marks co-first authors (*) and corresponding authors (✉).
⚬ Resource Links & BibTeX Copy: Provides direct links to the paper PDF, code repository, and project website when available, alongside a one-click button that copies the formatted BibTeX citation to the clipboard with visual confirmation.
⚬ Topic Filtering: Allows visitors to filter publication cards client-side by research topic area or view all entries.

3.4 Team Page

⚬ Member groups — Both language versions introduce the lab and link to the Full-time Researchers and Research Interns sections.
⚬ Member profiles — Each row shows a portrait or initials, name, current role and affiliation, education, optional homepage and obfuscated email. An optional bilingual description summarises the member’s work at the lab.
⚬ Joint papers — Each profile lists all papers by year. Profiles with one or two papers show full titles. Longer lists pair localised short names with venues in two columns, switching to one column on narrow screens. Each short name is shared across profiles by bibliography key. Selecting a paper opens its original title, details and available links, including the PDF.

3.5 Long-form Articles

⚬ Standalone Articles: Publishes Markdown news stories and blog posts from `articles/` at `/articles/<slug>.html` or `/articles/<slug>_zh.html`. Pages include the article type, creation date, author byline with optional homepage links, and optional revision history. A related homepage update links directly to the article in a new tab. Short updates expand inline.

4. Non-Functional Requirements

⚬ Performance: Builds the entire site in under 5 seconds and serves lightweight, zero-backend static pages with minimal external dependencies.
⚬ Maintainability: Separates content from presentation so routine updates (adding papers, news, team members, or research topics) only require editing structured data files without touching layout templates or build logic.
⚬ Accessibility: Supports keyboard navigation, semantic ARIA attributes for expandable elements and filters, and descriptive alt text for images.
⚬ Portability & CI/CD: Uses relative internal links so the generated output works on any static hosting platform, supported by an automated GitHub Actions deployment workflow.
