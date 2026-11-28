/* ==========================================================================
   PebbleCheck — explains, in plain words, what Pebble removes or changes
   when it reads a site.json. Used by the docs playground and by
   `node tools/compile.mjs --check`.

     explain(raw, site) → [{ level: 'error' | 'warn' | 'info', path, msg }]
       raw   the parsed site.json as written
       site  PebbleState.normalizeSite(raw) (with PebbleCompiler.withExcerpts)

   'error' = a part is removed (a page, a block) · 'warn' = a value is
   replaced or dropped · 'info' = worth knowing, nothing lost.
   ========================================================================== */

(function () {
  'use strict';

  const S = window.PebbleState;
  const D = window.PebbleDesign;

  const isObj = (v) => !!v && typeof v === 'object' && !Array.isArray(v);
  const show = (v) => (typeof v === 'string' ? JSON.stringify(v.length > 60 ? v.slice(0, 57) + '…' : v) : JSON.stringify(v));
  const TOP_KEYS = ['generator', 'version', 'settings', 'blogPage', 'pages', 'posts', 'header', 'footer'];

  function explain(raw, site) {
    const out = [];
    const add = (level, path, msg) => out.push({ level, path, msg });

    /** Compare a value she wrote with the value Pebble keeps. */
    function cmp(a, b, path, { html = false } = {}) {
      if (a === undefined) return;                       // left out: the default is used
      if (Array.isArray(a) && Array.isArray(b)) {
        if (a.length > b.length) add('warn', path, `${a.length - b.length} of ${a.length} items were invalid (or duplicates) and are removed.`);
        else if (a.length === b.length) a.forEach((x, i) => cmp(x, b[i], `${path}[${i}]`));
        return;
      }
      if (isObj(a) && isObj(b)) {
        for (const k of Object.keys(a)) {
          if (!(k in b)) add('warn', `${path}.${k}`, 'Unknown field: removed.');
          else cmp(a[k], b[k], `${path}.${k}`, { html: k === 'html' });
        }
        return;
      }
      if (isObj(a) !== isObj(b) || Array.isArray(a) !== Array.isArray(b)) {
        add('warn', path, `Wrong type: replaced by ${show(b)}.`);
        return;
      }
      if (a === b || String(a) === String(b)) return;    // "16" and 16 are the same
      if (typeof a === 'string' && typeof b === 'string' && a.trim().toLowerCase() === b.trim().toLowerCase()) return;  // #ABCDEF, extra spaces
      if (html) add('info', path, 'Rich text was cleaned: tags or attributes Pebble doesn’t allow were removed.');
      else if (b === '' && a) add('warn', path, `${show(a)} isn’t allowed here (not a safe address, colour, slug or option): removed.`);
      else add('warn', path, `${show(a)} isn’t allowed: Pebble uses ${show(b)}.`);
    }

    const anchors = new Map();

    function cmpSections(rawSections, sections, path, kind) {
      if (rawSections !== undefined && !Array.isArray(rawSections)) { add('error', path, '"sections" must be a list.'); return; }
      const list = (rawSections || []).filter(Boolean);
      if (!list.length && rawSections) add('info', path, 'No sections: Pebble adds one empty section.');
      list.forEach((rs, si) => {
        const s = sections[si];
        const p = `${path}[${si}]`;
        if (!s) return;
        cmp(rs.style, s.style, `${p}.style`);
        if (s.style.anchor) {
          if (anchors.has(`${path.split('.')[0]}|${s.style.anchor}`)) add('warn', `${p}.style.anchor`, `"${s.style.anchor}" is used twice on this page: ids must be unique.`);
          anchors.set(`${path.split('.')[0]}|${s.style.anchor}`, true);
        }
        const rawCols = Array.isArray(rs.columns) ? rs.columns : [];
        if (!rawCols.length) add('warn', `${p}.columns`, 'A section needs at least one column: Pebble adds an empty one.');
        if (rawCols.length > S.MAX_COLUMNS) add('warn', `${p}.columns`, `More than ${S.MAX_COLUMNS} columns: the extra columns (and their blocks) are removed.`);
        const sum = rawCols.slice(0, S.MAX_COLUMNS).reduce((n, c) => n + (Number(c && c.width) || 0), 0);
        if (rawCols.length && Math.round(sum) !== 100) add('info', `${p}.columns`, `Column widths add up to ${sum || 'nothing'}: Pebble scales them to 100 (now ${s.columns.map((c) => c.width).join(' / ')}).`);
        rawCols.slice(0, S.MAX_COLUMNS).forEach((rc, ci) => {
          const c = s.columns[ci];
          const cp = `${p}.columns[${ci}]`;
          if (!c || !rc) return;
          cmp(rc.style, c.style, `${cp}.style`);
          let bi = 0;
          (Array.isArray(rc.blocks) ? rc.blocks : []).forEach((rb, ri) => {
            const bp = `${cp}.blocks[${ri}]`;
            const type = rb && S.BLOCK_TYPES[rb.type];
            if (!type) { add('error', bp, `Unknown block type ${show(rb && rb.type)}: the block is removed. Use one of: ${Object.keys(S.BLOCK_TYPES).join(', ')}.`); return; }
            if (type.regions && !type.regions.includes(kind)) { add('error', bp, `A "${rb.type}" block can only be used in the header or footer: removed.`); return; }
            const b = c.blocks[bi++];
            if (rb.colSpan !== undefined && Number(rb.colSpan) !== b.colSpan) add('warn', `${bp}.colSpan`, `colSpan must be 1–12: Pebble uses ${b.colSpan}.`);
            if (rb.className !== undefined && rb.className !== b.className) add('warn', `${bp}.className`, `Class names are lowercase letters, digits and dashes (max 3): Pebble keeps ${show(b.className)}.`);
            if (rb.data !== undefined && !isObj(rb.data)) add('warn', `${bp}.data`, '"data" must be an object: defaults used.');
            else cmp(rb.data, b.data, `${bp}.data`);
            blockRules({ ...b, rawData: rb.data }, bp, kind);
          });
        });
      });
    }

    /** Checks that need the whole site (links between parts). */
    function blockRules(b, path, kind) {
      const d = b.data;
      if (b.type === 'blog-feed' && d.category && !S.categoryOf(site, d.category)) add('warn', `${path}.data.category`, `No category "${d.category}" in settings.categories: the list will be empty.`);
      if (b.type === 'blog-feed' && d.perPage && kind !== 'page') add('info', `${path}.data.perPage`, 'Paging only works on pages; here the list just shows its first page.');
      if (b.type === 'search' && d.mode !== 'results' && !searchPage) add('warn', `${path}.data.mode`, 'There is no page with a search block in "results" mode, so this search box is left out. Add one (e.g. zoeken.html / search.html).');
      if (b.type === 'search' && d.mode === 'results' && kind !== 'page') add('warn', `${path}.data.mode`, 'Search results belong on a page, not in the header, footer or a post.');
      if (b.type === 'form' && !d.action && !d.email) add('warn', `${path}.data`, 'The form has no "action" (a form service URL) and no "email": its button is disabled.');
      if (b.type === 'form' && !d.action && d.email) add('info', `${path}.data`, 'Without a form service ("action"), the form opens the visitor’s e-mail program (mailto:). A service such as Formspree or Web3Forms works better.');
      if (b.type === 'social' && d.mode === 'share' && !site.settings.siteUrl) add('warn', `${path}.data.mode`, 'Share links need settings.siteUrl (the website’s address): left out until it is set.');
      if (b.type === 'social' && d.mode === 'follow' && !d.links.length) add('info', `${path}.data.links`, 'No follow links: the block shows nothing.');
      if (b.type === 'embed' && /\b(href|src|action)=["']\//i.test(d.code)) add('info', `${path}.data.code`, 'Links starting with "/" point to the domain root and break on username.github.io/repo/ addresses. Use relative links or {{root}}.');
      if (b.type === 'menu' && d.links.some((l) => l.type === 'search') && !searchPage) add('warn', `${path}.data.links`, 'The menu’s search item needs a page with a search block in "results" mode: left out until there is one.');
      if (b.type === 'form') {
        const copy = d.fields.find((f) => f.role === 'copy-to-sender');
        const rawFields = Array.isArray(b.rawData && b.rawData.fields) ? b.rawData.fields : [];
        rawFields.forEach((f, i) => { if (f && f.role && f.role !== 'copy-to-sender') add('warn', `${path}.data.fields[${i}].role`, `${show(f.role)} isn’t a role: use "copy-to-sender" (tick boxes only) or leave it out.`); else if (f && f.role === 'copy-to-sender' && f.type !== 'checkbox') add('warn', `${path}.data.fields[${i}].role`, '"copy-to-sender" only works on a tick box ("type": "checkbox"): removed.'); });
        if (copy && !d.action) add('warn', `${path}.data.fields`, `The “${copy.label}” tick box is hidden: without a form service ("action") the form only opens the visitor’s mail program, which can’t send a copy.`);
        if (copy && d.action) {
          const service = /formspree\.io/i.test(d.action) ? 'Formspree' : /web3forms\.com/i.test(d.action) ? 'Web3Forms' : 'The form service';
          add('info', `${path}.data.fields`, `${service} sends the visitor a copy only through its auto-reply, switched on in the service’s dashboard (a paid plan at Formspree and Web3Forms); it goes to the field named "email". The tick box itself is sent along as a normal field.`);
          if (!d.fields.some((f) => f.name === 'email' && f.type === 'email')) add('warn', `${path}.data.fields`, 'A copy for the visitor needs an e-mail field named "email" ({"type": "email", "name": "email"}).');
        }
      }
    }

    if (!isObj(raw)) { add('error', '', 'The file must contain one JSON object ( { … } ).'); return out; }
    if (raw.generator !== 'Pebble') add('error', 'generator', 'Must be "Pebble". Without it Pebble won’t recognise the repository as a Pebble website.');
    if (raw.version !== S.VERSION) add(D.toInt(raw.version, 0) > S.VERSION ? 'warn' : 'info', 'version', D.toInt(raw.version, 0) > S.VERSION
      ? `Made for a newer Pebble (version ${raw.version}); this Pebble reads version ${S.VERSION} and may drop newer fields.`
      : `Version ${raw.version || '(none)'}: Pebble upgrades it to ${S.VERSION} and writes version ${S.VERSION} on the next save.`);
    for (const k of Object.keys(raw)) if (!TOP_KEYS.includes(k)) add('warn', k, 'Unknown top-level field: removed.');

    const searchPage = site.pages.find((p) => S.blocksOf(p).some((b) => b.type === 'search' && b.data.mode === 'results'));

    if (raw.settings !== undefined) {
      if (!isObj(raw.settings)) add('warn', 'settings', '"settings" must be an object: defaults used.');
      else {
        const rs = raw.settings;
        const st = site.settings;
        for (const k of Object.keys(rs)) if (!(k in st) && k !== 'customFont') add('warn', `settings.${k}`, 'Unknown setting: removed.');
        cmp(rs.siteName, st.siteName, 'settings.siteName');
        if (rs.siteUrl !== undefined && rs.siteUrl && !st.siteUrl) add('warn', 'settings.siteUrl', `${show(rs.siteUrl)} isn’t a website address (https://www.example.com/): removed.`);
        if (rs.language !== undefined && rs.language !== st.language) add('warn', 'settings.language', `${show(rs.language)} isn’t a language code like "nl" or "en-GB": Pebble uses "${st.language}".`);
        if (!D.LANGUAGES[D.baseLanguage(st.language)]) add('info', 'settings.language', `Pebble has no built-in texts for "${st.language}": dates use the browser’s ${st.language} format and texts are English unless set in settings.labels.`);
        cmp(rs.dateFormat, st.dateFormat, 'settings.dateFormat');
        if (isObj(rs.labels)) {
          for (const [k, v] of Object.entries(rs.labels)) {
            if (!D.LABEL_KEYS.includes(k)) add('warn', `settings.labels.${k}`, `Unknown label: removed. Labels: ${D.LABEL_KEYS.join(', ')}.`);
            else if (!(k in st.labels)) add('info', `settings.labels.${k}`, `Same as the built-in text for "${st.language}" (or empty): not stored.`);
          }
        }
        cmp(rs.theme, st.theme, 'settings.theme');
        cmp(rs.branding, st.branding, 'settings.branding');
        cmp(rs.hero, st.hero, 'settings.hero');
        if (rs.hero && rs.hero.enabled && !st.hero.enabled) add('warn', 'settings.hero.enabled', 'The hero photo needs a valid "src": switched off.');
        cmp(rs.blog, st.blog, 'settings.blog');
        cmp(rs.header, st.header, 'settings.header');
        if (st.header.sticky !== 'none' && st.hero.enabled && st.hero.position === 'behind') add('info', 'settings.header.sticky', 'A header with a hero photo behind it doesn’t stay on screen (it would cover half the window): sticky is ignored.');
        if (st.header.sticky === 'menu' && !site.header.sections.some((sec) => sec.columns.some((col) => col.blocks.some((x) => x.type === 'menu')))) add('info', 'settings.header.sticky', 'There is no menu block in the header: "menu" works like "all".');
        if (rs.redirects !== undefined && !Array.isArray(rs.redirects)) add('warn', 'settings.redirects', '"redirects" must be a list: removed.');
        if (Array.isArray(rs.redirects)) {
          const docFiles = new Set([...site.pages.map((x) => x.file), ...site.posts.map((x) => x.file)]);
          const seen = new Set();
          rs.redirects.forEach((r, i) => {
            const p = `settings.redirects[${i}]`;
            if (!isObj(r)) { add('error', p, 'Each redirect is { "from": "/old/address", "to": "page.html" }: removed.'); return; }
            for (const k of Object.keys(r)) if (k !== 'from' && k !== 'to') add('warn', `${p}.${k}`, 'Unknown field: removed.');
            const segs = S.redirectSegments(r.from);
            if (!segs) { add('error', `${p}.from`, `${show(r.from)} can’t be a redirect: start with "/", no "?", "#", spaces, "." or ".." folders, no folder ending in ".html", not the root, at most 10 levels, and not starting with ${S.RESERVED_ROOT.join(', ')}. Removed.`); return; }
            const from = `/${segs.join('/')}`;
            if (seen.has(from)) { add('error', `${p}.from`, `"${from}" is listed twice: this one is removed.`); return; }
            seen.add(from);
            if (docFiles.has(`${from.slice(1)}.html`)) { add('error', `${p}.from`, `"${from}" collides with the page ${from.slice(1)}.html (both answer to that address): removed.`); return; }
            const to = String(r.to ?? '').trim();
            if (!st.redirects.some((x) => x.from === from)) add('error', `${p}.to`, `${show(r.to)} isn’t a page or post of this website (optionally with #anchor) or a full https:// address: removed.`);
            else if (r.from !== from) add('info', `${p}.from`, `Written as "${from}".`);
            else if (to !== r.to) add('info', `${p}.to`, 'Spaces around the address are removed.');
          });
          if (rs.redirects.length > 500) add('warn', 'settings.redirects', 'More than 500 redirects: the rest are removed.');
        }
        cmp(rs.comments, st.comments, 'settings.comments');
        const c = st.comments;
        if (c.provider === 'giscus' && !(c.repo && c.repoId && c.category && c.categoryId)) add('warn', 'settings.comments', 'giscus needs repo, repoId, category and categoryId (from giscus.app): new comments stay off until all four are set.');
        if (Array.isArray(rs.categories)) {
          rs.categories.forEach((rc, i) => {
            const kept = rc && st.categories.find((x) => x.slug === rc.slug);
            if (!kept) add('error', `settings.categories[${i}]`, `${show(rc && rc.slug)} isn’t a valid (or is a duplicate) slug: lowercase letters, digits and dashes. Removed.`);
            else if (rc.page && !kept.page) add('warn', `settings.categories[${i}].page`, `${show(rc.page)} isn’t one of the pages: cleared.`);
          });
        }
        if (isObj(rs.typography)) {
          const ty = rs.typography;
          const list = Array.isArray(ty.customFonts) ? ty.customFonts : ty.customFont ? [ty.customFont] : [];
          if (list.length > st.typography.customFonts.length) add('warn', 'settings.typography.customFonts', `${list.length - st.typography.customFonts.length} font(s) aren’t Google Fonts Pebble can use (or more than 3): removed.`);
          if (ty.customFont) add('info', 'settings.typography.customFont', 'customFont (version 5) is now customFonts: [ … ] (up to 3); Pebble moves it over.');
          if (isObj(ty.styles)) {
            for (const [k, v] of Object.entries(ty.styles)) {
              if (!st.typography.styles[k]) { add('warn', `settings.typography.styles.${k}`, 'Unknown text style: removed (use title, heading, subheading, paragraph, small).'); continue; }
              cmp(v, st.typography.styles[k], `settings.typography.styles.${k}`);
            }
          }
        }
      }
    }

    const seen = new Set();
    const docs = (list, key, re, kind) => {
      if (list === undefined) return;
      if (!Array.isArray(list)) { add('error', key, `"${key}" must be a list.`); return; }
      list.forEach((rp, i) => {
        const p = `${key}[${i}]`;
        if (!rp || !re.test(rp.file || '')) {
          add('error', `${p}.file`, `${show(rp && rp.file)} isn’t a valid file name: the ${kind} is removed. Use lowercase letters, digits and dashes, ending in .html${kind === 'post' ? ', inside blog/ (e.g. "blog/my-post.html")' : ' (e.g. "about-us.html")'}.`);
          return;
        }
        if (['header.html', 'footer.html'].includes(rp.file)) { add('error', `${p}.file`, `"${rp.file}" is reserved: the page is removed.`); return; }
        if (kind === 'page' && S.PAGED_FILE_RE.test(rp.file)) { add('error', `${p}.file`, `Names ending in -page-<number>.html are reserved for the extra pages of paged blog lists: the page is removed.`); return; }
        if (seen.has(rp.file)) { add('error', `${p}.file`, `"${rp.file}" is used twice: this one is removed.`); return; }
        seen.add(rp.file);
        const doc = (kind === 'post' ? site.posts : site.pages).find((d) => d.file === rp.file);
        if (!doc) return;
        for (const k of Object.keys(rp)) if (!(k in doc)) add('warn', `${p}.${k}`, 'Unknown field: removed.');
        cmp(rp.title, doc.title, `${p}.title`);
        if (kind === 'page' && rp.parent && rp.parent !== doc.parent) add('warn', `${p}.parent`, `${show(rp.parent)} can’t be the parent: it must be another top-level page (one level of sub-pages). Cleared.`);
        if (kind === 'post') {
          if (rp.date !== undefined && rp.date !== doc.date) add('warn', `${p}.date`, `Dates are written YYYY-MM-DD: Pebble uses ${doc.date}.`);
          if (rp.time !== undefined && rp.time && rp.time !== doc.time) add('warn', `${p}.time`, 'Times are written HH:MM (24 hours): removed.');
          if (rp.category && rp.category !== doc.category) add('warn', `${p}.category`, `No category "${rp.category}" in settings.categories: cleared.`);
          cmp(rp.thumbnail, doc.thumbnail, `${p}.thumbnail`);
          if (Array.isArray(rp.comments) && rp.comments.length > doc.comments.length) add('warn', `${p}.comments`, `${rp.comments.length - doc.comments.length} comment(s) without text are removed.`);
        }
        cmpSections(rp.sections, doc.sections, `${p}.sections`, kind);
      });
    };
    docs(raw.pages, 'pages', S.PAGE_FILE_RE, 'page');
    docs(raw.posts, 'posts', S.POST_FILE_RE, 'post');
    if (!Array.isArray(raw.pages) || !raw.pages.some((p) => p && p.file === 'index.html')) add('warn', 'pages', 'There is no "index.html" (the homepage): Pebble adds an empty one.');
    if (raw.blogPage && raw.blogPage !== site.blogPage) add('warn', 'blogPage', `${show(raw.blogPage)} isn’t one of the pages: cleared.`);
    if (site.posts.length && !S.blogPageFile(site)) add('info', 'blogPage', 'There are posts but no page lists them. Add a "blog-feed" block to a page (e.g. blog.html).');
    for (const r of ['header', 'footer']) {
      if (raw[r] === undefined) add('info', r, `No ${r}: Pebble uses its default ${r === 'header' ? '(website name + menu)' : '(a copyright line)'}.`);
      else if (isObj(raw[r])) cmpSections(raw[r].sections, site[r].sections, `${r}.sections`, r);
    }
    return out;
  }

  window.PebbleCheck = { explain };
})();
