/* ==========================================================================
   PebbleCompiler — site.json in, static website out.

     compileToStaticHTML(site, key)   one page or post → a complete HTML file
     compileSite(site, { baseCss })   every file of the website:
                                        site.json          the state, for the editor
                                        global.css         design variables + base styles
                                        theme.css          (only if a helper wrote CSS)
                                        *.html, blog/*.html
                                        <page>-page-<n>.html  extra pages of a paged blog list
                                        search-index.json, pebble.js  (only with a search block)
                                        <old/address>/index.html      redirects (settings.redirects)

   The output is plain, readable HTML that works without JavaScript. The
   only scripts are progressive enhancements: pebble.js (search) and, if
   switched on, giscus comments. The same site always compiles to the
   same text, so only files that really changed are committed.
   ========================================================================== */

(function () {
  'use strict';

  const D = window.PebbleDesign;
  const S = window.PebbleState;
  const esc = D.escapeHtml;
  const attr = D.escapeAttr;

  /** Rich text as it goes into a page: cleaned, links adjusted for blog/ pages. */
  const rich = (html, ctx) => D.rewriteUrls(D.sanitizeRichText(html), (u) => D.toPageUrl(u, ctx.root));
  const url = (u, ctx) => attr(D.toPageUrl(u, ctx.root));

  /** Icons in published pages (Lucide 0.460.0, ISC licence), inline so no icon font is loaded. */
  const ICONS = {
    "facebook": "<path d=\"M18 2h-3a5 5 0 0 0-5 5v3H7v4h3v8h4v-8h3l1-4h-4V7a1 1 0 0 1 1-1h3z\"/>",
    "instagram": "<rect width=\"20\" height=\"20\" x=\"2\" y=\"2\" rx=\"5\" ry=\"5\"/><path d=\"M16 11.37A4 4 0 1 1 12.63 8 4 4 0 0 1 16 11.37z\"/><line x1=\"17.5\" x2=\"17.51\" y1=\"6.5\" y2=\"6.5\"/>",
    "x": "<path d=\"M22 4s-.7 2.1-2 3.4c1.6 10-9.4 17.3-18 11.6 2.2.1 4.4-.6 6-2C3 15.5.5 9.6 3 5c2.2 2.6 5.6 4.1 9 4-.9-4.2 4-6.6 7-3.8 1.1 0 3-1.2 3-1.2z\"/>",
    "linkedin": "<path d=\"M16 8a6 6 0 0 1 6 6v7h-4v-7a2 2 0 0 0-2-2 2 2 0 0 0-2 2v7h-4v-7a6 6 0 0 1 6-6z\"/><rect width=\"4\" height=\"12\" x=\"2\" y=\"9\"/><circle cx=\"4\" cy=\"4\" r=\"2\"/>",
    "youtube": "<path d=\"M2.5 17a24.12 24.12 0 0 1 0-10 2 2 0 0 1 1.4-1.4 49.56 49.56 0 0 1 16.2 0A2 2 0 0 1 21.5 7a24.12 24.12 0 0 1 0 10 2 2 0 0 1-1.4 1.4 49.55 49.55 0 0 1-16.2 0A2 2 0 0 1 2.5 17\"/><path d=\"m10 15 5-3-5-3z\"/>",
    "tiktok": "<path d=\"M9 18V5l12-2v13\"/><circle cx=\"6\" cy=\"18\" r=\"3\"/><circle cx=\"18\" cy=\"16\" r=\"3\"/>",
    "pinterest": "<path d=\"M12 17v5\"/><path d=\"M9 10.76a2 2 0 0 1-1.11 1.79l-1.78.9A2 2 0 0 0 5 15.24V16a1 1 0 0 0 1 1h12a1 1 0 0 0 1-1v-.76a2 2 0 0 0-1.11-1.79l-1.78-.9A2 2 0 0 1 15 10.76V7a1 1 0 0 1 1-1 2 2 0 0 0 0-4H8a2 2 0 0 0 0 4 1 1 0 0 1 1 1z\"/>",
    "mastodon": "<path d=\"M21 15a2 2 0 0 1-2 2H7l-4 4V5a2 2 0 0 1 2-2h14a2 2 0 0 1 2 2z\"/>",
    "whatsapp": "<path d=\"M7.9 20A9 9 0 1 0 4 16.1L2 22Z\"/>",
    "email": "<rect width=\"20\" height=\"16\" x=\"2\" y=\"4\" rx=\"2\"/><path d=\"m22 7-8.97 5.7a1.94 1.94 0 0 1-2.06 0L2 7\"/>",
    "rss": "<path d=\"M4 11a9 9 0 0 1 9 9\"/><path d=\"M4 4a16 16 0 0 1 16 16\"/><circle cx=\"5\" cy=\"19\" r=\"1\"/>",
    "website": "<circle cx=\"12\" cy=\"12\" r=\"10\"/><path d=\"M12 2a14.5 14.5 0 0 0 0 20 14.5 14.5 0 0 0 0-20\"/><path d=\"M2 12h20\"/>",
    "search": "<circle cx=\"11\" cy=\"11\" r=\"8\"/><path d=\"m21 21-4.3-4.3\"/>",
    "share": "<circle cx=\"18\" cy=\"5\" r=\"3\"/><circle cx=\"6\" cy=\"12\" r=\"3\"/><circle cx=\"18\" cy=\"19\" r=\"3\"/><line x1=\"8.59\" x2=\"15.42\" y1=\"13.51\" y2=\"17.49\"/><line x1=\"15.41\" x2=\"8.59\" y1=\"6.51\" y2=\"10.49\"/>",
  };
  const icon = (name, cls = 'icon') => (ICONS[name] ? `<svg class="${cls}" viewBox="0 0 24 24" width="20" height="20" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true" focusable="false">${ICONS[name]}</svg>` : '');
  const NETWORK_NAMES = { facebook: 'Facebook', instagram: 'Instagram', x: 'X', linkedin: 'LinkedIn', youtube: 'YouTube', tiktok: 'TikTok', pinterest: 'Pinterest', mastodon: 'Mastodon', whatsapp: 'WhatsApp', email: 'E-mail', rss: 'RSS', website: 'Website' };

  /* ---------------- dates & labels ---------------- */

  const fmtDate = (iso, ctx, style) => D.formatDate(iso, ctx.lang, style || ctx.site.settings.dateFormat);
  const datetimeOf = (date, time) => (time ? `${date}T${time}` : date);
  /** "16 oktober 2026 om 20:44" */
  const dateTimeText = (date, time, ctx, style) => (time ? `${fmtDate(date, ctx, style)} ${ctx.labels.at} ${time}` : fmtDate(date, ctx, style));
  const fill = (template, vars) => String(template).replace(/\{(\w+)\}/g, (m, k) => (k in vars ? vars[k] : m));

  /** The page that shows search results ('' = none). */
  function searchPageOf(site) {
    for (const p of site.pages) if (S.blocksOf(p).some((b) => b.type === 'search' && b.data.mode === 'results')) return p.file;
    return '';
  }
  /** The first search block that shows results (its dateFormat is used for the results). */
  function resultsBlockOf(site) {
    for (const p of site.pages) for (const b of S.blocksOf(p)) if (b.type === 'search' && b.data.mode === 'results') return b;
    return null;
  }
  const searchIcon = (style) => icon('search', style === 'solid' ? 'icon icon--solid' : 'icon');
  /** A search form that sends ?q= to the results page. */
  function searchForm(cls, target, placeholder, ctx, iconStyle) {
    return `<form class="${cls}" action="${target ? url(target, ctx) : ''}" method="get" role="search">` +
      `<input type="search" name="q" placeholder="${placeholder}" aria-label="${attr(ctx.labels.search)}" required>` +
      `<button type="submit">${searchIcon(iconStyle)}<span>${esc(ctx.labels.searchButton)}</span></button></form>`;
  }
  const usesSearch = (site) => [...site.pages, ...site.posts, site.header, site.footer].some((d) => S.blocksOf(d)
    .some((b) => b.type === 'search' || (b.type === 'menu' && (b.data.links || []).some((l) => l.type === 'search'))));

  /** Embed code: {{root}} becomes the path to the site root; relative href/src/action get it too. */
  function fixEmbed(code, root) {
    let out = String(code || '').replace(/\{\{\s*root\s*\}\}/g, root);
    if (root) {
      out = out.replace(/\b(href|src|action)=(["'])([^"']*)\2/gi, (m, name, q, value) =>
        (value && !/^([a-z][a-z0-9+.-]*:|\/|#|\?|\.\.\/)/i.test(value) && !value.startsWith(root) ? `${name}=${q}${root}${value}${q}` : m));
    }
    return out;
  }

  /* ========================================================================
     BLOCKS → HTML
       Each renderer returns { tag?, cls?, style?, attrs?, inner }.
       ctx = { site, file, root, n, indent, lang, labels, paging, needs }
         n       counts elements that need a unique id on the page
         paging  { blockId, page, total, base } on a page of a paged list
         needs   Set of extras the page needs ('pebble.js')
     ======================================================================== */

  /** One post in a blog list. */
  function feedCard(p, d, ctx) {
    const thumb = d.showImage ? D.safeUrl(p.thumbnail, 'image') : '';
    const cat = d.showCategory && p.category ? S.categoryOf(ctx.site, p.category) : null;
    const more = d.showReadMore ? `<span class="blog-card__more">${esc(d.readMoreLabel || ctx.labels.readMore)}</span>` : '';
    const date = `<time class="blog-card__date" datetime="${datetimeOf(p.date, p.time)}">${esc(fmtDate(p.date, ctx, d.dateFormat))}</time>`;
    return `<a class="blog-card" href="${url(p.file, ctx)}">` +
      (thumb ? `<div class="blog-card__media"><img src="${url(thumb, ctx)}" alt="" loading="lazy"></div>` : '') +
      '<div class="blog-card__body">' +
      (cat ? `<span class="blog-card__category">${esc(cat.name)}</span>` : '') +
      (d.showDate && d.datePosition !== 'below' ? date : '') +
      `<h3 class="blog-card__title">${esc(p.title)}</h3>` +
      (d.showDate && d.datePosition === 'below' ? date : '') +
      (d.showExcerpt && p.excerpt ? `<p class="blog-card__excerpt">${esc(p.excerpt)}</p>` : '') +
      more + '</div></a>';
  }

  /** The posts a blog-feed block shows (before paging). */
  function feedPosts(d, site) {
    let posts = S.sortedPosts(site);
    if (d.category) posts = posts.filter((p) => p.category === d.category);
    return d.limit ? posts.slice(0, d.limit) : posts;
  }

  /** File name of page n of a paged list on `base` (page 1 = base itself). */
  const pagedFile = (base, n) => (n <= 1 ? base : base.replace(/\.html$/, `-page-${n}.html`));

  function pagerHtml(paging, ctx, style = 'words') {
    const { page, total, base } = paging;
    const arrows = style === 'arrows';
    const link = (n, text, cls, rel) => {
      const label = arrows && rel ? ` aria-label="${attr(rel === 'prev' ? ctx.labels.previous : ctx.labels.next)}"` : '';
      const shown = arrows && rel ? (rel === 'prev' ? '‹' : '›') : text;
      return `<a class="${cls}" href="${url(pagedFile(base, n), ctx)}"${rel ? ` rel="${rel}"` : ''}${label}>${shown}</a>`;
    };
    const nums = [];
    for (let n = 1; n <= total; n++) nums.push(n === page ? `<li><span class="pagination__current" aria-current="page">${n}</span></li>` : `<li>${link(n, String(n), 'pagination__page')}</li>`);
    return `<nav class="pagination${arrows ? ' pagination--arrows' : ''}" aria-label="${attr(ctx.labels.pagination)}">` +
      (page > 1 ? link(page - 1, esc(ctx.labels.previous), 'pagination__prev', 'prev') : '') +
      `<ol class="pagination__pages">${nums.join('')}</ol>` +
      (page < total ? link(page + 1, esc(ctx.labels.next), 'pagination__next', 'next') : '') + '</nav>';
  }

  const RENDER = {
    text: (d, ctx) => ({ tag: 'section', inner: `<div class="block-text__content rich-text">${rich(d.html, ctx)}</div>` }),

    image(d, ctx) {
      const src = D.safeUrl(d.src, 'image');
      const style = [];
      const cls = [];
      if (d.radius !== '' && d.radius != null) style.push(`--block-radius:${d.radius}px`);
      if (d.ratio && d.ratio !== 'auto') { style.push(`--ratio:${d.ratio}`); cls.push('block-image--cropped'); }
      if (d.maxWidth) { style.push(`--image-max-width:${d.maxWidth}px`); cls.push('block-image--sized', `block-image--${d.align}`); }
      if (!src) return { tag: 'figure', cls: ['block-image--empty', ...cls], style, inner: '<div class="block-image__media"></div>' };
      const caption = String(d.caption || '').trim();
      const alt = attr(String(d.alt || '').trim() || caption || 'Photo');
      let img = `<img src="${url(src, ctx)}" alt="${alt}" loading="lazy">`;
      let zoom = '';
      const href = D.safeUrl(d.href, 'link');
      if (href) img = `<a class="block-image__link" href="${url(href, ctx)}">${img}</a>`;
      else if (d.lightbox) {
        // Click to enlarge, without JavaScript: the :target trick.
        const id = `lightbox-${++ctx.n}`;
        img = `<a class="block-image__zoom" href="#${id}">${img}</a>`;
        zoom = `<a class="lightbox" id="${id}" href="#_"><img src="${url(src, ctx)}" alt="${alt}" loading="lazy"></a>`;
      }
      return {
        tag: 'figure', cls, style,
        inner: `<div class="block-image__media">${img}</div>` + (caption ? `<figcaption class="block-image__caption">${esc(caption)}</figcaption>` : '') + zoom,
      };
    },

    card(d, ctx) {
      const src = D.safeUrl(d.src, 'image');
      const href = D.safeUrl(d.href, 'link');
      const style = [];
      const cls = [];
      if (D.isHex(d.bg)) style.push(`--card-bg:${d.bg}`);
      if (D.isHex(d.textColor)) style.push(`--card-text:${d.textColor}`);
      if (d.ratio) style.push(`--card-ratio:${d.ratio}`);
      if (d.border && d.border !== 'accent') cls.push(`block-card--${d.border}`);
      if (d.layout === 'overlay') cls.push('block-card--overlay');
      if (href && d.linkWholeCard) cls.push('block-card--linked');
      const label = d.linkLabel === 'Read more' ? ctx.labels.readMore : (d.linkLabel || ctx.labels.readMore);
      return {
        tag: 'article', cls, style,
        inner: (src ? `<div class="block-card__media"><img src="${url(src, ctx)}" alt="" loading="lazy"></div>` : '') +
          `<div class="block-card__body"><h3 class="block-card__title">${esc(d.title || '')}</h3>` +
          `<div class="block-card__text rich-text">${rich(d.html, ctx)}</div>` +
          (href ? `<a class="block-card__link" href="${url(href, ctx)}">${esc(label)}</a>` : '') + '</div>',
      };
    },

    button(d, ctx) {
      const href = D.safeUrl(d.href, 'link') || '#';
      return {
        cls: [`block-button--${d.align || 'left'}`],
        inner: `<a class="block-button__link block-button__link--${d.style || 'primary'}" href="${url(href, ctx)}">${esc(d.label || 'Click here')}</a>`,
      };
    },

    'blog-feed'(d, ctx, block) {
      let posts = feedPosts(d, ctx.site);
      let pager = '';
      if (ctx.paging && ctx.paging.blockId === block.id) {
        const per = d.perPage;
        posts = posts.slice((ctx.paging.page - 1) * per, ctx.paging.page * per);
        if (ctx.paging.total > 1) pager = `\n${ctx.indent}  ${pagerHtml(ctx.paging, ctx, d.pagerStyle)}`;
      } else if (d.perPage) {
        posts = posts.slice(0, d.perPage);   // a paged list outside a page: just its first page
      }
      if (!posts.length) return { tag: 'section', inner: `<p class="blog-feed__empty">${esc(ctx.labels.noPosts)}</p>` };
      const items = [];
      let group = null;
      for (const p of posts) {
        if (d.groupBy !== 'none') {
          const key = d.groupBy === 'month' ? p.date.slice(0, 7) : p.date.slice(0, 4);
          if (key !== group) {
            group = key;
            items.push(`<h3 class="blog-feed__group">${esc(d.groupBy === 'month' ? D.formatMonth(p.date, ctx.lang) : key)}</h3>`);
          }
        }
        items.push(feedCard(p, d, ctx));
      }
      const cls = ['blog-feed'];
      if (d.layout !== 'grid') cls.push(`blog-feed--${d.layout}`);
      if (d.groupBy !== 'none') cls.push('blog-feed--grouped');
      if (d.datePosition === 'below') cls.push('blog-feed--date-below');
      const style = d.imageRatio ? ` style="--feed-ratio:${d.imageRatio}"` : '';
      return { tag: 'section', inner: `<div class="${cls.join(' ')}"${style}>\n${items.map((c) => `${ctx.indent}    ${c}`).join('\n')}\n${ctx.indent}  </div>${pager}` };
    },

    // Raw HTML for website helpers (a map, a video, a form). Copied as-is,
    // except {{root}} and relative links, which are adjusted for blog/ pages.
    embed: (d, ctx) => ({ inner: fixEmbed(d.code, ctx.root) }),

    spacer: (d) => ({ attrs: ' aria-hidden="true"', style: [`height:${d.height}px`], inner: '' }),

    breadcrumb: (d, ctx) => ({ tag: 'nav', attrs: ` aria-label="${attr(ctx.labels.breadcrumb)}"`, inner: breadcrumbList(ctx) }),

    search(d, ctx) {
      const target = searchPageOf(ctx.site);
      const placeholder = attr(d.placeholder || ctx.labels.searchPlaceholder);
      ctx.needs.add('pebble.js');
      const form = (cls) => searchForm(cls, target, placeholder, ctx, d.icon);
      if (d.mode === 'results') {
        // Without JavaScript: every post, newest first. With it: the matches.
        const all = S.sortedPosts(ctx.site).map((p) => `<li class="search-result"><a class="search-result__title" href="${url(p.file, ctx)}">${esc(p.title)}</a> ` +
          `<time class="search-result__date" datetime="${p.date}">${esc(fmtDate(p.date, ctx, d.dateFormat))}</time></li>`);
        return {
          cls: ['block-search--results'],
          inner: form('search-form') +
            `<div class="search-results" data-search-index="${ctx.root}search-index.json" data-root="${ctx.root}" ` +
            `data-label-results="${attr(ctx.labels.searchResults)}" data-label-results-one="${attr(ctx.labels.searchResultsOne)}" data-label-none="${attr(ctx.labels.searchNoResults)}">` +
            `<h2 class="search-results__title">${esc(ctx.labels.allPosts)}</h2><ol class="search-results__list">${all.join('')}</ol></div>`,
        };
      }
      if (!target) return { cls: ['block-search--off'], inner: '' };
      if (d.mode === 'box') return { cls: ['block-search--box'], inner: form('site-search__form') };
      return {
        cls: ['block-search--icon'],
        inner: `<details class="site-search"><summary class="site-search__toggle" aria-label="${attr(ctx.labels.search)}">${searchIcon(d.icon)}</summary>${form('site-search__form')}</details>`,
      };
    },

    form(d, ctx) {
      const n = ++ctx.n;
      const action = d.action || (d.email ? `mailto:${d.email}${d.subject ? `?subject=${encodeURIComponent(d.subject)}` : ''}` : '');
      // A "send me a copy" box can't do anything when the form only opens the visitor's mail program.
      const fields = d.fields.filter((f) => d.action || f.role !== 'copy-to-sender').map((f) => {
        const id = `form-${n}-${f.name}`;
        const req = f.required ? ' required' : '';
        const star = f.required ? ' <span class="form__required" aria-hidden="true">*</span>' : '';
        const ph = f.placeholder ? ` placeholder="${attr(f.placeholder)}"` : '';
        if (f.type === 'checkbox') {
          const role = f.role ? ` form__field--${f.role}` : '';
          return `<p class="form__field form__field--checkbox${role}"><label for="${id}"><input type="checkbox" id="${id}" name="${f.name}" value="yes"${req}> ${esc(f.label)}${star}</label></p>`;
        }
        const control = f.type === 'textarea'
          ? `<textarea id="${id}" name="${f.name}" rows="6"${req}${ph}></textarea>`
          : `<input type="${f.type}" id="${id}" name="${f.name}"${f.type === 'email' ? ' autocomplete="email"' : f.name === 'name' ? ' autocomplete="name"' : ''}${req}${ph}>`;
        return `<p class="form__field form__field--${f.type}"><label for="${id}">${esc(f.label)}${star}</label>${control}</p>`;
      });
      const hidden = [
        ...(d.action && d.subject ? [`<input type="hidden" name="_subject" value="${attr(d.subject)}">`] : []),
        ...d.hidden.map((h) => `<input type="hidden" name="${h.name}" value="${attr(h.value)}">`),
        // A trap for spam robots (Formspree reads _gotcha); people never see it.
        ...(d.action ? ['<input type="text" name="_gotcha" class="form__trap" tabindex="-1" autocomplete="off" aria-hidden="true">'] : []),
      ];
      const enc = !d.action && d.email ? ' enctype="text/plain"' : '';
      return {
        cls: [`block-form--labels-${d.labelPosition}`],
        inner: `<form class="form" action="${attr(action)}" method="post"${enc}>${hidden.join('')}${fields.join('')}` +
          `<p class="form__actions"><button type="submit" class="block-button__link block-button__link--primary"${action ? '' : ' disabled'}>${esc(d.submitLabel || ctx.labels.send)}</button></p></form>`,
      };
    },

    social(d, ctx) {
      let items = [];
      if (d.mode === 'follow') {
        items = d.links.map((l) => `<li><a class="social-link social-link--${l.network}" href="${attr(l.url)}" aria-label="${attr(NETWORK_NAMES[l.network])}" title="${attr(NETWORK_NAMES[l.network])}" rel="me noopener">${icon(l.network)}</a></li>`);
      } else {
        // Sharing needs the page's own address: settings.siteUrl.
        const base = ctx.site.settings.siteUrl;
        if (base) {
          const pageUrl = base + (ctx.file === 'index.html' ? '' : ctx.file);
          const doc = S.getDoc(ctx.site, ctx.file);
          const u = encodeURIComponent(pageUrl);
          const t = encodeURIComponent(doc ? doc.title : ctx.site.settings.siteName);
          const share = {
            facebook: `https://www.facebook.com/sharer/sharer.php?u=${u}`,
            x: `https://x.com/intent/post?url=${u}&text=${t}`,
            linkedin: `https://www.linkedin.com/sharing/share-offsite/?url=${u}`,
            whatsapp: `https://wa.me/?text=${t}%20${u}`,
            email: `mailto:?subject=${t}&body=${u}`,
          };
          items = d.networks.map((nw) => `<li><a class="social-link social-link--${nw}" href="${attr(share[nw])}" aria-label="${attr(`${ctx.labels.share}: ${NETWORK_NAMES[nw]}`)}" title="${attr(NETWORK_NAMES[nw])}" rel="noopener" target="_blank">${icon(nw)}</a></li>`);
        }
      }
      const label = d.label ? `<span class="social-links__label">${esc(d.label)}</span>` : '';
      return { cls: [`block-social--${d.align}`, `block-social--${d.mode}`], inner: items.length ? `${label}<ul class="social-links">${items.join('')}</ul>` : '' };
    },

    'site-title'(d, ctx) {
      const s = ctx.site.settings;
      const b = s.branding;
      const logo = b.logo ? `<img class="site-title__logo" src="${url(b.logo, ctx)}" alt="${b.logoMode === 'logo' ? attr(s.siteName) : ''}" style="height:${b.logoHeight}px">` : '';
      const name = !b.logo || b.logoMode === 'logo-name' ? `<span class="site-title__name">${esc(s.siteName)}</span>` : '';
      return { inner: `<a class="site-title" href="${ctx.root}index.html">${logo}${name}</a>` };
    },

    menu(d, ctx) {
      const site = ctx.site;
      const inMenu = site.pages.filter((p) => p.showInNavbar);
      const files = new Set(inMenu.map((p) => p.file));
      // The current "section": the page itself, its parent, or for a post its category / blog page (and that page's parent).
      const sectionPage = S.sectionPageOf(site, ctx.file);
      const active = new Set(sectionPage ? [sectionPage.file, sectionPage.parent].filter(Boolean) : []);
      const childrenOf = (file) => (d.submenus ? inMenu.filter((p) => p.parent === file) : []);
      const isChild = (p) => d.submenus && p.parent && files.has(p.parent);
      const item = (p, sub) => {
        const kids = sub ? [] : childrenOf(p.file);
        const cls = ['site-menu__item'];
        if (active.has(p.file)) cls.push('site-menu__item--active');
        if (kids.length) cls.push('site-menu__item--has-sub');
        return `<li class="${cls.join(' ')}"><a href="${url(p.file, ctx)}"${p.file === ctx.file ? ' aria-current="page"' : ''}>${esc(p.title)}</a>` +
          (kids.length ? `<ul class="site-menu__sub">${kids.map((k) => item(k, true)).join('')}</ul>` : '') + '</li>';
      };
      const items = inMenu.filter((p) => !isChild(p)).map((p) => item(p, false));
      for (const l of d.links) {
        if (l.type === 'search') {
          // The search icon as a menu item. On phones the open menu shows the search box itself.
          const target = searchPageOf(site);
          if (!target) continue;
          ctx.needs.add('pebble.js');
          const ph = attr(ctx.labels.searchPlaceholder);
          items.push(`<li class="site-menu__item site-menu__item--search"><details class="site-search">` +
            `<summary class="site-search__toggle" aria-label="${attr(l.label || ctx.labels.search)}">${searchIcon(l.icon)}</summary>` +
            `${searchForm('site-search__form', target, ph, ctx, l.icon)}</details>${searchForm('site-search__form site-menu__search-form', target, ph, ctx, l.icon)}</li>`);
          continue;
        }
        const current = !/^[a-z][a-z0-9+.-]*:/i.test(l.href) && l.href === ctx.file;
        items.push(`<li class="site-menu__item site-menu__item--${l.style}"><a${l.style === 'button' ? ' class="site-menu__button"' : ''} href="${url(l.href, ctx)}"${current ? ' aria-current="page"' : ''}>${esc(l.label)}</a></li>`);
      }
      // Phones: the list folds behind a menu button. No JavaScript — a
      // hidden checkbox and its <label> open and close it.
      const id = `site-menu-${++ctx.n}`;
      return {
        tag: 'nav',
        cls: [`block-menu--${d.align || 'right'}`],
        attrs: ` aria-label="${attr(ctx.labels.menu)}"`,
        inner: `<input class="site-menu__toggle" type="checkbox" id="${id}" aria-label="${attr(ctx.labels.menu)}">` +
          `<label class="site-menu__burger" for="${id}" aria-hidden="true"><span></span><span></span><span></span></label>` +
          `<ul class="site-menu">${items.join('')}</ul>`,
      };
    },
  };

  /** Home » … » this page, as an ordered list (the last item is the current page). */
  function breadcrumbList(ctx) {
    const trail = S.trailOf(ctx.site, ctx.file, ctx.labels.home);
    return `<ol class="breadcrumb">${trail.map((t, i) => (i === trail.length - 1
      ? `<li><span aria-current="page">${esc(t.title)}</span></li>`
      : `<li><a href="${url(t.file, ctx)}">${esc(t.title)}</a></li>`)).join('')}</ol>`;
  }

  function renderBlock(block, ctx) {
    const render = RENDER[block.type];
    if (!render) return '';
    if (!ctx.labels) ctx = completeCtx(ctx.site, ctx);   // called on its own (the editor's canvas)
    const data = S.normalizeBlockData(block.type, block.data);
    const r = render(data, ctx, block);
    const tag = r.tag || 'div';
    const extra = S.normalizeClassName(block.className);
    const cls = ['block', `block-${block.type}`, ...(r.cls || []), ...(extra ? [extra] : [])].join(' ');
    // Width inside the column's 12-column grid (full width needs no rule).
    const span = Math.min(12, Math.max(1, parseInt(block.colSpan, 10) || 12));
    const styles = [...(span < 12 ? [`grid-column:span ${span}`] : []), ...(r.style || [])];
    const style = styles.length ? ` style="${attr(styles.join(';'))}"` : '';
    return `${ctx.indent}<${tag} class="${cls}"${r.attrs || ''}${style}>` + (r.inner ? `\n${ctx.indent}  ${r.inner}\n${ctx.indent}` : '') + `</${tag}>`;
  }

  /* ========================================================================
     SECTIONS → HTML
     ======================================================================== */

  function renderSection(section, ctx, indent) {
    const st = S.normalizeSectionStyle(section.style);
    const cls = ['page-section'];
    if (st.bgColor || st.bgImage) cls.push('page-section--filled');
    if (st.tone === 'light') cls.push('page-section--light');
    if (st.padding !== 'normal') cls.push(`page-section--pad-${st.padding}`);
    if (st.minHeight) cls.push('page-section--tall', `page-section--v-${st.valign}`);
    if (st.minHeight && st.heightMode === 'exact') cls.push('page-section--exact');
    if (st.className) cls.push(st.className);
    const vars = [];
    if (st.bgColor) vars.push(`--section-bg:${st.bgColor}`);
    if (st.minHeight) vars.push(`--section-min-height:${st.minHeight}px`);
    if (st.bgImage && st.bgPosition !== 'center') vars.push(`--section-bg-position:${st.bgPosition}`);
    const id = st.anchor ? ` id="${st.anchor}"` : '';
    const style = vars.length ? ` style="${vars.join(';')}"` : '';
    const layers = [];
    if (st.bgImage) layers.push(`${indent}  <div class="page-section__bg"><img src="${url(st.bgImage, ctx)}" alt=""></div>`);
    if (st.bgImage && st.overlayOpacity > 0) {
      layers.push(`${indent}  <div class="page-section__overlay" style="background:${st.overlayColor};opacity:${(st.overlayOpacity / 100).toFixed(2)}"></div>`);
    }
    const colsCls = ['section-columns'];
    if (st.valign !== 'top') colsCls.push(`section-columns--${st.valign}`);
    const template = section.columns.length > 1 ? ` style="--columns:${section.columns.map((c) => `${c.width}fr`).join(' ')}"` : '';
    const columns = section.columns.map((col) => {
      const filled = D.isHex(col.style && col.style.bgColor);
      const colStyle = filled ? ` style="--column-bg:${col.style.bgColor}"` : '';
      const blockCtx = { ...ctx, indent: `${indent}      ` };
      const blocks = col.blocks.map((b) => { const html = renderBlock(b, blockCtx); ctx.n = blockCtx.n; return html; }).filter(Boolean);
      return `${indent}    <div class="section-column${filled ? ' section-column--filled' : ''}"${colStyle}>` +
        (blocks.length ? `\n${blocks.join('\n')}\n${indent}    ` : '') + '</div>';
    });
    return `${indent}<section class="${cls.join(' ')}"${id}${style}>\n` +
      (layers.length ? layers.join('\n') + '\n' : '') +
      `${indent}  <div class="${colsCls.join(' ')}"${template}>\n${columns.join('\n')}\n${indent}  </div>\n` +
      `${indent}</section>`;
  }

  const renderSections = (sections, ctx, indent) => sections.map((s) => renderSection(s, ctx, indent)).join('\n');

  /** The header (with the optional hero photo) or the footer (with the optional back-to-top link). */
  function renderRegion(kind, site, ctx) {
    if (!ctx.labels) ctx = completeCtx(site, ctx);   // called on its own (e.g. the editor's previews)
    const stickyHeader = kind === 'header' && ((site.settings.header || {}).sticky || 'none') !== 'none';
    const sections = stickyHeader ? '' : renderSections(site[kind].sections, ctx, '    ');
    if (kind === 'footer') {
      const top = site.settings.backToTop ? `\n    <a class="back-to-top" href="#top">${esc(ctx.labels.backToTop)}</a>` : '';
      return `  <footer class="site-footer">\n${sections}${top}\n  </footer>`;
    }
    const hero = D.normalizeHero(site.settings.hero);
    const sticky = (site.settings.header || {}).sticky || 'none';
    if (sticky !== 'none' && !(hero.enabled && hero.position === 'behind')) {
      // Stays at the top when scrolling (desktop; CSS position: sticky). "menu": the sections
      // above the one with the menu scroll away, so they go before the <header>.
      const list = site.header.sections;
      let cut = sticky === 'menu' ? list.findIndex((sec) => sec.columns.some((c) => c.blocks.some((b) => b.type === 'menu'))) : 0;
      if (cut < 0) cut = 0;
      const intro = cut > 0 ? `  <div class="site-header-intro">\n${renderSections(list.slice(0, cut), ctx, '    ')}\n  </div>\n` : '';
      const bar = renderSections(list.slice(cut), ctx, '    ');
      const below = hero.enabled ? `\n  <div class="site-hero site-hero--${hero.size}"><img src="${url(hero.src, ctx)}" alt=""></div>` : '';
      return `${intro}  <header class="site-header site-header--sticky">\n${bar}\n  </header>${below}`;
    }
    if (!hero.enabled) return `  <header class="site-header">\n${sections}\n  </header>`;
    const img = `<img src="${url(hero.src, ctx)}" alt="">`;
    if (hero.position === 'behind') {
      return `  <header class="site-header site-header--hero site-header--hero-${hero.size}">\n    <div class="site-hero__bg">${img}</div>\n${sections}\n  </header>`;
    }
    return `  <header class="site-header">\n${sections}\n    <div class="site-hero site-hero--${hero.size}">${img}</div>\n  </header>`;
  }

  /* ========================================================================
     BLOG POST EXTRAS: header, comments, previous / next
     ======================================================================== */

  function postHeaderHtml(post, ctx) {
    const b = ctx.site.settings.blog;
    const cover = b.showCover ? D.safeUrl(post.thumbnail, 'image') : '';
    const cat = post.category ? S.categoryOf(ctx.site, post.category) : null;
    const when = b.showTime ? dateTimeText(post.date, post.time, ctx) : fmtDate(post.date, ctx);
    const date = `      <p class="post-header__date">${b.datePrefix ? `${esc(b.datePrefix)} ` : ''}<time datetime="${datetimeOf(post.date, b.showTime ? post.time : '')}">${esc(when)}</time></p>`;
    const title = `      <h1 class="post-header__title">${esc(post.title)}</h1>`;
    const category = cat ? `\n      <p class="post-header__category">${cat.page ? `<a href="${url(cat.page, ctx)}">${esc(cat.name)}</a>` : esc(cat.name)}</p>` : '';
    return `    <header class="post-header${b.datePosition === 'below' ? ' post-header--date-below' : ''}">` + category + '\n' +
      (b.datePosition === 'below' ? `${title}\n${date}` : `${date}\n${title}`) +
      (cover ? `\n      <figure class="post-header__cover"><img src="${url(cover, ctx)}" alt=""></figure>` : '') +
      '\n    </header>\n';
  }

  /** Imported comments (static), and giscus for new ones when it's set up. */
  function commentsHtml(post, ctx) {
    const c = ctx.site.settings.comments;
    const giscus = post.allowComments && c.provider === 'giscus' && c.repo && c.repoId && c.category && c.categoryId;
    if (!post.comments.length && !giscus) return '';
    const b = ctx.site.settings.blog;
    const style = b.commentDateFormat || '';
    const paras = (text) => text.split(/\n\s*\n/).map((p) => `<p>${esc(p.trim()).replace(/\n/g, '<br>')}</p>`).join('');
    const list = post.comments.map((m) => `<li class="comment"><p class="comment__meta"><span class="comment__name">${esc(m.name)}</span>` +
      (m.date ? ` <time class="comment__date" datetime="${datetimeOf(m.date, b.commentShowTime ? m.time : '')}">${esc(dateTimeText(m.date, b.commentShowTime ? m.time : '', ctx, style))}</time>` : '') +
      `</p><div class="comment__text">${paras(m.text)}</div></li>`);
    // The heading: "Comments (2)"; {n} in the label places the number; commentCount: false leaves it out.
    const n = post.comments.length;
    const chosen = n === 1 ? ctx.labels.commentsOne : ctx.labels.comments;
    const count = !/\{n\}/.test(chosen) && b.commentCount && n ? ` (${n})` : '';
    const title = `<h2 class="post-comments__title">${esc(D.plural(ctx.labels, 'comments', n))}${count}</h2>`;
    const script = giscus
      ? `\n      <div class="giscus"></div>\n      <script src="https://giscus.app/client.js" data-repo="${attr(c.repo)}" data-repo-id="${attr(c.repoId)}" data-category="${attr(c.category)}" data-category-id="${attr(c.categoryId)}" ` +
        `data-mapping="${c.mapping}" data-strict="1" data-reactions-enabled="${c.reactions ? 1 : 0}" data-emit-metadata="0" data-input-position="bottom" data-theme="${c.theme}" data-lang="${D.baseLanguage(ctx.lang)}" data-loading="lazy" crossorigin="anonymous" async></script>`
      : '';
    return `    <section class="post-comments" id="comments">\n      ${title}` +
      (list.length ? `\n      <ol class="comment-list">${list.join('')}</ol>` : '') + `${script}\n    </section>\n`;
  }

  /** Previous (older) and next (newer) post, by date. */
  function postNavHtml(post, ctx) {
    const b = ctx.site.settings.blog;
    if (!b.prevNext) return '';
    let list = S.sortedPosts(ctx.site).reverse();   // oldest first
    if (b.prevNextScope === 'category') list = list.filter((p) => p.category === post.category);
    const i = list.findIndex((p) => p.file === post.file);
    const prev = list[i - 1];
    const next = list[i + 1];
    if (!prev && !next) return '';
    const link = (p, cls, rel, label) => `<a class="${cls}" href="${url(p.file, ctx)}" rel="${rel}"><span class="post-nav__label">${esc(label)}</span><span class="post-nav__title">${esc(p.title)}</span></a>`;
    return `    <nav class="post-nav${b.prevNextStyle === 'titles' ? ' post-nav--titles' : ''}" aria-label="${attr(`${ctx.labels.previous} / ${ctx.labels.next}`)}">` +
      (prev ? link(prev, 'post-nav__prev', 'prev', ctx.labels.previous) : '') +
      (next ? link(next, 'post-nav__next', 'next', ctx.labels.next) : '') + '</nav>\n';
  }

  /* ========================================================================
     ONE PAGE
     ======================================================================== */

  function completeCtx(site, ctx) {
    const s = site.settings;
    return {
      site, file: ctx.file, root: ctx.root ?? D.docRoot(ctx.file || ''), n: ctx.n || 0, indent: ctx.indent || '',
      lang: s.language, labels: D.labelsFor(s.language, s.labels), paging: ctx.paging || null, needs: ctx.needs || new Set(), ...ctx,
    };
  }

  /** The first blog list on a page that has perPage set (that one gets static paging). */
  function pagedFeedOf(page) {
    for (const b of S.blocksOf(page)) if (b.type === 'blog-feed' && S.normalizeBlockData('blog-feed', b.data).perPage) return b;
    return null;
  }

  function pagingFor(site, page) {
    const feed = pagedFeedOf(page);
    if (!feed) return null;
    const d = S.normalizeBlockData('blog-feed', feed.data);
    const total = Math.max(1, Math.ceil(feedPosts(d, site).length / d.perPage));
    return { blockId: feed.id, total, base: page.file };
  }

  /**
   * @param {object} site  a normalized site
   * @param {string} key   "index.html", "blog/my-post.html" …
   * @param {object} [opts] { inlineCss } → embed the CSS (for the preview); { page } → page n of a paged list
   */
  function compileToStaticHTML(site, key, opts = {}) {
    const doc = S.getDoc(site, key);
    const kind = S.docKind(site, key);
    if (!doc || (kind !== 'page' && kind !== 'post')) throw new Error(`Not a page or post: ${key}`);
    const s = site.settings;
    const isPost = kind === 'post';
    const pageNo = Math.max(1, opts.page || 1);
    const paging = !isPost ? pagingFor(site, doc) : null;
    const outFile = paging ? pagedFile(key, pageNo) : key;
    const ctx = completeCtx(site, { file: key, root: D.docRoot(key), paging: paging ? { ...paging, page: pageNo } : null });

    // The body first: it tells which extras the page needs.
    const header = renderRegion('header', site, ctx);
    let main = '';
    if (isPost) {
      if (s.blog.breadcrumb) main += `    <nav class="block-breadcrumb post-breadcrumb" aria-label="${attr(ctx.labels.breadcrumb)}">${breadcrumbList(ctx)}</nav>\n`;
      main += postHeaderHtml(doc, ctx);
    }
    main += renderSections(doc.sections, ctx, '    ');
    if (isPost) {
      const extras = s.blog.prevNextPosition === 'before-comments' ? postNavHtml(doc, ctx) + commentsHtml(doc, ctx) : commentsHtml(doc, ctx) + postNavHtml(doc, ctx);
      if (extras) main += `\n${extras.replace(/\n$/, '')}`;
    }
    const footer = renderRegion('footer', site, ctx);

    const styles = opts.inlineCss != null
      ? `<style>\n${String(opts.inlineCss).replace(/<\/style/gi, '<\\/style')}\n  </style>`
      : `<link rel="stylesheet" href="${ctx.root}global.css">` + (s.customCss.trim() ? `\n  <link rel="stylesheet" href="${ctx.root}theme.css">` : '');
    const titleText = `${doc.title}${pageNo > 1 ? ` – ${ctx.labels.page} ${pageNo}` : ''} – ${s.siteName}`;
    const head = [];
    if (isPost && doc.excerpt) head.push(`<meta name="description" content="${attr(doc.excerpt)}">`);
    if (s.branding.favicon) head.push(`<link rel="icon" href="${url(s.branding.favicon, ctx)}">`);
    if (s.siteUrl) {
      // Search engines and link previews (needs settings.siteUrl).
      const abs = (path) => (/^https?:/i.test(path) ? path : s.siteUrl + path);
      const self = outFile === 'index.html' ? s.siteUrl : abs(outFile);
      head.push(`<link rel="canonical" href="${attr(self)}">`);
      head.push(`<meta property="og:title" content="${attr(doc.title)}">`);
      head.push(`<meta property="og:type" content="${isPost ? 'article' : 'website'}">`);
      head.push(`<meta property="og:url" content="${attr(self)}">`);
      head.push(`<meta property="og:site_name" content="${attr(s.siteName)}">`);
      if (isPost && doc.excerpt) head.push(`<meta property="og:description" content="${attr(doc.excerpt)}">`);
      if (isPost && doc.thumbnail) head.push(`<meta property="og:image" content="${attr(abs(doc.thumbnail))}">`);
    }
    if (ctx.needs.has('pebble.js')) head.push(`<script src="${ctx.root}pebble.js" defer></script>`);
    const bodyCls = isPost
      ? ['is-post', `post-${D.slugify(key.replace(/^blog\//, '').replace(/\.html$/, ''), 'post')}`, ...(doc.category ? [`category-${doc.category}`] : [])]
      : ['is-page', `page-${key.replace(/\.html$/, '')}`, ...(pageNo > 1 ? ['is-paged'] : [])];

    return `<!DOCTYPE html>
<html lang="${attr(s.language)}">
<head>
  <meta charset="utf-8">
  <meta name="viewport" content="width=device-width, initial-scale=1">
  <meta name="generator" content="Pebble">
  <title>${esc(titleText)}</title>${head.map((h) => `\n  ${h}`).join('')}
  ${styles}
</head>
<body class="${bodyCls.join(' ')}" id="top">
  <!-- Made with Pebble. Pebble edits site.json and rewrites this file from it. -->
${header}

  <main class="site-main" id="main">
${main}
  </main>

${footer}
</body>
</html>
`;
  }

  /* ========================================================================
     THE WHOLE SITE
     ======================================================================== */

  /** Plain text of HTML (for summaries and the search index). */
  function plainText(html) {
    const tpl = document.createElement('template');
    tpl.innerHTML = html || '';
    tpl.content.querySelectorAll('p, li, br, h1, h2, h3, blockquote').forEach((el) => el.after(' '));
    return tpl.content.textContent.replace(/\s+/g, ' ').trim();
  }

  /**
   * A post's summary:
   *   'chars'           the first `max` characters of its text (headings skipped), cut at a word
   *   'first-paragraph' its first paragraph (up to 400 characters)
   */
  function excerptFrom(doc, max = 160, mode = 'chars') {
    const tpl = document.createElement('template');
    for (const b of S.blocksOf(doc)) {
      if (b.type !== 'text' && b.type !== 'card') continue;
      tpl.innerHTML = b.data.html || '';
      if (mode === 'first-paragraph') {
        const p = Array.from(tpl.content.querySelectorAll('p')).map((el) => el.textContent.replace(/\s+/g, ' ').trim()).find(Boolean);
        if (!p) continue;
        return p.length <= 400 ? p : p.slice(0, 400).replace(/\s+\S*$/, '') + '…';
      }
      tpl.content.querySelectorAll('h1, h2, h3').forEach((h) => h.remove());
      tpl.content.querySelectorAll('p, li, br').forEach((el) => el.after(' '));
      const text = tpl.content.textContent.replace(/\s+/g, ' ').trim();
      if (!text) continue;
      return text.length <= max ? text : text.slice(0, max).replace(/\s+\S*$/, '') + '…';
    }
    return '';
  }

  /** Fill in the automatic summaries of blog posts (they're part of the state). */
  function withExcerpts(site) {
    const b = site.settings.blog || {};
    for (const p of site.posts) if (p.excerptAuto) p.excerpt = excerptFrom(p, b.excerptLength || 160, b.excerptMode || 'chars');
    return site;
  }

  /** search-index.json: every page and post, for pebble.js. */
  function searchIndex(site) {
    const ctx = completeCtx(site, { file: '' });
    const results = resultsBlockOf(site);
    const style = results ? S.normalizeBlockData('search', results.data).dateFormat : '';
    const text = (doc) => S.blocksOf(doc).filter((b) => b.type === 'text' || b.type === 'card')
      .map((b) => `${b.data.title || ''} ${plainText(b.data.html)}`).join(' ').replace(/\s+/g, ' ').trim().slice(0, 10000);
    const items = [
      ...S.sortedPosts(site).map((p) => {
        const cat = p.category ? S.categoryOf(site, p.category) : null;
        return { type: 'post', url: p.file, title: p.title, date: p.date, dateText: fmtDate(p.date, ctx, style), category: cat ? cat.name : '', excerpt: p.excerpt, text: text(p) };
      }),
      ...site.pages.filter((p) => !S.blocksOf(p).some((b) => b.type === 'search' && b.data.mode === 'results'))
        .map((p) => ({ type: 'page', url: p.file, title: p.title, date: '', dateText: '', category: '', excerpt: '', text: text(p) })),
    ];
    return JSON.stringify({ generator: 'Pebble', version: 1, items }) + '\n';
  }

  /**
   * pebble.js — progressive enhancement only. Search: fills the search box
   * from ?q= and replaces the "all posts" list with the matches from
   * search-index.json. Everything works without it.
   */
  const PEBBLE_JS = `/* Made by Pebble. Search for this website; the page works without it. */
(function () {
  'use strict';
  var q = (new URLSearchParams(location.search).get('q') || '').trim();
  document.querySelectorAll('input[name="q"]').forEach(function (i) { if (q && !i.value) i.value = q; });
  var box = document.querySelector('.search-results[data-search-index]');
  if (!box || !q) return;
  var fold = function (s) { return String(s || '').toLowerCase().normalize('NFD').replace(/[\\u0300-\\u036f]/g, ''); };
  var words = fold(q).split(/\\s+/).filter(Boolean);
  fetch(box.getAttribute('data-search-index')).then(function (r) { return r.json(); }).then(function (index) {
    var root = box.getAttribute('data-root') || '';
    var hits = [];
    index.items.forEach(function (it) {
      var title = fold(it.title);
      var all = title + ' ' + fold(it.category) + ' ' + fold(it.excerpt) + ' ' + fold(it.text);
      if (!words.every(function (w) { return all.indexOf(w) >= 0; })) return;
      var score = words.filter(function (w) { return title.indexOf(w) >= 0; }).length;
      hits.push({ it: it, score: score });
    });
    hits.sort(function (a, b) { return (b.score - a.score) || String(b.it.date).localeCompare(String(a.it.date)); });
    var label = !hits.length ? box.getAttribute('data-label-none')
      : hits.length === 1 && box.getAttribute('data-label-results-one') ? box.getAttribute('data-label-results-one') : box.getAttribute('data-label-results');
    var head = document.createElement('p');
    head.className = 'search-results__count';
    head.textContent = String(label || '').replace('{n}', hits.length).replace('{q}', q);
    var list = document.createElement('ol');
    list.className = 'search-results__list';
    hits.forEach(function (h) {
      var li = document.createElement('li');
      li.className = 'search-result search-result--' + h.it.type;
      var a = document.createElement('a');
      a.className = 'search-result__title';
      a.href = root + h.it.url;
      a.textContent = h.it.title;
      li.appendChild(a);
      if (h.it.dateText) {
        var t = document.createElement('time');
        t.className = 'search-result__date';
        t.dateTime = h.it.date;
        t.textContent = h.it.dateText;
        li.appendChild(document.createTextNode(' '));
        li.appendChild(t);
      }
      if (h.it.excerpt) {
        var p = document.createElement('p');
        p.className = 'search-result__excerpt';
        p.textContent = h.it.excerpt;
        li.appendChild(p);
      }
      list.appendChild(li);
    });
    box.replaceChildren(head, list);
  }).catch(function () { /* keep the list of all posts */ });
})();
`;

  /**
   * A redirect file for an old address: the browser goes on at once (meta refresh),
   * search engines get the canonical address, and there's a visible link.
   * @param {object} r  { from: "/old/address", to: "page.html#x" | "https://…" }
   */
  function redirectHtml(site, r) {
    const s = site.settings;
    const root = '../'.repeat(S.redirectSegments(r.from).length);
    const external = /^https?:\/\//i.test(r.to);
    const [file, hash] = r.to.split('#');
    const href = external ? r.to : `${root}${file === 'index.html' ? '' : file}${hash ? `#${hash}` : ''}` || './';
    const doc = external ? null : S.getDoc(site, file);
    const title = doc ? doc.title : r.to;
    const canonical = external ? r.to.split('#')[0] : s.siteUrl ? s.siteUrl + (file === 'index.html' ? '' : file) : `${root}${file}`;
    const labels = D.labelsFor(s.language, s.labels);
    return `<!DOCTYPE html>
<html lang="${attr(s.language)}">
<head>
  <meta charset="utf-8">
  <meta name="viewport" content="width=device-width, initial-scale=1">
  <meta name="generator" content="Pebble">
  <meta name="robots" content="noindex">
  <title>${esc(title)} – ${esc(s.siteName)}</title>
  <link rel="canonical" href="${attr(canonical)}">
  <meta http-equiv="refresh" content="0; url=${attr(href)}">
</head>
<body class="is-redirect">
  <!-- Made with Pebble: a redirect from ${esc(r.from)} (settings.redirects). -->
  <p>${esc(labels.moved)} <a href="${attr(href)}">${esc(title)}</a>.</p>
</body>
</html>
`;
  }

  /**
   * Every file of the website. The caller commits only the ones whose text
   * differs from the repository.
   * @returns {Object<string,string>} path → content
   */
  function compileSite(rawSite, { baseCss }) {
    const site = withExcerpts(S.normalizeSite(JSON.parse(JSON.stringify(rawSite))));
    const s = site.settings;
    const files = {
      'site.json': JSON.stringify(site, null, 2) + '\n',
      'global.css': D.globalCss(s.theme, baseCss, s.typography),
    };
    if (s.customCss.trim()) files['theme.css'] = s.customCss.endsWith('\n') ? s.customCss : s.customCss + '\n';
    for (const p of site.pages) {
      files[p.file] = compileToStaticHTML(site, p.file);
      const paging = pagingFor(site, p);
      if (paging) for (let n = 2; n <= paging.total; n++) files[pagedFile(p.file, n)] = compileToStaticHTML(site, p.file, { page: n });
    }
    for (const p of site.posts) files[p.file] = compileToStaticHTML(site, p.file);
    if (usesSearch(site)) {
      files['search-index.json'] = searchIndex(site);
      files['pebble.js'] = PEBBLE_JS;
    }
    for (const r of s.redirects) {
      const path = S.redirectFile(r.from);
      if (path && !files[path]) files[path] = redirectHtml(site, r);
    }
    return files;
  }

  /** Is this text a page compiled by Pebble (any version)? */
  const isPebblePage = (html) => /<meta name="generator" content="Pebble">|\bdata-pebble-grid\b/.test(String(html || ''));

  window.PebbleCompiler = {
    compileToStaticHTML, compileSite, renderBlock, renderSection, renderRegion, excerptFrom, withExcerpts, isPebblePage,
    searchIndex, pagedFile, fixEmbed, plainText, PEBBLE_JS, redirectHtml,
  };
})();
