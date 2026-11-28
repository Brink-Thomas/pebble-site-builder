/* ==========================================================================
   Pebble playground: check a site.json, explain what Pebble would change,
   preview the compiled pages, and download the result.

   It runs the real Pebble code (../lib/design.js, site-state.js,
   compiler.js, site-check.js), so what you see here is exactly what Pebble
   will publish.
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
    stories: 'examples/stories.json',
    garden: '../example-site/site.json',
  };

  /* The explanations come from lib/site-check.js (shared with tools/compile.mjs --check). */
  const explain = window.PebbleCheck.explain;
  const isObj = (v) => !!v && typeof v === 'object' && !Array.isArray(v);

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
    const paged = Object.keys(files).filter((f) => PAGED.test(f));
    sel.innerHTML = [...site.pages, ...site.posts].map((d) => `<option value="${D.escapeHtml(d.file)}">${D.escapeHtml(d.title)} — ${D.escapeHtml(d.file)}</option>`).join('')
      + paged.map((f) => `<option value="${D.escapeHtml(f)}">(more posts) — ${D.escapeHtml(f)}</option>`).join('');
    $('#preview-area').hidden = false;
    preview('index.html');
  }

  const isObjOrEmpty = (v) => (isObj(v) ? v : {});
  // Extra pages a blog feed makes (blog-page-2.html …): the page they belong to, plus the page number.
  const PAGED = /-page-(\d+)\.html$/;
  const pagedOf = (file) => { const m = file.match(PAGED); return m ? { base: file.replace(PAGED, '.html'), page: Number(m[1]) } : null; };
  const canPreview = (file) => !!S.getDoc(current.site, file) || !!(current.files[file] && pagedOf(file));

  function preview(file) {
    if (!current) return;
    $('#preview-page').value = file;
    const s = current.site.settings;
    const css = D.globalCss(s.theme, baseCss, s.typography) + '\n' + (s.customCss || '');
    const frame = $('#preview-frame');
    const pg = !S.getDoc(current.site, file) && pagedOf(file);
    frame.srcdoc = pg ? C.compileToStaticHTML(current.site, pg.base, { inlineCss: css, page: pg.page }) : C.compileToStaticHTML(current.site, file, { inlineCss: css });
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
        if (canPreview(path)) preview(path);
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
