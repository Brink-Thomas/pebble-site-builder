# Pebble site.json version 7: fixes and new features

This file lists every bug fix, field, class and behaviour added in
**site.json version 7**, after `CHANGELOG-features.md` (version 6). It is
written for people and for AIs that update an existing site.json (for example
the migrated website `Brink-Thomas/hello`, branch `dev`). Names and values are
exact. Anything not listed here works as in version 6.

Contents:

1. [Rules that did not change](#1-rules-that-did-not-change)
2. [Upgrading from version 6](#2-upgrading-from-version-6)
3. [Bugs fixed](#3-bugs-fixed)
4. [Decisions: the options per gap](#4-decisions-the-options-per-gap)
5. [Reference: settings](#5-reference-settings)
6. [Reference: blocks and sections](#6-reference-blocks-and-sections)
7. [Reference: labels](#7-reference-labels)
8. [Redirects (generated files)](#8-redirects-generated-files)
9. [HTML classes and CSS](#9-html-classes-and-css)
10. [Checker messages](#10-checker-messages)
11. [Checklist for updating the migrated website](#11-checklist-for-updating-the-migrated-website)

---

## 1. Rules that did not change

- The output is plain static HTML, and every page works without JavaScript.
  The only scripts are optional: `pebble.js` (search results) and giscus.
- The same site.json always compiles to exactly the same files.
- Unknown fields are removed and invalid values get their default. Run
  `npm run check -- site.json` or use the playground to see each change.
- Version 6 files keep working and keep their output. Every new field's
  default gives the version 6 result.

## 2. Upgrading from version 6

Set `"version": 7`. If you leave it at 6, Pebble upgrades the file and writes
7 on the next save.

`migrate()` in `lib/site-state.js` has nothing to move: version 7 only adds
fields. The new defaults keep the version 6 output:

| Field | Default | Version 6 behaviour it keeps |
|---|---|---|
| `settings.blog.commentCount` | `true` | `Reacties (2)` |
| `settings.blog.commentShowTime` | `true` | the comment time is shown |
| `settings.blog.commentDateFormat` | `""` | comments use `settings.dateFormat` |
| `settings.blog.prevNextPosition` | `"after-comments"` | previous/next below the comments |
| `settings.blog.prevNextStyle` | `"labels"` | "Previous"/"Next" above the titles |
| `settings.header.sticky` | `"none"` | the header scrolls away |
| `settings.redirects` | `[]` | no redirect files |
| `blog-feed.dateFormat` / `datePosition` / `pagerStyle` | `""` / `"above"` / `"words"` | as before |
| `search.icon` / `search.dateFormat` | `"outline"` / `""` | as before |
| `section.style.heightMode` | `"min"` | `minHeight` is a minimum |
| `menu.links[].type` | `"link"` | ordinary links |
| `form.fields[].role` | `""` | ordinary fields |

The three bug fixes (§3) change only `global.css`.

---

## 3. Bugs fixed

All three fixes are in `lib/site-base.css`, which ends up in `global.css`.
Each has a test in `tools/test.mjs` ("Bugs (round 2)"). **Remove the
workarounds from customCss**: they are no longer needed.

### B1. A portrait photo stretched its tile
Cause: a box with `aspect-ratio` grows to fit its content unless it clips it.
A 1067×1600 photo made `.blog-card__media` taller, which in a 251 px wide
tile meant 377 px instead of 251 px.

Fix: the boxes that give photos a shape now clip them, and the photo fills
the box.
```css
.blog-card__media, .block-card__media, .block-image--cropped .block-image__media { overflow: hidden; min-height: 0; }
.blog-card__media img, .block-card__media img { width: 100%; height: 100%; object-fit: cover; }
```
This holds for every layout: grid, list, tiles, the card's stacked and
overlay layouts, and cropped photos. It was checked in a browser with portrait
and landscape photos mixed: tiles stay 251×251 and list photos 192×128.

Workaround to remove:
- `.blog-feed--tiles .blog-card { aspect-ratio: 1; overflow: hidden; }`
- `.blog-feed--tiles .blog-card__media { position: absolute; inset: 0; … }`
- `.blog-feed--tiles .blog-card__media img { … }`

### B2. On phones, the menu opened behind the page
Cause: `.section-columns` has `position: relative; z-index: 1`. Inside the
header that creates a stacking context, so the columns of later sections in
`<main>` were painted on top of the phone menu panel.

Fix:
```css
.site-header { position: relative; z-index: 40; border-bottom: 1px solid var(--line-color); }
```
The header now paints above `<main>`, and with it everything inside it: the
phone menu, the drop-downs and the search pop-up. It was checked in a browser
at 388 px wide. With the fix, every point of the open panel shows the menu;
without it, `<main>` showed through.

Workaround to remove: `.site-header { position: relative; z-index: 40; }`.

### B3. Long one-word titles overflowed tiles
Fix:
```css
.blog-card__title, .block-card__title, .post-header__title, .post-nav__title, .search-result__title { overflow-wrap: anywhere; }
```
Workaround to remove: `overflow-wrap: anywhere` on `.blog-feed--tiles .blog-card__title`.

---

## 4. Decisions: the options per gap

Options are weighed on: static output only, works without JavaScript,
deterministic output, editor UX, and backwards compatibility.
**★ = implemented.**

### G1. A date format per place
- ★ **A. A `dateFormat` field per place** (`""` = the site default):
  `blog-feed.dateFormat`, `search.dateFormat` (results page and search
  index), `settings.blog.commentDateFormat`. The post header keeps
  `settings.dateFormat`.
  - Static and deterministic.
  - Editor UX: one select where the dates are shown.
  - Backwards compatible: `""` keeps version 6.
- B. One map, `settings.dateFormats: { feed, post, comments, search }`.
  - Editor UX: a block can't differ from another block.

### G2. The comment count
- ★ **A. `settings.blog.commentCount` (true/false) plus `{n}` in
  `labels.comments`, with a singular `labels.commentsOne`.**
  - Without `{n}`, the count is added as ` (n)` when `commentCount` is true.
  - With `{n}`, the number goes where `{n}` is and nothing is added.
  - Backwards compatible: the default `true` keeps `Reacties (2)`.
- B. Only `{n}` in the label.
  - Changes every version 6 site, since the default label has no `{n}`.
- Comment times: `post.comments[].time` was already shown. It can now be
  turned off with `settings.blog.commentShowTime: false`.

### G3. Singular texts
- ★ **A. Singular labels `searchResultsOne` and `commentsOne`**, used when
  `{n}` is 1. Built in for en/nl/de/fr/es. If you change a plural label but
  not its singular, the singular follows your plural.
  - Static and deterministic; `pebble.js` also uses the singular.
- B. Plural rules per language (`Intl.PluralRules`).
  - Needs JavaScript at build time and differs between engines.
  - Two forms are enough for the five built-in languages.

### G4. Previous / next: place and look
- ★ **A. `settings.blog.prevNextPosition` (`"after-comments"` |
  `"before-comments"`) and `prevNextStyle` (`"labels"` | `"titles"`).**
  - `titles` shows only the titles, in italics, with « and ». The words
    "Previous"/"Next" stay in the HTML, visually hidden, for screen readers.
  - Static, no JavaScript.
- B. Only a CSS recipe (flex `order`).
  - Fragile: it is the workaround that's in customCss now.

### G5. Search inside the menu
- ★ **A. A menu item `{ "type": "search" }` in `menu.links`.**
  - Its place in the list sets its place in the menu.
  - On desktop it is the same `details.site-search` pop-up. In the open phone
    menu it is a search box (a second form, shown only on phones).
  - No `display: contents`. No JavaScript (as before, `pebble.js` only fills
    in the results).
- B. `menu.searchPosition: "start" | "before-links" | "end"`.
  - Less exact than a place in the list.

### G6. The contact form without a form service
You chose **B + C**.
- A. An endpoint on Pebble's Worker (`POST /form/<site>`). **Not built.**
  - The Worker today only exchanges sign-in tokens and has no storage.
  - It would need stored per-site addresses with a check that the address is
    really yours, an e-mail service, Turnstile and abuse limits.
  - This can be a project of its own later.
- ★ **B. `role: "copy-to-sender"` on a tick box, plus docs and editor help per
  service.** What the services really do, checked in their documentation:
  - **Formspree** sends a copy to the visitor only as its *auto-response*.
    You switch it on in the form's dashboard (Workflow → Auto Response;
    Professional and Business plans). It is sent to the field named
    `email`. There is no form field that turns it on per message. A `_cc`
    field isn't documented.
  - **Web3Forms** sends a copy only as its *autoresponder*. You switch it on
    in Form Settings (Pro). It goes to the field named `email`. Its
    `ccemail` field takes fixed addresses only, not the visitor's.

  So no hidden field exists that a tick box could switch on. Pebble marks the
  tick box (`form__field--copy-to-sender`) and sends it as a normal field
  (`kopie=yes`), so you can see who asked. The checker explains that the copy
  itself is the service's auto-reply, and warns when there is no
  `{"type": "email", "name": "email"}` field.
- ★ **C. In `mailto:` mode (no `action`), a `copy-to-sender` tick box is left
  out.** The checker warns. Other tick boxes stay: in `mailto:` mode their
  value does appear in the e-mail text.

### G7. Redirects from the old addresses
You chose `from/index.html`.
- ★ **A. `settings.redirects: [{ "from", "to" }]`.** Pebble writes a static
  file at `<from>/index.html` with a meta refresh, a canonical link and a
  visible link.
  - GitHub Pages serves it for `/old/address` (after its own 301 to
    `/old/address/`) and for `/old/address/`.
  - An old address that also has deeper old addresses under it works.
  - Relative links are correct at any depth. Sync removes files taken off
    the list, and collisions are dropped and reported.
- B. `<from>.html`. One hop fewer, but `/old/address/` with a slash would
  break.

### G8. A header that stays on screen
- ★ **A. `settings.header.sticky: "none" | "menu" | "all"`**, CSS only
  (`position: sticky`, desktop ≥ 721 px).
  - With `"menu"`, the header sections above the one with the menu block go
    in `<div class="site-header-intro">` before the `<header>`, and the
    `<header>` (from the menu's section on) sticks.
  - Works with B2: the header has z-index 40.
- B. Fixed position with a JavaScript scroll listener. Rejected: it needs
  JavaScript and jumps.

### G9. Small styling hooks (all cheap, all built)
- ★ `blog-feed.pagerStyle: "words" | "arrows"`.
- ★ `blog-feed.datePosition: "above" | "below"`.
- ★ `section.style.heightMode: "min" | "exact"`.
- ★ `search.icon: "outline" | "solid"`, and `icon` on a menu search item.

---

## 5. Reference: settings

New and changed fields in `settings` (defaults shown):

```json
"settings": {
  "header": { "sticky": "none" },
  "blog": {
    "prevNextPosition": "after-comments",
    "prevNextStyle": "labels",
    "commentDateFormat": "",
    "commentShowTime": true,
    "commentCount": true
  },
  "redirects": []
}
```
(The other `blog` fields from version 6 stay as they were.)

### settings.header.sticky
| value | effect (desktop, ≥ 721 px wide; phones always scroll) |
|---|---|
| `"none"` | The header scrolls away (default). |
| `"menu"` | The header sections above the first section with a `menu` block scroll away. They are rendered in `<div class="site-header-intro">` before the `<header>`. The `<header>` from the menu's section on stays at the top. Without a menu block it works like `"all"`. |
| `"all"` | The whole header stays at the top. |

- With a sticky header and `hero.position: "below"`, the hero photo is
  rendered after the `<header>` (it scrolls away).
- With `hero.position: "behind"`, sticky is ignored.
- Output: `<header class="site-header site-header--sticky">`.
```json
"header": { "sticky": "menu" }
```

### settings.blog: new fields
| field | values | default | effect |
|---|---|---|---|
| `prevNextPosition` | `"after-comments"` \| `"before-comments"` | `"after-comments"` | Where `nav.post-nav` goes on a post. |
| `prevNextStyle` | `"labels"` \| `"titles"` | `"labels"` | `titles`: only the titles, italic, as `« Title` and `Title »`. The words are visually hidden. Adds `post-nav--titles`. |
| `commentDateFormat` | `""` \| `"long"` \| `"short"` \| `"numeric"` | `""` | Date format of comments. `""` = `settings.dateFormat`. |
| `commentShowTime` | boolean | `true` | Show `comments[].time` after the date (`… om 21:33`). |
| `commentCount` | boolean | `true` | Add ` (n)` to the comments heading, unless the label contains `{n}` (see §7). |

```json
"blog": { "prevNextPosition": "before-comments", "prevNextStyle": "titles",
          "commentDateFormat": "numeric", "commentShowTime": false, "commentCount": false }
```
Output with these values:
```html
<nav class="post-nav post-nav--titles" aria-label="Vorige / Volgende"><a class="post-nav__prev" href="../blog/mijn-eigen-sleutel.html" rel="prev"><span class="post-nav__label">Vorige</span><span class="post-nav__title">Mijn eigen sleutel</span></a></nav>
<section class="post-comments" id="comments">
  <h2 class="post-comments__title">Reacties</h2>
  <ol class="comment-list"><li class="comment"><p class="comment__meta"><span class="comment__name">Anna</span> <time class="comment__date" datetime="2026-11-04">04-11-2026</time></p>…</li></ol>
</section>
```

### settings.redirects
- Value: an array, max 500, of `{ "from": "…", "to": "…" }`. Other keys are
  removed.
- `from`: an old address, the path after the domain.
  - It starts with `/`. A trailing `/` is removed.
  - Each folder matches `^[A-Za-z0-9_~-][A-Za-z0-9._~-]{0,99}$`. Case matters
    (GitHub Pages is case-sensitive).
  - Not allowed:
    - the root `/`
    - `?`, `#` or spaces
    - `.` or `..` folders, or a folder starting with `.`
    - a folder ending in `.html` or `.htm`
    - more than 10 levels, or more than 300 characters
    - a first folder named `assets`, `site.json`, `global.css`,
      `theme.css`, `search-index.json`, `pebble.js` or `CNAME`
  - Unique: a second entry with the same `from` is removed.
  - It may not answer to the same address as a page or post. `/contact` is
    removed when `contact.html` exists, and `/blog/x` when `blog/x.html`
    exists.
- `to`: where it goes. One of:
  - a page or post file of this site, optionally with `#anchor` (anchor
    matches `^[A-Za-z0-9_-]{1,60}$`), for example `op-de-vlucht.html` or
    `blog/weer-licht.html#reacties`
  - a full `https://` (or `http://`) address
  - Anything else removes the redirect.
- The order is kept.
```json
"redirects": [
  { "from": "/mijn-verhalen", "to": "verhalen.html" },
  { "from": "/mijn-verhalen/op-de-vlucht", "to": "op-de-vlucht.html" },
  { "from": "/mijn-verhalen/in-de-vrijheid/2220193_weer-licht", "to": "blog/weer-licht.html" }
]
```
The generated files are described in §8.

---

## 6. Reference: blocks and sections

### blog-feed: new fields
| field | values | default | effect |
|---|---|---|---|
| `dateFormat` | `""` \| `"long"` \| `"short"` \| `"numeric"` | `""` | Date format on the cards. `""` = `settings.dateFormat`. |
| `datePosition` | `"above"` \| `"below"` | `"above"` | Date above or below the card title. `below` adds `blog-feed--date-below`. |
| `pagerStyle` | `"words"` \| `"arrows"` | `"words"` | `arrows`: previous/next are `‹` and `›` with `aria-label` "Vorige"/"Volgende". Adds `pagination--arrows`. |

```json
{ "type": "blog-feed", "data": { "layout": "list", "perPage": 10, "limit": 0, "dateFormat": "short", "datePosition": "below", "pagerStyle": "arrows" } }
```
```html
<a class="blog-card" href="blog/een-nieuw-begin.html"><div class="blog-card__body"><h3 class="blog-card__title">Een nieuw begin</h3><time class="blog-card__date" datetime="2026-11-03">3 nov 2026</time>…</div></a>
<nav class="pagination pagination--arrows" aria-label="Pagina’s"><a class="pagination__prev" href="index.html" rel="prev" aria-label="Vorige">‹</a><ol class="pagination__pages">…</ol><a class="pagination__next" href="index-page-3.html" rel="next" aria-label="Volgende">›</a></nav>
```

### search: new fields
| field | values | default | effect |
|---|---|---|---|
| `icon` | `"outline"` \| `"solid"` | `"outline"` | `solid`: a bold magnifier (`svg.icon.icon--solid`, stroke width 3). |
| `dateFormat` | `""` \| `"long"` \| `"short"` \| `"numeric"` | `""` | On a `results` block: the dates in the results (without JS), and `dateText` in `search-index.json` (with JS). The first results block counts. |

```json
{ "type": "search", "data": { "mode": "results", "dateFormat": "short" } }
{ "type": "search", "data": { "mode": "icon", "icon": "solid" } }
```
The results page also gets `data-label-results-one="1 resultaat voor “{q}”"`,
which `pebble.js` uses when there is one match.

### menu: search as a menu item
`menu.links` items now have a `type`:

| type | fields |
|---|---|
| `"link"` (default) | `label` (required, max 60), `href` (required), `style`: `"link"` \| `"button"` |
| `"search"` | `label` (optional, max 60; the icon's screen-reader name, default `labels.search`), `icon`: `"outline"` \| `"solid"` (default `"outline"`) |

- At most one search item. Items keep their order, after the pages. At most 6
  items in all.
- The search item needs a page with a `search` block in `results` mode. Without
  one it is left out (the checker warns).
```json
{ "type": "menu", "data": { "align": "right", "submenus": true, "links": [
  { "type": "search", "icon": "solid" },
  { "type": "link", "label": "Verhalenbundel Mozaïek", "href": "mozaiek.html", "style": "button" } ] } }
```
```html
<li class="site-menu__item site-menu__item--search">
  <details class="site-search"><summary class="site-search__toggle" aria-label="Zoeken"><svg class="icon icon--solid" …></svg></summary><form class="site-search__form" action="zoeken.html" method="get" role="search">…</form></details>
  <form class="site-search__form site-menu__search-form" action="zoeken.html" method="get" role="search">…</form>
</li>
<li class="site-menu__item site-menu__item--button"><a class="site-menu__button" href="mozaiek.html">Verhalenbundel Mozaïek</a></li>
```
(Shown on several lines here; Pebble writes it on one.) On desktop the
`details` is visible and `.site-menu__search-form` is hidden. In the phone menu
(≤ 720 px) it is the other way round, so the open panel shows a search box. A
page with a menu search item gets `pebble.js`.

### form: `role` on fields
| field | values | default |
|---|---|---|
| `fields[].role` | `""` \| `"copy-to-sender"` | `""` |

- `copy-to-sender` is only kept on `"type": "checkbox"`; on other types it
  becomes `""`.
- With `action`: rendered as a normal tick box with the extra class
  `form__field--copy-to-sender`, sent as `<name>=yes`. Formspree's and
  Web3Forms' auto-reply (switched on in their dashboard, paid) sends the copy
  to the field named `email`.
- Without `action` (`mailto:` mode): the field is left out.
```json
{ "type": "checkbox", "name": "kopie", "label": "Stuur mij een kopie", "role": "copy-to-sender" }
```
```html
<p class="form__field form__field--checkbox form__field--copy-to-sender"><label for="form-1-kopie"><input type="checkbox" id="form-1-kopie" name="kopie" value="yes"> Stuur mij een kopie</label></p>
```

### section.style.heightMode
| value | effect |
|---|---|
| `"min"` (default) | `minHeight` is a minimum: the section grows with its content. |
| `"exact"` | With `minHeight` > 0, the section is exactly that tall (`page-section--exact`, `height: var(--section-min-height)`; on phones at most 70vh). Content that doesn't fit overflows, so use it for photo banners. |

```json
{ "style": { "bgImage": "assets/images/zee.jpg", "minHeight": 420, "heightMode": "exact" }, "columns": [ { "blocks": [] } ] }
```
→ `<section class="page-section page-section--filled page-section--tall page-section--v-top page-section--exact" style="--section-min-height:420px">`

---

## 7. Reference: labels

New keys (any language; your own text max 80 characters):

| key | en | nl | de | fr | es |
|---|---|---|---|---|---|
| `searchResultsOne` | 1 result for “{q}” | 1 resultaat voor “{q}” | 1 Ergebnis für „{q}“ | 1 résultat pour « {q} » | 1 resultado para «{q}» |
| `commentsOne` | Comments | Reacties | Kommentare | Commentaires | Comentarios |
| `moved` | This page has moved to | Deze pagina is verhuisd naar | Diese Seite ist umgezogen nach | Cette page a été déplacée vers | Esta página se ha trasladado a |

Rules:
- A label with `{n}` gets the number. When the number is 1, the singular
  (`…One`) is used.
- **Singulars follow your plural.** If you change `searchResults` or
  `comments` but not its singular, the singular uses your text. So it never
  falls back to a built-in text with other wording. To get a real singular,
  set both.
- `labels.comments` with `{n}` places the count, and `commentCount` then adds
  nothing. Without `{n}`, `commentCount: true` adds ` (n)` when there are
  comments.
- As in version 6, a label equal to its default is not stored. For a singular,
  "its default" is your plural when you changed that, else the built-in
  singular.

```json
"labels": { "comments": "{n} reacties", "commentsOne": "{n} reactie" }
```
→ `<h2 class="post-comments__title">2 reacties</h2>`, and with one comment
`1 reactie`.
```json
"labels": { "comments": "Reacties" }, "blog": { "commentCount": false }
```
→ `<h2 class="post-comments__title">Reacties</h2>`

---

## 8. Redirects (generated files)

For each entry in `settings.redirects`, Pebble writes `<from without the
first />/index.html`. With `"siteUrl": "https://www.example.org/"`:

`/mijn-verhalen/in-de-vrijheid/2220193_een-nieuw-begin` →
`mijn-verhalen/in-de-vrijheid/2220193_een-nieuw-begin/index.html`:

```html
<!DOCTYPE html>
<html lang="nl">
<head>
  <meta charset="utf-8">
  <meta name="viewport" content="width=device-width, initial-scale=1">
  <meta name="generator" content="Pebble">
  <meta name="robots" content="noindex">
  <title>Een nieuw begin – Het Pad naar Vrijheid</title>
  <link rel="canonical" href="https://www.example.org/blog/een-nieuw-begin.html">
  <meta http-equiv="refresh" content="0; url=../../../blog/een-nieuw-begin.html">
</head>
<body class="is-redirect">
  <!-- Made with Pebble: a redirect from /mijn-verhalen/in-de-vrijheid/2220193_een-nieuw-begin (settings.redirects). -->
  <p>Deze pagina is verhuisd naar <a href="../../../blog/een-nieuw-begin.html">Een nieuw begin</a>.</p>
</body>
</html>
```
- Relative path: one `../` per folder of `from`, so the link works at any depth
  and on `username.github.io/repo/` addresses.
- `to` = `index.html` links to the folder root (`../../`).
- Canonical: `siteUrl` + file (`siteUrl` itself for `index.html`). Without
  `siteUrl` it is the relative path. For an outside `to` it is that address
  without `#…`.
- `#anchor` in `to` is kept in the refresh and the link.
- The title is the target page's title (for an outside address, the address),
  then ` – ` and the site name. The link text is the same title. The sentence
  before it is `labels.moved`.
- The file has `<meta name="generator" content="Pebble">`, so it counts as
  Pebble's own file.

Sync (the editor):
- On opening, Pebble also reads the redirect files listed in the published
  site.json.
- When you publish, it writes new and changed redirect files and deletes the
  ones that are no longer listed.
- Files you made yourself and that were never listed are left alone.
- `npm run compile -- site.json out` writes them too. `--clean` does not empty
  redirect folders.

---

## 9. HTML classes and CSS

New classes (all documented in `docs/output.html`):

| class | where |
|---|---|
| `site-header--sticky` | `<header>` when `settings.header.sticky` is `menu` or `all` |
| `site-header-intro` | `<div>` before the header (sticky `menu`), holding the header sections above the menu |
| `site-menu__item--search` | `<li>` of a menu search item |
| `site-menu__search-form` | the phone-only search form inside it |
| `icon--solid` | `svg.icon` of a solid search icon |
| `pagination--arrows` | `nav.pagination` with `pagerStyle: "arrows"` |
| `blog-feed--date-below` | `.blog-feed` with `datePosition: "below"` |
| `page-section--exact` | section with `heightMode: "exact"` |
| `post-nav--titles` | `nav.post-nav` with `prevNextStyle: "titles"` |
| `form__field--copy-to-sender` | `p.form__field` of a copy-to-sender tick box |
| `is-redirect` | `<body>` of a redirect file |

New CSS in `site-base.css` (besides the bug fixes in §3):
```css
@media (min-width: 721px) { .site-header--sticky { position: sticky; top: 0; background: var(--page-bg); } }
.page-section--exact { height: var(--section-min-height); }
.icon--solid { stroke-width: 3; }
.site-menu__item--search { display: flex; align-items: center; }
.site-menu__search-form { display: none; }
.pagination--arrows .pagination__prev, .pagination--arrows .pagination__next { min-width: 2.4em; text-align: center; font-size: 1.15rem; line-height: 1; }
.post-nav--titles .post-nav__label { /* visually hidden */ }
.post-nav--titles .post-nav__title { font-style: italic; font-weight: 400; }
.post-nav--titles .post-nav__prev .post-nav__title::before { content: "« "; }
.post-nav--titles .post-nav__next .post-nav__title::after { content: " »"; }
.post-nav + .post-comments { margin-top: calc(var(--block-spacing) * 2); }
@media (max-width: 720px) {
  .page-section--exact { height: min(var(--section-min-height), 70vh); }
  .site-menu__item--search { display: block; padding: 8px 0; }
  .site-menu__item--search .site-search { display: none; }
  .site-menu__search-form { display: flex; }
}
```

---

## 10. Checker messages

`lib/site-check.js`, used by the CLI and the playground, adds:

| level | path | when |
|---|---|---|
| error | `settings.redirects[i]` | an entry that isn't an object |
| warn | `settings.redirects[i].<key>` | a key other than `from`/`to` |
| error | `settings.redirects[i].from` | an invalid address (rules in §5), listed twice, or colliding with a page or post |
| error | `settings.redirects[i].to` | not a page or post of the site (with optional `#anchor`), and not an `https://` address |
| info | `settings.redirects[i].from` | the address was normalised (trailing `/` removed) |
| warn | `settings.redirects` | more than 500 entries, or not a list |
| info | `settings.header.sticky` | ignored because of `hero.position: "behind"`; or `"menu"` without a menu block (works like `"all"`) |
| warn | `….blocks[j].data.links` | a menu search item without a results page |
| warn | `….data.fields[k].role` | an unknown role, or `copy-to-sender` on a field that isn't a tick box |
| warn | `….data.fields` | a copy-to-sender box without `action` (it is hidden) |
| info | `….data.fields` | a copy-to-sender box with `action`: how the service sends copies |
| warn | `….data.fields` | a copy-to-sender box but no `{"type": "email", "name": "email"}` field |

---

## 11. Checklist for updating the migrated website

For `Brink-Thomas/hello`, branch `dev`. `docs/examples/stories.json` uses
every feature in this file.

1. Set `"version": 7`.
2. Remove the CSS workarounds for B1, B2 and B3 from `settings.customCss` (§3).
3. Dates:
   - `"dateFormat": "short"` on the `blog-feed` blocks (list and tiles).
   - `"commentDateFormat": "numeric"` and `"commentShowTime": false` in
     `settings.blog`.
   - Keep `settings.dateFormat: "long"` (post header:
     `Gepubliceerd op 21 december 2024 om 21:33`).
   - `"dateFormat": "short"` on the `search` block in `results` mode.
4. Comment heading: `"commentCount": false` in `settings.blog`, which shows
   `Reacties`.
5. Search label: no change needed. `searchResultsOne` is built in for `nl`.
   If you changed `labels.searchResults`, also set `labels.searchResultsOne`.
6. Previous/next:
   - `"prevNextPosition": "before-comments"`, `"prevNextStyle": "titles"` in
     `settings.blog`.
   - Remove the `order`/`display: none`/«» CSS from customCss.
7. Header menu: in the header's `menu` block, set
   `"links": [{ "type": "search", "icon": "solid" }, { "type": "link", "label": "Verhalenbundel Mozaïek", "href": "mozaiek.html", "style": "button" }]`.
   Remove the separate `search` block from the header and the
   `display: contents`/`order` CSS.
8. Contact form:
   - If it uses a form service, set `"role": "copy-to-sender"` on the "Stuur
     mij een kopie" tick box.
   - Make sure the e-mail field is `{"type": "email", "name": "email"}`.
   - Switch on the service's auto-reply in its dashboard (paid). Without
     that, no copy is sent.
   - Without a service, the box is hidden.
9. Redirects: turn the 38 sitemap addresses into
   `settings.redirects: [{ "from": "/mijn-verhalen/…", "to": "…html" }]`.
   - Use the path only, with no domain and no trailing `/`.
   - Run the checker: it reports any address that collides with a page.
   - Publish once in Pebble so the files are written. The CLI writes them
     too.
10. Sticky menu: `"header": { "sticky": "menu" }` in `settings` (or `"all"`
    if the header is one section).
11. Optional hooks:
    - `"pagerStyle": "arrows"` on the paged `blog-feed`, then remove the
      `font-size: 0`/`::after` CSS.
    - `"datePosition": "below"` on the list feed (title first) and
      `"above"` on the tiles.
    - `"heightMode": "exact"` on the empty photo banner, then remove the
      `height: var(--section-min-height)` CSS.
12. Run `npm run check -- site.json` until only notes ("·") remain, then
    publish.
