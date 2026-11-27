/* ==========================================================================
   Pebble playground: check a site.json, explain what Pebble would change,
   preview the compiled pages, and download the result.

   It runs the real Pebble code (../lib/design.js, site-state.js,
   compiler.js), so what you see here is exactly what Pebble will publish.
   ========================================================================== */
(function () {
  'use strict';

  const D = window.PebbleDesign;
  const S = window.PebbleState;
  const C = window.PebbleCompiler;
  const $ = (sel) => document.querySelector(sel);

  let baseCss = '';
  let current = null;   // { site (normalized), files }

  const STARTERS = {
    minimal: 'examples/minimal.json',
    blog: 'examples/blog.json',
    business: 'examples/business.json',
    garden: '../example-site/site.json',
  };

  /* ---------------- explaining the differences ---------------- */

  const isObj = (v) => !!v && typeof v === 'object' && !Array.isArray(v);
  const show = (v) => (typeof v === 'string' ? JSON.stringify(v.length > 60 ? v.slice(0, 57) + '…' : v) : JSON.stringify(v));

  function explain(raw, site) {
    const out = [];
    const add = (level, path, msg) => out.push({ level, path, msg });

    /** Compare a value she wrote with the value Pebble keeps. */
    function cmp(a, b, path, { html = false } = {}) {
      if (a === undefined) return;                       // left out: the default is used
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
      if (Array.isArray(a)) return;                      // arrays are compared by the callers
      if (a === b || String(a) === String(b)) return;    // "16" and 16 are the same
      if (typeof a === 'string' && typeof b === 'string' && a.trim().toLowerCase() === b.trim().toLowerCase()) return;  // #ABCDEF, extra spaces
      if (html) add('info', path, 'Rich text was cleaned: tags or attributes Pebble doesn’t allow were removed.');
      else if (b === '' && a) add('warn', path, `${show(a)} isn’t allowed here (not a safe address, colour or option): removed.`);
      else add('warn', path, `${show(a)} isn’t allowed: Pebble uses ${show(b)}.`);
    }

    function cmpSections(rawSections, sections, path, kind) {
      if (rawSections !== undefined && !Array.isArray(rawSections)) { add('error', path, '"sections" must be a list.'); return; }
      const list = (rawSections || []).filter(Boolean);
      if (!list.length && rawSections) add('info', path, 'No sections: Pebble adds one empty section.');
      list.forEach((rs, si) => {
        const s = sections[si];
        const p = `${path}[${si}]`;
        if (!s) return;
        cmp(rs.style, s.style, `${p}.style`);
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
            if (rb.data !== undefined && !isObj(rb.data)) add('warn', `${bp}.data`, '"data" must be an object: defaults used.');
            else cmp(rb.data, b.data, `${bp}.data`);
          });
        });
      });
    }

    if (!isObj(raw)) { add('error', '', 'The file must contain one JSON object ( { … } ).'); return out; }
    if (raw.generator !== 'Pebble') add('error', 'generator', 'Must be "Pebble". Without it Pebble won’t recognise the repository as a Pebble website.');
    if (raw.version !== 5) add('warn', 'version', 'Should be 5 (the current format).');
    for (const k of Object.keys(raw)) {
      if (!['generator', 'version', 'settings', 'blogPage', 'pages', 'posts', 'header', 'footer'].includes(k)) add('warn', k, 'Unknown top-level field: removed.');
    }
    if (raw.settings !== undefined) {
      if (!isObj(raw.settings)) add('warn', 'settings', '"settings" must be an object: defaults used.');
      else {
        const rs = raw.settings;
        for (const k of Object.keys(rs)) if (!(k in site.settings)) add('warn', `settings.${k}`, 'Unknown setting: removed.');
        cmp(rs.siteName, site.settings.siteName, 'settings.siteName');
        cmp(rs.theme, site.settings.theme, 'settings.theme');
        cmp(rs.branding, site.settings.branding, 'settings.branding');
        cmp(rs.hero, site.settings.hero, 'settings.hero');
        if (rs.hero && rs.hero.enabled && !site.settings.hero.enabled) add('warn', 'settings.hero.enabled', 'The hero photo needs a valid "src": switched off.');
        if (isObj(rs.typography)) {
          if (rs.typography.customFont && !site.settings.typography.customFont) add('warn', 'settings.typography.customFont', 'Not a Google Font Pebble can use: removed.');
          if (isObj(rs.typography.styles)) {
            for (const [k, v] of Object.entries(rs.typography.styles)) {
              if (!site.settings.typography.styles[k]) { add('warn', `settings.typography.styles.${k}`, 'Unknown text style: removed (use title, heading, subheading, paragraph, small).'); continue; }
              cmp(v, site.settings.typography.styles[k], `settings.typography.styles.${k}`);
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
        if (seen.has(rp.file)) { add('error', `${p}.file`, `"${rp.file}" is used twice: this one is removed.`); return; }
        seen.add(rp.file);
        const doc = (kind === 'post' ? site.posts : site.pages).find((d) => d.file === rp.file);
        if (!doc) return;
        for (const k of Object.keys(rp)) if (!(k in doc)) add('warn', `${p}.${k}`, 'Unknown field: removed.');
        cmp(rp.title, doc.title, `${p}.title`);
        if (kind === 'post') {
          if (rp.date !== undefined && rp.date !== doc.date) add('warn', `${p}.date`, `Dates are written YYYY-MM-DD: Pebble uses ${doc.date}.`);
          cmp(rp.thumbnail, doc.thumbnail, `${p}.thumbnail`);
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

  /* ---------------- check & preview ---------------- */

  function lineCol(text, pos) {
    const before = text.slice(0, pos);
    return { line: before.split('\n').length, col: pos - before.lastIndexOf('\n') };
  }

  function report(issues, site) {
    const box = $('#report');
    const counts = { error: 0, warn: 0, info: 0 };
    issues.forEach((i) => { counts[i.level]++; });
    const label = { error: 'Problem', warn: 'Changed', info: 'Note' };
    const summary = counts.error
      ? `<p class="report__sum report__sum--error"><strong>${counts.error} problem${counts.error > 1 ? 's' : ''}</strong> — Pebble removes or replaces these parts. Fix them in your file.</p>`
      : counts.warn
        ? `<p class="report__sum report__sum--warn"><strong>Usable</strong>, with ${counts.warn} change${counts.warn > 1 ? 's' : ''} Pebble makes when it opens the file.</p>`
        : '<p class="report__sum report__sum--ok"><strong>Valid.</strong> Pebble opens this file exactly as written.</p>';
    const stats = `<p class="report__stats">${site.pages.length} page${site.pages.length === 1 ? '' : 's'}, ${site.posts.length} post${site.posts.length === 1 ? '' : 's'}, ${S.blocksOf({ sections: [...site.pages, ...site.posts, site.header, site.footer].flatMap((d) => d.sections) }).length} blocks.</p>`;
    box.innerHTML = summary + stats + (issues.length ? `<ul class="report__list">${issues.map((i) =>
      `<li class="report__item report__item--${i.level}"><span class="report__level">${label[i.level]}</span><code>${D.escapeHtml(i.path || '(file)')}</code><span>${D.escapeHtml(i.msg)}</span></li>`).join('')}</ul>` : '');
  }

  function check() {
    const text = $('#input').value;
    const box = $('#report');
    $('#results').hidden = false;
    let raw;
    try {
      raw = JSON.parse(text);
    } catch (err) {
      const m = String(err.message).match(/position (\d+)/);
      const where = m ? lineCol(text, Number(m[1])) : null;
      box.innerHTML = `<p class="report__sum report__sum--error"><strong>This isn’t valid JSON.</strong> ${D.escapeHtml(err.message)}${where ? ` (line ${where.line}, column ${where.col})` : ''}</p>
        <p class="report__stats">Common causes: a comma after the last item, comments (<code>//</code>), single quotes instead of double quotes, or unescaped quotes inside HTML (write <code>\\"</code>).</p>`;
      $('#preview-area').hidden = true;
      current = null;
      return;
    }
    let site;
    try {
      site = C.withExcerpts(S.normalizeSite(isObjOrEmpty(raw)));
    } catch (err) {
      box.innerHTML = `<p class="report__sum report__sum--error"><strong>Pebble couldn’t read this file:</strong> ${D.escapeHtml(err.message)}</p>`;
      return;
    }
    report(explain(raw, site), site);
    const files = C.compileSite(site, { baseCss });
    current = { site, files };
    const sel = $('#preview-page');
    sel.innerHTML = [...site.pages, ...site.posts].map((d) => `<option value="${D.escapeHtml(d.file)}">${D.escapeHtml(d.title)} — ${D.escapeHtml(d.file)}</option>`).join('');
    $('#preview-area').hidden = false;
    preview('index.html');
  }

  const isObjOrEmpty = (v) => (isObj(v) ? v : {});

  function preview(file) {
    if (!current) return;
    $('#preview-page').value = file;
    const s = current.site.settings;
    const css = D.globalCss(s.theme, baseCss, s.typography) + '\n' + (s.customCss || '');
    const frame = $('#preview-frame');
    frame.srcdoc = C.compileToStaticHTML(current.site, file, { inlineCss: css });
  }

  function wirePreviewLinks() {
    const frame = $('#preview-frame');
    frame.addEventListener('load', () => {
      const doc = frame.contentDocument;
      if (!doc) return;
      const file = $('#preview-page').value;
      doc.addEventListener('click', (e) => {
        const a = e.target.closest('a[href]');
        if (!a) return;
        e.preventDefault();
        const href = a.getAttribute('href');
        if (/^https?:/i.test(href)) { window.open(href, '_blank', 'noopener'); return; }
        const path = new URL(href, `https://site.invalid/${file}`).pathname.slice(1);
        if (S.getDoc(current.site, path)) preview(path);
      });
      // Photos stored in the repository can't be shown here: mark them.
      doc.querySelectorAll('img[src]').forEach((img) => {
        if (!/^(https?:|data:)/i.test(img.getAttribute('src'))) { img.alt = `[photo: ${img.getAttribute('src')}]`; img.style.background = '#e4e4e7'; img.style.minHeight = '60px'; }
      });
    });
  }

  /* ---------------- downloads ---------------- */

  function download(name, blob) {
    const a = document.createElement('a');
    a.href = URL.createObjectURL(blob);
    a.download = name;
    a.click();
    setTimeout(() => URL.revokeObjectURL(a.href), 2000);
  }

  // A tiny ZIP writer (files stored without compression).
  const CRC_TABLE = (() => {
    const t = new Uint32Array(256);
    for (let n = 0; n < 256; n++) { let c = n; for (let k = 0; k < 8; k++) c = c & 1 ? 0xedb88320 ^ (c >>> 1) : c >>> 1; t[n] = c >>> 0; }
    return t;
  })();
  function crc32(bytes) { let c = 0xffffffff; for (const b of bytes) c = CRC_TABLE[(c ^ b) & 0xff] ^ (c >>> 8); return (c ^ 0xffffffff) >>> 0; }
  function zip(files) {
    const enc = new TextEncoder();
    const parts = [];
    const central = [];
    let offset = 0;
    for (const [path, text] of Object.entries(files)) {
      const name = enc.encode(path);
      const data = enc.encode(text);
      const crc = crc32(data);
      const local = new DataView(new ArrayBuffer(30));
      local.setUint32(0, 0x04034b50, true); local.setUint16(4, 20, true); local.setUint16(6, 0x0800, true);
      local.setUint32(14, crc, true); local.setUint32(18, data.length, true); local.setUint32(22, data.length, true); local.setUint16(26, name.length, true);
      parts.push(local.buffer, name, data);
      const cen = new DataView(new ArrayBuffer(46));
      cen.setUint32(0, 0x02014b50, true); cen.setUint16(4, 20, true); cen.setUint16(6, 20, true); cen.setUint16(8, 0x0800, true);
      cen.setUint32(16, crc, true); cen.setUint32(20, data.length, true); cen.setUint32(24, data.length, true); cen.setUint16(28, name.length, true);
      cen.setUint32(42, offset, true);
      central.push(cen.buffer, name);
      offset += 30 + name.length + data.length;
    }
    const size = central.reduce((n, p) => n + p.byteLength, 0);
    const end = new DataView(new ArrayBuffer(22));
    const count = Object.keys(files).length;
    end.setUint32(0, 0x06054b50, true); end.setUint16(8, count, true); end.setUint16(10, count, true);
    end.setUint32(12, size, true); end.setUint32(16, offset, true);
    return new Blob([...parts, ...central, end.buffer], { type: 'application/zip' });
  }

  /* ---------------- wiring ---------------- */

  async function loadStarter(key) {
    const res = await fetch(STARTERS[key], { cache: 'no-cache' });
    $('#input').value = await res.text();
    check();
  }

  async function start() {
    baseCss = await fetch('../lib/site-base.css').then((r) => r.text());
    $('#btn-check').addEventListener('click', check);
    $('#input').addEventListener('keydown', (e) => { if ((e.ctrlKey || e.metaKey) && e.key === 'Enter') { e.preventDefault(); check(); } });
    $('#starter').addEventListener('change', (e) => { if (e.target.value) loadStarter(e.target.value); e.target.value = ''; });
    $('#file').addEventListener('change', async (e) => { const f = e.target.files[0]; if (f) { $('#input').value = await f.text(); check(); } e.target.value = ''; });
    $('#preview-page').addEventListener('change', (e) => preview(e.target.value));
    $('#phone').addEventListener('change', (e) => $('#preview-frame').classList.toggle('is-phone', e.target.checked));
    $('#btn-json').addEventListener('click', () => current && download('site.json', new Blob([current.files['site.json']], { type: 'application/json' })));
    $('#btn-zip').addEventListener('click', () => current && download('pebble-site.zip', zip(current.files)));
    wirePreviewLinks();
    const fromUrl = new URLSearchParams(location.search).get('starter');
    if (fromUrl && STARTERS[fromUrl]) loadStarter(fromUrl);
  }

  window.PebblePlayground = { explain, zip };
  start();
})();
