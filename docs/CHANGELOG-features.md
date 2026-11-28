# Pebble site.json version 6: new features

This file lists every field, block type, class and behaviour added in
**site.json version 6**. It is written for people and for AIs that update an
existing site.json (for example the migrated website `Brink-Thomas/hello`,
branch `dev`). Names and values are exact. Anything not listed here works as
in version 5 (see `docs/site-json.html` and `docs/blocks.html`).

Contents:

1. [Rules that did not change](#1-rules-that-did-not-change)
2. [Upgrading from version 5](#2-upgrading-from-version-5)
3. [Decisions: the options per gap](#3-decisions-the-options-per-gap)
4. [Reference: settings](#4-reference-settings)
5. [Reference: pages and posts](#5-reference-pages-and-posts)
6. [Reference: sections and blocks](#6-reference-sections-and-blocks)
7. [Reference: new block types](#7-reference-new-block-types)
8. [Reference: changed block types](#8-reference-changed-block-types)
9. [Rich text](#9-rich-text)
10. [Generated files and names](#10-generated-files-and-names)
11. [HTML classes and CSS variables](#11-html-classes-and-css-variables)
12. [Tools: CLI, checker and tests](#12-tools-cli-checker-and-tests)
13. [Checklist for updating the migrated website](#13-checklist-for-updating-the-migrated-website)

---

## 1. Rules that did not change

- The output is plain static HTML. Every page works without JavaScript.
  JavaScript is only an extra: `pebble.js` (search results) and the optional
  giscus comments script.
- The same site.json always compiles to exactly the same files (the
  determinism tests check this).
- Pebble validates site.json when it opens it. Unknown fields are removed.
  Invalid values are replaced by their default. Run the checker
  (`npm run check -- site.json` or the playground) to see each change.
- Paths are written from the site root, also inside blog posts. Pebble adds
  `../` for pages in `blog/`.
- Older files keep working. A version 5 file opens and is upgraded (§2).

## 2. Upgrading from version 5

Set `"version": 6`. If you forget, Pebble assumes version 5, upgrades the file
and writes `6` the next time it saves.

What `migrate()` (in `lib/site-state.js`) changes:

| Version 5 | Version 6 |
|---|---|
| `settings.typography.customFont: {name, url}` | `settings.typography.customFonts: [{name, url}]` (the old field is removed) |
| font key `"custom"` | still `"custom"` (it now means the **first** entry of `customFonts`) |

Everything else is new and optional. Fields you leave out get the defaults
shown below. Example:

```json
{ "version": 5, "settings": { "typography": { "customFont": { "name": "Raleway", "url": "https://fonts.googleapis.com/css2?family=Raleway:wght@300;400;700&display=swap" } } } }
```
becomes
```json
{ "version": 6, "settings": { "typography": { "customFonts": [ { "name": "Raleway", "url": "https://fonts.googleapis.com/css2?family=Raleway:wght@300;400;700&display=swap" } ] } } }
```

**Ids.** Ids you give are kept. Missing or duplicate ids now get a **stable** id
built from their position, so the same file always gives the same result:

| Item | Derived id | Example |
|---|---|---|
| page, post | `p-<slug>` | `p-index`, `p-blog-een-nieuw-begin` |
| section | `s-<slug>-<si>` | `s-index-0` |
| column | `c-<slug>-<si>-<ci>` | `c-index-0-1` |
| block | `b-<slug>-<si>-<ci>-<bi>` | `b-header-0-1-0` |

`<slug>` is the file without `.html`, with every other character run turned
into `-` (`blog/een-nieuw-begin.html` → `blog-een-nieuw-begin`), or `header` /
`footer`. `si`, `ci` and `bi` count from 0. If the id is already taken, Pebble
adds `-2`, `-3` and so on. Valid ids match `^[A-Za-z0-9_-]{1,64}$`. Blocks made in
the editor still get random ids like `b_k3x9q2`; both kinds are fine.

---

## 3. Decisions: the options per gap

Each gap from the migration lists 1–3 options with their trade-offs.
**★ marks the option that was implemented.**

### 1. Page language (`<html lang>`, dates, Pebble's own words)
- ★ **A. `settings.language` and `settings.labels`.** Built-in word lists and
  month tables for en/nl/de/fr/es. Any other code (such as `it` or `pt-BR`)
  uses the English words plus your own `labels`, and `Intl` for month names.
  Trade-off: Pebble has to carry five word lists, but the output stays
  deterministic.
- B. Use `Intl` for every language. Trade-off: the result depends on the
  browser and the Node version, so it is not deterministic.
- C. Only set `lang` and let people write their own words. Trade-off: "Read
  more" and similar texts stay in English.

### 2. Post time
- ★ **A. `post.time` ("HH:MM") plus `settings.blog.showTime`.** The time also
  sorts posts that share a date. Trade-off: none worth noting.
- B. A full ISO datetime in `date`. Trade-off: this breaks every version 5
  file and every tool that reads `date`.

### 3. Submenus and the current section
- ★ **A. `page.parent` (one level deep) and `menu.submenus`.** A CSS-only
  drop-down opens on hover and on keyboard focus (`:focus-within`). On phones
  the sub-items are indented. Posts mark their category page, or else the blog
  page, as current. Trade-off: only one level of sub-pages.
- B. A separate menu tree in settings. Trade-off: two places to keep in sync.

### 4. Highlighted menu item (call to action)
- ★ **A. `menu.links: [{label, href, style: "link"|"button"}]`.** Extra links at
  the end of the menu. Trade-off: at most 6.
- B. Mark a page `menuStyle: "button"`. Trade-off: this only works for
  Pebble pages, not for outside links.

### 5. Search
- ★ **A. `search-index.json` plus a small `pebble.js`, and a `search` block
  (icon | box | results).** Without JavaScript the results page lists every
  post. Trade-off: one extra script, about 2 kB, only on pages with a search
  block.
- B. A form that sends people to a search engine (`site:` search). Trade-off:
  results depend on Google indexing and include tracking.
- C. No search. Trade-off: the old site had search.

### 6. Links inside embed code on `blog/` pages
- ★ **A. Replace `{{root}}` and fix relative `href`/`src`/`action`.**
  Trade-off: links starting with `/` are not changed. The checker warns about
  them.
- B. Add a `<base href>` tag. Trade-off: it changes every `#anchor` link on
  the page.

### 7. Blog list layouts
- ★ **A. New `blog-feed` fields:** `layout` (grid | list | tiles), `groupBy`,
  `imageRatio`, `showImage`, `showDate`, `showCategory`, `showExcerpt`,
  `showReadMore`, `readMoreLabel`. Trade-off: more options in the panel.
- B. Different block types per layout. Trade-off: switching layouts loses
  settings.

### 8. Pagination
- ★ **A. Static files `<page>-page-<n>.html`** (such as `blog-page-2.html` or
  `index-page-2.html`) from `blog-feed.perPage`. Trade-off: those names are
  reserved.
- B. A folder `blog/page/2/index.html`. Trade-off: it clashes with posts in
  `blog/` and makes paths deeper.
- C. Paging with JavaScript. Trade-off: it doesn't work without JS.

### 9. Categories
- ★ **A. `settings.categories: [{slug, name, page}]`, `post.category`, and
  `blog-feed.category`.** You make a category page yourself: a page with a
  feed filtered on the category. Trade-off: one category per post.
- B. Tags (more than one per post). Trade-off: more complex, and the old
  site used one category.

### 10. Excerpts
- ★ **A. `settings.blog.excerptMode` ("chars" | "first-paragraph") and
  `excerptLength`.** Trade-off: none worth noting.
- B. Only hand-written excerpts. Trade-off: a lot of work.

### 11. Post header options
- ★ **A. `settings.blog.datePosition`, `datePrefix`, `showCover`, `showTime`.**
  Site-wide. Trade-off: you can't change it for one post.
- B. The same options per post. Trade-off: many fields, rarely needed.

### 12. Breadcrumb
- ★ **A. A `breadcrumb` block plus `settings.blog.breadcrumb`** (automatic on
  posts). Trade-off: none worth noting.

### 13. Previous / next post
- ★ **A. `settings.blog.prevNext` and `prevNextScope` ("all" | "category").**

### 14. Comments
- ★ **A. A static list `post.comments` (imported comments) plus optional
  giscus** (GitHub Discussions) for new comments. Trade-off: giscus asks
  commenters to sign in with GitHub.
- B. Disqus or a similar service. Trade-off: ads and tracking.
- C. Static list only. Trade-off: no new comments.

### 15. Contact form
- ★ **A. A `form` block that posts to any form service URL (`action`, https
  only), or falls back to `mailto:` (`email`).** It includes a spam trap
  (`_gotcha`) and optional hidden values (such as a Web3Forms `access_key`).
  Trade-off: you need a free account at a form service.
- B. Embed the form service's own code. Trade-off: the styling doesn't match
  and it is harder to edit.

### 16. CSS hooks
- ★ **A. Body classes `page-<file>` / `post-<slug>` / `category-<slug>`,
  `section.style.anchor` (id), `section.style.className`, and
  `block.className`.** Classes match `^[a-z][a-z0-9-]{0,40}$`, up to 3.

### 17. Section height and photo position
- ★ **A. `section.style.minHeight` (0 or 40–1200 px) and `bgPosition`.** With a
  minimum height, `valign` places the content vertically.

### 18. Photo size and position
- ★ **A. `image.maxWidth` (0 or 40–2000 px) and `image.align`.**

### 19. Spacing
- ★ **A. A `spacer` block (4–400 px) and `section.style.padding`
  (none | compact | normal | large).**

### 20. Card options
- ★ **A. `card.layout` ("stacked" | "overlay"), `card.ratio`, and
  `card.linkWholeCard`.** The whole card is clickable through a stretched
  link: still one `<a>`, and it works without JS.

### 21. Page width
- ★ **A. `settings.theme.pageWidth` (720–1600, default 1100)** → `--page-width`.

### 22. Fonts: weights and more than one font
- ★ **A. `settings.typography.customFonts` (up to 3; keys `custom`,
  `custom2`, `custom3`).** A Google Fonts **link** keeps its weights
  (`wght@300;400;700`). A bare **name** asks for the default weight only (so
  fonts with one weight, such as Lobster, also load).
- B. A `weights` field per font. Trade-off: the link already holds this.

### 23. Text colours
- ★ **A. `<span class="text-primary|text-secondary|text-muted">` in rich
  text.** These follow the theme colours. Trade-off: no free colours (on
  purpose, so the look stays consistent).
- B. Allow `style="color:…"`. Trade-off: messy HTML that is hard to
  restyle.

### 24. Superscript, subscript and empty lines
- ★ **A. `<sup>`, `<sub>` and `<p><br></p>` are kept.**

### 25. Social links and back to top
- ★ **A. A `social` block (follow | share) and `settings.backToTop`.** Share
  links need `settings.siteUrl`. The icons are inline SVG and nothing loads
  from outside.

### 26. Lightbox
- ★ **A. `image.lightbox` uses `:target` and works without JavaScript.**
  Trade-off: opening one changes the URL hash, so Back closes it.
- B. A JavaScript lightbox with galleries. Trade-off: it needs JS.

### 27. Tooling and stable ids
- ★ **A. `tools/compile.mjs` (CLI), `tools/test.mjs` (`npm test`), the shared
  checker `lib/site-check.js`, and stable ids (§2).**

---

## 4. Reference: settings

Full version 6 `settings` (defaults shown; leave out anything you don't need):

```json
"settings": {
  "siteName": "My website",
  "siteUrl": "",
  "language": "en",
  "dateFormat": "long",
  "labels": {},
  "theme": { "primaryColor": "#b85c38", "secondaryColor": "#6b8b4f", "fontFamily": "classic",
             "borderRadius": 14, "blockSpacing": 16, "pageWidth": 1100 },
  "typography": { "styles": { }, "customFonts": [] },
  "branding": { "logo": "", "logoHeight": 44, "logoMode": "logo-name", "favicon": "" },
  "hero": { "enabled": false, "src": "", "position": "below", "size": "medium" },
  "blog": { "excerptMode": "chars", "excerptLength": 160, "datePosition": "above", "datePrefix": "",
            "showTime": false, "showCover": true, "breadcrumb": false, "prevNext": false, "prevNextScope": "all" },
  "categories": [],
  "comments": { "provider": "none", "repo": "", "repoId": "", "category": "", "categoryId": "",
                "mapping": "pathname", "reactions": true, "theme": "light" },
  "backToTop": false,
  "customCss": ""
}
```

### settings.siteUrl
- Value: `^https?://host[:port][/path]$`. A trailing `/` is added. `""` = unknown.
- Effect: adds `<link rel="canonical">` and `og:title`, `og:type`, `og:url`,
  `og:site_name` to every page. Posts also get `og:description` (with an
  excerpt) and `og:image` (with a thumbnail). Required for `social` blocks in
  `"share"` mode.
```json
"siteUrl": "https://www.thepath2freedom.org/"
```

### settings.language
- Value: `^[a-z]{2}(-[A-Z]{2})?$`, default `"en"`.
- Built-in: `en`, `nl`, `de`, `fr`, `es` (month names and words). Other codes
  use English words and `Intl` month names.
- Effect: `<html lang="…">`, dates, every word Pebble writes, and giscus
  `data-lang`.
```json
"language": "nl"
```

### settings.dateFormat
- Value: `"long"` | `"short"` | `"numeric"`. Default `"long"`.

| lang | long | short | numeric |
|---|---|---|---|
| en | 16 October 2026 | 16 Oct 2026 | 16/10/2026 |
| nl | 16 oktober 2026 | 16 okt 2026 | 16-10-2026 |
| de | 16. Oktober 2026 | 16. Okt. 2026 | 16.10.2026 |
| fr | 16 octobre 2026 | 16 oct. 2026 | 16/10/2026 |
| es | 16 de octubre de 2026 | 16 oct 2026 | 16/10/2026 |

With a time: `<date> <labels.at> <HH:MM>`, for example `14 juli 2026 om 20:44`.

### settings.labels
Overrides for the words Pebble writes. Keys (any other key is removed); values
are text, max 80 characters. A value equal to the language's default is
dropped, so the file only keeps real changes.

| key | en | nl |
|---|---|---|
| `readMore` | Read more | Lees meer |
| `noPosts` | No blog posts yet. | Nog geen berichten. |
| `home` | Home | Home |
| `previous` | Previous | Vorige |
| `next` | Next | Volgende |
| `page` | Page | Pagina |
| `pagination` | Pages | Pagina’s |
| `search` | Search | Zoeken |
| `searchPlaceholder` | Search… | Zoeken… |
| `searchButton` | Search | Zoeken |
| `searchNoResults` | Nothing found. | Niets gevonden. |
| `searchResults` | {n} results for “{q}” | {n} resultaten voor “{q}” |
| `allPosts` | All posts | Alle berichten |
| `comments` | Comments | Reacties |
| `at` | at | om |
| `backToTop` | Back to top | Naar boven |
| `send` | Send | Versturen |
| `menu` | Menu | Menu |
| `share` | Share | Delen |
| `breadcrumb` | You are here | U bent hier |

`{n}` = number of results, `{q}` = the search words.
```json
"labels": { "readMore": "Verder lezen", "backToTop": "Terug naar boven" }
```

### settings.theme.pageWidth
- Value: 720–1600 (px), default 1100. Published as `--page-width` in `global.css`.
```json
"theme": { "pageWidth": 960 }
```

### settings.typography.customFonts
- Value: array, max 3, of `{ "name": "…", "url": "https://fonts.googleapis.com/css2?…" }`.
  Give `url` to keep weights, or only `name`. Only `fonts.googleapis.com` is
  accepted. Pebble rebuilds the URL from the family name and the valid axes.
- Font keys: entry 0 = `"custom"`, entry 1 = `"custom2"`, entry 2 = `"custom3"`.
  Use them in `theme.fontFamily` and in `typography.styles.<style>.font`.
- One `@import` loads all families, for example
  `family=Raleway:wght@400;700&family=Lobster`.
```json
"theme": { "fontFamily": "custom" },
"typography": {
  "styles": { "title": { "font": "custom2" } },
  "customFonts": [
    { "name": "Raleway", "url": "https://fonts.googleapis.com/css2?family=Raleway:wght@400;700&display=swap" },
    { "name": "Lobster" }
  ]
}
```

### settings.blog

| field | values | default | effect |
|---|---|---|---|
| `excerptMode` | `"chars"` \| `"first-paragraph"` | `"chars"` | Automatic summaries (`excerptAuto: true`). `chars`: the first `excerptLength` characters of the text, headings skipped, cut at a word, with `…`. `first-paragraph`: the first non-empty `<p>` (max 400 characters). |
| `excerptLength` | 40–400 | 160 | Used by `chars`. |
| `datePosition` | `"above"` \| `"below"` | `"above"` | The date above or below the post title. |
| `datePrefix` | text, max 40 | `""` | Text before the date, for example `"Gepubliceerd op"`. |
| `showTime` | boolean | `false` | Show `post.time` after the date. |
| `showCover` | boolean | `true` | Show the thumbnail at the top of the post. |
| `breadcrumb` | boolean | `false` | Breadcrumb above every post. |
| `prevNext` | boolean | `false` | Links to the older and newer post below every post. |
| `prevNextScope` | `"all"` \| `"category"` | `"all"` | `category`: only posts with the same category. |

```json
"blog": { "excerptMode": "first-paragraph", "datePosition": "below", "datePrefix": "Gepubliceerd op",
          "showTime": true, "showCover": false, "breadcrumb": true, "prevNext": true, "prevNextScope": "category" }
```

### settings.categories
- Value: array, max 50, of `{ "slug", "name", "page" }`.
  - `slug`: `^[a-z0-9][a-z0-9-]{0,40}$`, unique (entries without a valid slug
    are removed).
  - `name`: text, max 60 (default: the slug).
  - `page`: a file in `pages`, or `""`. It is the category's own page: used by
    the breadcrumb, by the current menu item on posts, and as the link on the
    post's category name.
- A category page is an ordinary page with a `blog-feed` whose `category` is
  the slug.
```json
"categories": [
  { "slug": "op-de-vlucht", "name": "Op de vlucht", "page": "op-de-vlucht.html" },
  { "slug": "onderweg", "name": "Onderweg", "page": "onderweg.html" }
]
```

### settings.comments (giscus)

| field | values | default |
|---|---|---|
| `provider` | `"none"` \| `"giscus"` | `"none"` |
| `repo` | `owner/name` | `""` |
| `repoId` | `^[A-Za-z0-9_=-]{1,100}$` | `""` |
| `category` | text, max 100 (no `"<>`) | `""` |
| `categoryId` | `^[A-Za-z0-9_=-]{1,100}$` | `""` |
| `mapping` | `"pathname"` \| `"url"` \| `"title"` \| `"og:title"` | `"pathname"` |
| `reactions` | boolean | `true` |
| `theme` | `"light"` \| `"dark"` \| `"preferred_color_scheme"` | `"light"` |

The giscus script is added only if `provider` is `"giscus"` **and** all four of
`repo`, `repoId`, `category` and `categoryId` are filled in **and** the post's
`allowComments` is not `false`. The values come from giscus.app.
```json
"comments": { "provider": "giscus", "repo": "Brink-Thomas/hello", "repoId": "R_kgDOxxxx",
              "category": "Reacties", "categoryId": "DIC_kwDOxxxx", "theme": "preferred_color_scheme" }
```

### settings.backToTop
- Boolean, default `false`. Adds `<a class="back-to-top" href="#top">` (text
  `labels.backToTop`) at the end of the footer. `<body>` has `id="top"`.
```json
"backToTop": true
```

---

## 5. Reference: pages and posts

### page.parent
- Value: the file of another page, or `""`. One level only: the parent must
  be a top-level page (no parent of its own), and a page can't be its own
  parent. Invalid values become `""`.
- Effect: with `menu.submenus: true`, the page appears in a drop-down under its
  parent (both need `showInNavbar: true`). The parent is marked current when a
  sub-page is open. The breadcrumb shows Home » parent » page. With
  `submenus: false`, sub-pages appear as ordinary menu items.
```json
{ "file": "op-de-vlucht.html", "title": "Op de vlucht", "showInNavbar": true, "parent": "verhalen.html", "sections": [] }
```

### Reserved page names
A page file may not end in `-page-<number>.html`, for example
`news-page-2.html`. Such pages are **removed** (the checker reports an error).
Those names belong to paging (§10).

### post.time
- Value: `"HH:MM"` (00:00–23:59) or `""`. Shown when `settings.blog.showTime`
  is true. Also sorts posts with the same date (newer time first). The
  `datetime` attribute becomes `2026-07-14T20:44`.

### post.category
- Value: a `slug` from `settings.categories`, or `""` (unknown slugs become `""`).

### post.allowComments
- Boolean, default `true`. `false` turns giscus off for this post. Saved
  comments are still shown.

### post.comments
- Array, max 500, of `{ "name", "date", "time", "text" }`. Entries without
  text are removed.
  - `name`: text, max 80 (default `"Anonymous"`).
  - `date`: `YYYY-MM-DD` or `""`.
  - `time`: `HH:MM` or `""`.
  - `text`: plain text, max 5000. A blank line starts a new paragraph, and a
    single line break becomes `<br>`. HTML is escaped.
- Shown under the post in `<section class="post-comments" id="comments">` with
  the heading `labels.comments (count)`.

```json
{
  "file": "blog/een-nieuw-begin.html", "title": "Een nieuw begin", "date": "2026-07-14", "time": "20:44",
  "category": "in-de-vrijheid", "thumbnail": "assets/images/begin.jpg", "excerpt": "", "excerptAuto": true,
  "allowComments": true,
  "comments": [
    { "name": "Fatima", "date": "2026-07-15", "time": "09:12", "text": "Wat een mooi verhaal.\n\nDank je wel!" }
  ],
  "sections": []
}
```

---

## 6. Reference: sections and blocks

### New section.style fields

| field | values | default | effect |
|---|---|---|---|
| `bgPosition` | `"center"` \| `"top"` \| `"bottom"` \| `"left"` \| `"right"` | `"center"` | Which part of `bgImage` stays in view → `--section-bg-position`. Only written when not `center` and there is a `bgImage`. |
| `minHeight` | `0` or 40–1200 (px) | `0` | Minimum height. Adds `page-section--tall page-section--v-<valign>` and `--section-min-height`. Values 1–39 become 40. On phones the height is capped at 70vh. |
| `padding` | `"none"` \| `"compact"` \| `"normal"` \| `"large"` | `"normal"` | Space above and below → `page-section--pad-<value>` (not written for `normal`). |
| `anchor` | `^[a-z][a-z0-9-]{0,40}$` or `""` | `""` | Published as `id="…"` on the `<section>`, for links like `page.html#about` and for CSS. |
| `className` | up to 3 classes, each `^[a-z][a-z0-9-]{0,40}$`, space-separated | `""` | Extra classes on the `<section>`. Invalid classes are dropped. |

```json
{ "style": { "bgImage": "assets/images/zee.jpg", "bgPosition": "bottom", "minHeight": 520, "valign": "center",
             "tone": "light", "padding": "large", "anchor": "welkom", "className": "home-banner" },
  "columns": [ { "blocks": [] } ] }
```
→ `<section class="page-section page-section--filled page-section--light page-section--pad-large page-section--tall page-section--v-center home-banner" id="welkom" style="--section-min-height:520px;--section-bg-position:bottom">`

### block.className
- Up to 3 classes, as for sections. Added after the block's own classes.
```json
{ "type": "text", "className": "intro lead", "data": { "html": "<p>…</p>" } }
```
→ `<section class="block block-text intro lead">`

---

## 7. Reference: new block types

All of them can go in pages, posts, the header and the footer.

### spacer
| field | values | default |
|---|---|---|
| `height` | 4–400 (px) | 40 |

```json
{ "type": "spacer", "data": { "height": 60 } }
```
→ `<div class="block block-spacer" aria-hidden="true" style="height:60px"></div>`

### breadcrumb
No fields (`data` is `{}`).
- Trail: Home » (parent page) » page. On a post: Home » (parent of the
  section page) » the category's page, else the blog page » the post.
- The first item uses `labels.home`. The last item is
  `<span aria-current="page">`.
```json
{ "type": "breadcrumb", "data": {} }
```
→ `<nav class="block block-breadcrumb" aria-label="U bent hier"><ol class="breadcrumb"><li><a href="index.html">Home</a></li><li><span aria-current="page">Contact</span></li></ol></nav>`

### search
| field | values | default | effect |
|---|---|---|---|
| `mode` | `"icon"` \| `"box"` \| `"results"` | `"icon"` | `icon`: a magnifier that opens a box (`<details>`, no JS). `box`: an open search box. `results`: the results, on a page of its own. |
| `placeholder` | text, max 60 | `""` | Empty = `labels.searchPlaceholder`. |

- **Make exactly one page with a `results` search block** (for example
  `zoeken.html`). Every icon or box submits `GET <results page>?q=…`.
- Without a results page, `icon` and `box` blocks output nothing
  (`block-search--off`) and the checker warns.
- The results page, without JavaScript, lists every post newest first, under
  the heading `labels.allPosts`. With JavaScript, `pebble.js` replaces that
  list with the matches for `?q=` (case and accents ignored, every word must
  match, title matches first).
- Every page with any search block gets
  `<script src="pebble.js" defer></script>`.
```json
{ "type": "search", "data": { "mode": "icon" } }
{ "type": "search", "data": { "mode": "results", "placeholder": "Zoek in de verhalen…" } }
```

### form
| field | values | default |
|---|---|---|
| `action` | `https://…` URL (anything else becomes `""`) | `""` |
| `email` | an e-mail address | `""` |
| `subject` | text, max 120 | `""` |
| `fields` | array, max 20, of field objects (below) | name, email, message (all required) |
| `submitLabel` | text, max 40 | `""` (= `labels.send`) |
| `labelPosition` | `"top"` \| `"left"` | `"top"` |
| `hidden` | array, max 5, of `{ "name", "value" }` (value max 200) | `[]` |

Field object: `{ "type", "name", "label", "required", "placeholder" }`
- `type`: `"text"` \| `"email"` \| `"tel"` \| `"textarea"` \| `"checkbox"` (default `"text"`)
- `name`: `^[A-Za-z][A-Za-z0-9_-]{0,40}$`, unique (otherwise removed)
- `label`: text, max 120 (default: the name)
- `required`: boolean (default `false`)
- `placeholder`: text, max 120

Behaviour:
- With `action`: `<form action="<action>" method="post">` plus
  `<input type="hidden" name="_subject">` (when `subject` is set) plus your
  `hidden` values plus a spam trap `<input name="_gotcha" class="form__trap">`.
  This works with Formspree (`https://formspree.io/f/<id>`), Web3Forms
  (`https://api.web3forms.com/submit` with hidden `access_key`), Getform,
  Basin and similar services.
- Without `action` but with `email`:
  `action="mailto:<email>?subject=<subject>" enctype="text/plain"`. This opens
  the visitor's mail program.
- With neither: the button is `disabled` and the checker warns.

```json
{ "type": "form", "data": {
  "action": "https://formspree.io/f/xyzabcd", "subject": "Bericht via de website",
  "fields": [
    { "type": "text", "name": "naam", "label": "Naam", "required": true },
    { "type": "email", "name": "email", "label": "E-mailadres", "required": true },
    { "type": "textarea", "name": "bericht", "label": "Bericht", "required": true },
    { "type": "checkbox", "name": "nieuwsbrief", "label": "Ik wil de nieuwsbrief ontvangen" }
  ],
  "submitLabel": "Verstuur", "labelPosition": "top", "hidden": [] } }
```

### social
| field | values | default |
|---|---|---|
| `mode` | `"follow"` \| `"share"` | `"follow"` |
| `links` | array, max 12, of `{ "network", "url" }` (follow mode) | `[]` |
| `networks` | array of share networks (share mode), unique | `["facebook","x","linkedin","whatsapp","email"]` |
| `align` | `"left"` \| `"center"` \| `"right"` | `"left"` |
| `label` | text, max 60, shown before the icons | `""` |

- Follow networks: `facebook`, `instagram`, `x`, `linkedin`, `youtube`,
  `tiktok`, `pinterest`, `mastodon`, `whatsapp`, `email`, `rss`, `website`.
  For `email`, `url` is an address or `mailto:address` (stored as
  `mailto:address`). Links without a valid URL are removed.
- Share networks: `facebook`, `x`, `linkedin`, `whatsapp`, `email`. **Share
  mode needs `settings.siteUrl`**; without it the block is empty (the checker
  warns). The shared address is `siteUrl` + the page file (`siteUrl` itself
  for `index.html`).
- Icons are inline SVG (Lucide). Nothing loads from outside.
```json
{ "type": "social", "data": { "mode": "follow", "align": "center",
  "links": [ { "network": "facebook", "url": "https://www.facebook.com/thepath2freedom" },
             { "network": "email", "url": "info@example.org" } ] } }
{ "type": "social", "data": { "mode": "share", "label": "Delen:", "networks": ["whatsapp", "facebook", "email"] } }
```

---

## 8. Reference: changed block types

### image: new fields
| field | values | default | effect |
|---|---|---|---|
| `maxWidth` | `0` or 40–2000 (px) | `0` | 0 = full width of the block. Otherwise `block-image--sized block-image--<align>` and `--image-max-width`. |
| `align` | `"left"` \| `"center"` \| `"right"` | `"center"` | Position when narrower than the block (only with `maxWidth`). |
| `lightbox` | boolean | `false` | Click to enlarge, without JS. Ignored when `href` is set. |
```json
{ "type": "image", "data": { "src": "assets/images/kaart.jpg", "alt": "De route", "maxWidth": 480, "align": "left", "lightbox": true } }
```
Lightbox markup: `<a class="block-image__zoom" href="#lightbox-N">…</a>` plus
`<a class="lightbox" id="lightbox-N" href="#_"><img …></a>`. N counts per page.

### card: new fields
| field | values | default | effect |
|---|---|---|---|
| `layout` | `"stacked"` \| `"overlay"` | `"stacked"` | `overlay`: text on top of the photo, as a tile (`block-card--overlay`; square unless `ratio` is set). |
| `ratio` | `""` \| `"16/10"` \| `"3/2"` \| `"4/3"` \| `"1/1"` \| `"16/9"` \| `"3/4"` | `""` | Photo shape → `--card-ratio`. |
| `linkWholeCard` | boolean | `false` | With `href`: the whole card is clickable (`block-card--linked`; the link is stretched over the card). |

A `linkLabel` of `"Read more"` (the default) is now written in the site
language (`labels.readMore`).
```json
{ "type": "card", "data": { "src": "assets/images/mozaiek.jpg", "title": "Het mozaïek", "html": "<p>…</p>",
  "href": "mozaiek.html", "layout": "overlay", "ratio": "4/3", "linkWholeCard": true } }
```

### blog-feed: new fields
| field | values | default | effect |
|---|---|---|---|
| `limit` | 0–100 | 6 | At most this many posts (0 = all). Applied before paging. |
| `perPage` | 0–50 | 0 | Posts per page; 0 = no paging. See §10. |
| `category` | a category slug or `""` | `""` | Only posts of this category. |
| `layout` | `"grid"` \| `"list"` \| `"tiles"` | `"grid"` | `list`: rows with the photo on the right. `tiles`: square photos with the title on top. |
| `groupBy` | `"none"` \| `"month"` \| `"year"` | `"none"` | Headings (`h3.blog-feed__group`) between the groups, such as `Juli 2026` or `2026`. |
| `imageRatio` | as `card.ratio` | `""` | Photo shape → `--feed-ratio`. |
| `showImage` | boolean | `true` | |
| `showDate` | boolean | `true` | |
| `showCategory` | boolean | `false` | Category name above the title. |
| `showExcerpt` | boolean | `true` | |
| `showReadMore` | boolean | `false` | A "read more" line at the end of each card. |
| `readMoreLabel` | text, max 40 | `""` | Empty = `labels.readMore`. |

```json
{ "type": "blog-feed", "data": { "limit": 0, "perPage": 10, "category": "", "layout": "list",
  "groupBy": "none", "imageRatio": "16/10", "showImage": true, "showDate": true, "showCategory": true,
  "showExcerpt": true, "showReadMore": true, "readMoreLabel": "Lees verder" } }
{ "type": "blog-feed", "data": { "limit": 0, "layout": "tiles", "groupBy": "month", "showExcerpt": false } }
```

### menu: new fields
| field | values | default | effect |
|---|---|---|---|
| `submenus` | boolean | `true` | Sub-pages (`page.parent`) in a drop-down. |
| `links` | array, max 6, of `{ "label", "href", "style" }` | `[]` | Extra items at the end. `label` max 60 (required); `href` a valid link (required); `style` `"link"` \| `"button"` (default `"link"`). |

- The current item gets `site-menu__item--active`. It is the open page, its
  parent, or for a post its category page (else the blog page) and that
  page's parent. The `<a>` of the exact page also gets `aria-current="page"`.
- `nav aria-label` uses `labels.menu`.
```json
{ "type": "menu", "data": { "align": "right", "submenus": true,
  "links": [ { "label": "Steun ons", "href": "mozaiek.html", "style": "button" } ] } }
```

### embed: links on blog pages
- `{{root}}` (spaces allowed: `{{ root }}`) becomes the path to the site root:
  `""` on top-level pages and `"../"` in `blog/`.
- On `blog/` pages, relative `href`, `src` and `action` values (not starting
  with a scheme, `/`, `#`, `?` or `../`) get `../` in front.
- Links starting with `/` are left alone (they break on GitHub Pages project
  sites; the checker warns).
```json
{ "type": "embed", "data": { "code": "<a href=\"{{root}}contact.html\">Contact</a> · <a href=\"zoeken.html\">Zoeken</a>" } }
```

---

## 9. Rich text

New in the allow-list (`text.html`, `card.html`):

| markup | kept as | notes |
|---|---|---|
| `<sup>…</sup>`, `<sub>…</sub>` | as is | Empty ones are removed. |
| `<span class="text-primary">` | as is | Main colour. |
| `<span class="text-secondary">` | as is | Second colour. |
| `<span class="text-muted">` | as is | Grey. |
| `<p><br></p>` | as is | An empty line, for poems and stanzas. |

Other `span` elements and every `style="color:…"` are unwrapped (the text is
kept). In the editor these are the text toolbar's **Text color** and **Small
and raised** buttons.
```json
{ "type": "text", "data": { "html": "<p>Op de 76<sup>ste</sup> dag zag ik <span class=\"text-primary\">de zee</span>.</p><p><br></p><p>Een nieuw couplet.</p>" } }
```

---

## 10. Generated files and names

| file | when | content |
|---|---|---|
| `<page>-page-<n>.html` | a page has a `blog-feed` with `perPage` > 0 and more posts than fit | Page n (n ≥ 2) of that list. For example `blog-page-2.html` or `index-page-2.html`. |
| `search-index.json` | any page, post, header or footer has a `search` block | `{"generator":"Pebble","version":1,"items":[…]}` |
| `pebble.js` | same | The search script (progressive enhancement). |

Paging details:
- Only the **first** `blog-feed` with `perPage` on a page is paged. A paged
  feed on a post, in the header or in the footer shows only its first page.
- Page n is a full copy of the page with that feed showing posts
  `(n-1)*perPage+1 … n*perPage`, plus
  `<nav class="pagination" aria-label="labels.pagination">` with Previous and
  Next (`rel="prev"`/`rel="next"`) and page numbers. The current page is
  `<span class="pagination__current" aria-current="page">`.
- Title: `<page title> – <labels.page> <n> – <site name>`. `<body>` gets
  `is-paged`. The canonical URL points to the paged file.
- Pebble's GitHub sync removes paged files, `search-index.json` and
  `pebble.js` when they are no longer generated.

search-index.json item:
```json
{ "type": "post", "url": "blog/een-nieuw-begin.html", "title": "Een nieuw begin", "date": "2026-07-14",
  "dateText": "14 juli 2026", "category": "In de vrijheid", "excerpt": "…", "text": "plain text, max 10000 characters" }
```
Pages have `"type": "page"` and empty date, category and excerpt. The results
page itself is left out.

---

## 11. HTML classes and CSS variables

All markup is documented with examples in `docs/output.html`. New in version 6:

**Body.** `<body class="is-page page-<file>" id="top">`, where `<file>` is the
page file without `.html` (`page-index`, `page-contact`). Paged files add
`is-paged`. Posts: `<body class="is-post post-<slug> category-<category>" id="top">`.

**Sections.** `page-section--pad-none|compact|large`, `page-section--tall`,
`page-section--v-top|center|bottom`, plus your `className` and `id`.

**Blocks.**
- `block-spacer`
- `block-breadcrumb` > `ol.breadcrumb`
- `block-search` with `block-search--icon|box|results|off`. Inside:
  - `details.site-search` > `summary.site-search__toggle`
  - `form.site-search__form`
  - `form.search-form`
  - `.search-results` > `h2.search-results__title`, `p.search-results__count`, `ol.search-results__list` > `li.search-result` (`.search-result--post|page`) > `a.search-result__title`, `time.search-result__date`, `p.search-result__excerpt`
- `block-form` with `block-form--labels-top|left`. Inside:
  - `form.form` > `p.form__field.form__field--<type>`
  - `span.form__required`, `input.form__trap`
  - `p.form__actions` > `button.block-button__link.block-button__link--primary`
- `block-social` with `block-social--left|center|right` and `block-social--follow|share`. Inside:
  - `span.social-links__label`
  - `ul.social-links` > `li` > `a.social-link.social-link--<network>`
- Image: `block-image--sized`, `block-image--left|center|right`, `a.block-image__zoom`, `a.lightbox`.
- Card: `block-card--overlay`, `block-card--linked`.
- Feed: `blog-feed--list`, `blog-feed--tiles`, `blog-feed--grouped`, `h3.blog-feed__group`, `span.blog-card__category`, `span.blog-card__more`, `nav.pagination` > `a.pagination__prev`, `ol.pagination__pages` > `a.pagination__page` / `span.pagination__current`, `a.pagination__next`.
- Menu: `li.site-menu__item`, `site-menu__item--active`, `site-menu__item--has-sub`, `ul.site-menu__sub`, `site-menu__item--link|button`, `a.site-menu__button`.
- Rich text: `span.text-primary|text-secondary|text-muted`.

**Posts.**
- `p.post-header__category`, `p.post-header__date` (with `time`), `header.post-header--date-below`
- `nav.block-breadcrumb.post-breadcrumb`
- `section.post-comments#comments` > `h2.post-comments__title`, `ol.comment-list` > `li.comment` > `p.comment__meta` (`span.comment__name`, `time.comment__date`), `div.comment__text`
- `div.giscus`
- `nav.post-nav` > `a.post-nav__prev|next` > `span.post-nav__label`, `span.post-nav__title`

**Footer.** `a.back-to-top`.

**CSS variables** (override them in `theme.css`):

| variable | set by | default |
|---|---|---|
| `--page-width` | `theme.pageWidth` (global.css) | `1100px` |
| `--link-arrow` | site-base.css | `" →"` (after "Read more" links) |
| `--breadcrumb-separator` | site-base.css | `"»"` |
| `--section-min-height` | `section.style.minHeight` (inline) | |
| `--section-bg-position` | `section.style.bgPosition` (inline) | `center` |
| `--image-max-width` | `image.maxWidth` (inline) | |
| `--card-ratio` | `card.ratio` (inline) | `1 / 1` for overlay |
| `--feed-ratio` | `blog-feed.imageRatio` (inline) | the layout's own |

```css
/* theme.css */
:root { --link-arrow: " »"; --breadcrumb-separator: "›"; }
.page-contact .page-section { background: #f6f1ea; }
.category-onderweg .post-header__title { color: var(--secondary-color); }
```

---

## 12. Tools: CLI, checker and tests

```
npm install                       # once: installs jsdom (dev only)
npm run compile -- site.json out  # build every file into out/
npm run check -- site.json        # only report problems (exit code 1 on errors)
npm test                          # determinism, migration and feature tests
node tools/compile.mjs <site.json> [outDir] [--check] [--write-json] [--clean] [--quiet]
```
- `--write-json` also rewrites `site.json` in its cleaned form (stable ids, defaults filled in).
- `--clean` first removes Pebble's own files from `outDir` (pages made by
  Pebble, `blog/*.html`, `site.json`, `global.css`, `theme.css`,
  `search-index.json`, `pebble.js`), so pages that no longer exist disappear.
  Other files, such as `assets/` and `CNAME`, are kept.
- `lib/site-check.js` (`PebbleCheck.explain(raw, normalizedSite)`) is shared by
  the CLI and the playground. Besides every value Pebble would change, it
  warns about:
  - a feed category that doesn't exist
  - `perPage` outside a page
  - search blocks without a results page
  - a form without `action` or `email`
  - share buttons without `siteUrl`
  - embed links starting with `/`
  - incomplete giscus settings
  - category pages that don't exist
  - more than 3 custom fonts
  - reserved `-page-N` names
  - an anchor used twice on one page
  - invalid parents, times and categories

---

## 13. Checklist for updating the migrated website

For `Brink-Thomas/hello` (Dutch storytelling blog). `docs/examples/stories.json`
is a complete example that uses every feature listed here.

1. `"version": 6`, `"siteUrl": "https://www.thepath2freedom.org/"`, `"language": "nl"`.
2. Move `typography.customFont` into `customFonts` and use a Google Fonts
   **link** with the weights the old site used.
3. `theme.pageWidth` to match the old content width.
4. `settings.categories` from the old categories. Set each post's `category`
   and give each category a page with a filtered `blog-feed`.
5. Set each post's `time` from the old publish time, and
   `blog.showTime: true`, `blog.datePrefix: "Gepubliceerd op"`, and
   `datePosition`/`showCover` as on the old site.
6. Sub-pages: set `parent` and `menu.submenus: true`. Put the CTA item in
   `menu.links` with `"style": "button"`.
7. Blog page: `blog-feed` with `perPage` (pages become `blog-page-2.html` …),
   and the `layout`/`showExcerpt`/`showReadMore` of the old list.
8. Search: one page (e.g. `zoeken.html`) with `{"type":"search","data":{"mode":"results"}}`,
   and a `{"type":"search","data":{"mode":"icon"}}` in the header.
9. Old comments go into `post.comments`. Optionally set up giscus.
10. Contact page: a `form` block with the form service URL in `action`.
11. Embeds: write internal links as `{{root}}page.html` and remove leading `/`.
12. Text: `<sup>`, colour spans (`text-primary` …) and `<p><br></p>` instead of
    inline styles.
13. Section anchors and classes in place of old CSS ids. Body classes
    (`page-…`, `post-…`, `category-…`) for page-specific CSS in `customCss`.
14. Run `npm run check -- site.json` until it reports nothing but info, then
    `npm run compile -- site.json <repo>` or open the site in Pebble and publish.
