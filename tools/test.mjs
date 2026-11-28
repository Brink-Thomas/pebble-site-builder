#!/usr/bin/env node
/* Pebble's tests: run the real browser code in Node.   npm test */

import fs from 'node:fs';
import path from 'node:path';
import { execSync } from 'node:child_process';
import { loadPebble } from './pebble-node.mjs';

const { S, C, K, D, baseCss, root } = loadPebble();
let failed = 0;
let passed = 0;
function test(name, fn) {
  try { fn(); passed++; console.log(`  ✓ ${name}`); } catch (err) { failed++; console.log(`  ✗ ${name}\n      ${err.message}`); }
}
function eq(a, b, msg) {
  if (a === b) return;
  const sa = String(a), sb = String(b);
  let i = 0;
  while (i < sa.length && sa[i] === sb[i]) i++;
  throw new Error(`${msg || 'not equal'} (first difference at ${i}): …${JSON.stringify(sa.slice(Math.max(0, i - 60), i + 60))} vs …${JSON.stringify(sb.slice(Math.max(0, i - 60), i + 60))}`);
}
function ok(v, msg) { if (!v) throw new Error(msg || 'expected true'); }
const read = (p) => JSON.parse(fs.readFileSync(path.join(root, p), 'utf8'));
const compile = (raw) => C.compileSite(raw, { baseCss });

const starters = ['docs/examples/minimal.json', 'docs/examples/blog.json', 'docs/examples/business.json', 'docs/examples/stories.json', 'example-site/site.json'];

console.log('Determinism');
for (const f of starters) {
  test(`${f}: compiles to the same files twice`, () => {
    const a = compile(read(f)); const b = compile(read(f));
    eq(JSON.stringify(a), JSON.stringify(b));
  });
  test(`${f}: normalising is idempotent (stable ids)`, () => {
    const once = S.normalizeSite(read(f));
    eq(JSON.stringify(S.normalizeSite(once)), JSON.stringify(once));
  });
  test(`${f}: compiled site.json reads back to the same files`, () => {
    const a = compile(read(f));
    const b = compile(JSON.parse(a['site.json']));
    eq(JSON.stringify(a), JSON.stringify(b));
  });
  test(`${f}: the checker finds no problems or changes`, () => {
    const raw = read(f);
    const issues = K.explain(raw, C.withExcerpts(S.normalizeSite(raw))).filter((i) => i.level !== 'info');
    eq(issues.length, 0, issues.map((i) => `${i.path}: ${i.msg}`).join(' | '));
  });
}

console.log('Migration');
test('a version 5 site (v5-stable example) opens and compiles', () => {
  let v5;
  try { v5 = JSON.parse(execSync('git show v5-stable:example-site/site.json', { cwd: root, encoding: 'utf8' })); } catch { v5 = null; }
  if (!v5) { console.log('      (v5-stable not available: skipped)'); return; }
  const site = S.normalizeSite(v5);
  eq(site.version, S.VERSION);
  eq(site.settings.language, 'en');
  ok(compile(v5)['index.html'].includes('<html lang="en">'));
});
test('v5 typography.customFont becomes customFonts[0]', () => {
  const site = S.normalizeSite({ version: 5, settings: { typography: { customFont: { name: 'Raleway', url: 'https://fonts.googleapis.com/css2?family=Raleway:wght@300;400;600;700&display=swap' } } } });
  eq(site.settings.typography.customFonts.length, 1);
  ok(site.settings.typography.customFonts[0].url.includes('wght@300;400;600;700'), 'keeps the weights');
  ok(!('customFont' in site.settings.typography));
});

console.log('Features');
const stories = compile(read('docs/examples/stories.json'));
test('language: <html lang="nl"> and Dutch dates', () => {
  ok(stories['index.html'].includes('<html lang="nl">'));
  ok(stories['blog/de-nacht-van-het-vertrek.html'].includes('Gepubliceerd op <time datetime="2026-07-14T20:44">14 juli 2026 om 20:44</time>'));
});
test('dates in every built-in language', () => {
  eq(D.formatDate('2026-10-16', 'nl', 'short'), '16 okt 2026');
  eq(D.formatDate('2026-10-16', 'de', 'long'), '16. Oktober 2026');
  eq(D.formatDate('2026-10-16', 'en', 'long'), '16 October 2026');
  eq(D.formatMonth('2026-10-16', 'nl'), 'Oktober 2026');
});
test('static paging: index-page-2.html and index-page-3.html with a pager', () => {
  ok(stories['index-page-2.html'] && stories['index-page-3.html'] && !stories['index-page-4.html']);
  ok(stories['index-page-2.html'].includes('<span class="pagination__current" aria-current="page">2</span>'));
});
test('categories: a category page lists only its posts', () => {
  const html = stories['onderweg.html'];
  ok(html.includes('De trein naar het noorden') && !html.includes('De nacht van het vertrek'));
});
test('sub-menu and current section on a post', () => {
  const html = stories['blog/een-nieuw-begin.html'];
  ok(html.includes('site-menu__item site-menu__item--active site-menu__item--has-sub'));
  ok(html.includes('<ul class="site-menu__sub">'));
  ok(html.includes('<a class="site-menu__button" href="../mozaiek.html">'));
});
test('search: index + script, results page works without JS', () => {
  ok(stories['search-index.json'] && stories['pebble.js']);
  eq(JSON.parse(stories['search-index.json']).items.filter((i) => i.type === 'post').length, 8);
  ok(stories['zoeken.html'].includes('<ol class="search-results__list"><li class="search-result">'));
  ok(stories['index.html'].includes('<script src="pebble.js" defer></script>'));
});
test('embeds: {{root}} and relative links fixed on blog/ pages', () => {
  ok(stories['blog/een-nieuw-begin.html'].includes('<a href="../contact.html">Contact</a> · <a href="../zoeken.html">Zoeken</a>'));
  eq(C.fixEmbed('<a href="https://x.org/a">x</a><img src="/abs.png"><a href="#top">t</a>', '../'), '<a href="https://x.org/a">x</a><img src="/abs.png"><a href="#top">t</a>');
});
test('body and section hooks', () => {
  ok(stories['contact.html'].includes('<body class="is-page page-contact" id="top">'));
  ok(stories['index.html'].includes('class="page-section page-section--filled page-section--light page-section--tall page-section--v-center page-section--exact home-banner" id="welkom"'));
});
test('comments, breadcrumb, prev/next, no cover', () => {
  const html = stories['blog/een-nieuw-begin.html'];
  ok(html.includes('<h2 class="post-comments__title">Reacties</h2>'), 'commentCount: false');
  ok(html.includes('<nav class="block-breadcrumb post-breadcrumb"'));
  ok(html.includes('class="post-nav__prev"'));
  ok(!html.includes('post-header__cover'));
});
test('rich text keeps sup, colour spans and empty stanza lines', () => {
  eq(D.sanitizeRichText('<p>76<sup>ste</sup> <span class="text-primary">x</span> <span style="color:red">y</span></p><p><br></p>'),
    '<p>76<sup>ste</sup> <span class="text-primary">x</span> y</p><p><br></p>');
});
test('fonts: a bare name asks for no weights (Lobster works); a link keeps its weights', () => {
  eq(D.parseCustomFont('Lobster').url, 'https://fonts.googleapis.com/css2?family=Lobster&display=swap');
  ok(stories['global.css'].startsWith('@import url("https://fonts.googleapis.com/css2?family=Raleway:wght@400;700&family=Lobster&display=swap");'));
  ok(stories['global.css'].includes('--page-width: 960px;'));
});
test('giscus only when every id is set', () => {
  const raw = read('docs/examples/stories.json');
  raw.settings.comments = { provider: 'giscus', repo: 'me/site', repoId: 'R_1', category: 'Comments', categoryId: 'DIC_1' };
  ok(compile(raw)['blog/een-nieuw-begin.html'].includes('src="https://giscus.app/client.js"'));
  raw.settings.comments.categoryId = '';
  ok(!compile(raw)['blog/een-nieuw-begin.html'].includes('giscus.app'));
});
test('reserved -page-N names and unknown blocks are reported', () => {
  const raw = { generator: 'Pebble', version: 6, pages: [{ file: 'index.html', sections: [{ columns: [{ blocks: [{ type: 'video' }] }] }] }, { file: 'news-page-2.html' }] };
  const issues = K.explain(raw, S.normalizeSite(raw));
  ok(issues.some((i) => i.level === 'error' && /reserved/.test(i.msg)));
  ok(issues.some((i) => i.level === 'error' && /Unknown block type/.test(i.msg)));
});

console.log('Bugs (round 2)');
/** Declarations of the top-level rules whose selector list contains `selector` (comments removed). */
function cssDecls(selector, css = baseCss) {
  const out = {};
  const clean = css.replace(/\/\*[\s\S]*?\*\//g, '');
  const top = clean.replace(/@media[^{]*\{(?:[^{}]*\{[^{}]*\})*[^{}]*\}/g, '');   // leave out media queries
  for (const m of top.matchAll(/([^{}]+)\{([^{}]*)\}/g)) {
    if (!m[1].split(',').map((x) => x.trim()).includes(selector)) continue;
    for (const d of m[2].split(';')) { const i = d.indexOf(':'); if (i > 0) out[d.slice(0, i).trim()] = d.slice(i + 1).trim(); }
  }
  return out;
}
test('B1: photo boxes with a fixed shape clip their photo (a portrait photo can’t stretch a tile)', () => {
  for (const sel of ['.blog-card__media', '.block-card__media', '.block-image--cropped .block-image__media']) {
    eq(cssDecls(sel).overflow, 'hidden', `${sel} overflow`);
  }
  for (const sel of ['.blog-card__media img', '.block-card__media img']) {
    const d = cssDecls(sel);
    ok(d.height === '100%' && d['object-fit'] === 'cover', `${sel} fills its box`);
  }
});
test('B2: the header is painted above <main> (phone menu, drop-downs, search pop-up)', () => {
  const header = cssDecls('.site-header');
  const columns = cssDecls('.section-columns');
  ok(header.position === 'relative' && Number(header['z-index']) > Number(columns['z-index']), `header z-index ${header['z-index']} vs columns ${columns['z-index']}`);
  ok(Number(header['z-index']) >= 40, 'above the drop-down panels (z-index 30)');
});
test('B3: long one-word titles wrap in feeds, cards and post headers', () => {
  for (const sel of ['.blog-card__title', '.block-card__title', '.post-header__title']) eq(cssDecls(sel)['overflow-wrap'], 'anywhere', sel);
});

console.log('Version 7 features');
const post7 = stories['blog/een-nieuw-begin.html'];
const withSettings = (fn) => { const raw = read('docs/examples/stories.json'); fn(raw); return compile(raw); };
test('a version 6 site (v6-stable stories.json) opens and keeps its old output', () => {
  let v6;
  try { v6 = JSON.parse(execSync('git show v6-stable:docs/examples/stories.json', { cwd: root, encoding: 'utf8' })); } catch { v6 = null; }
  if (!v6) { console.log('      (v6-stable not available: skipped)'); return; }
  const site = S.normalizeSite(v6);
  eq(site.version, 7);
  eq(JSON.stringify(site.settings.header), '{"sticky":"none"}');
  eq(site.settings.blog.prevNextPosition, 'after-comments');
  const html = compile(v6)['blog/een-nieuw-begin.html'];
  ok(html.includes('<h2 class="post-comments__title">Reacties (2)</h2>'), 'count kept');
  ok(html.indexOf('class="post-comments"') < html.indexOf('class="post-nav"'), 'previous/next still after the comments');
  ok(html.includes('<time class="comment__date" datetime="2026-11-04T10:12">4 november 2026 om 10:12</time>'), 'comment date and time as before');
});
test('G1: a date format per place (feed, comments, search; post header uses the site default)', () => {
  ok(stories['index.html'].includes('<time class="blog-card__date" datetime="2026-11-03">3 nov 2026</time>'), 'feed short');
  ok(post7.includes('<time class="comment__date" datetime="2026-11-04">04-11-2026</time>'), 'comments numeric, no time');
  ok(stories['blog/de-nacht-van-het-vertrek.html'].includes('14 juli 2026 om 20:44'), 'post header long');
  ok(stories['zoeken.html'].includes('<time class="search-result__date" datetime="2026-11-03">3 nov 2026</time>'), 'results short');
  eq(JSON.parse(stories['search-index.json']).items[0].dateText, '3 nov 2026');
});
test('G2: comment count: off, placed with {n}, singular', () => {
  ok(post7.includes('<h2 class="post-comments__title">Reacties</h2>'));
  const placed = withSettings((r) => { r.settings.labels.comments = '{n} reacties'; r.settings.labels.commentsOne = '{n} reactie'; r.settings.blog.commentCount = true; });
  ok(placed['blog/een-nieuw-begin.html'].includes('<h2 class="post-comments__title">2 reacties</h2>'), '{n} placed, no extra (2)');
  const one = withSettings((r) => { r.settings.labels.comments = '{n} reacties'; r.settings.labels.commentsOne = '{n} reactie'; r.posts.find((p) => p.comments && p.comments.length).comments.pop(); });
  ok(one['blog/een-nieuw-begin.html'].includes('<h2 class="post-comments__title">1 reactie</h2>'), 'singular');
});
test('G3: singular search label, and a changed plural carries over to its singular', () => {
  const nl = D.labelsFor('nl', {});
  eq(D.plural(nl, 'searchResults', 1, { q: 'zee' }), '1 resultaat voor “zee”');
  eq(D.plural(nl, 'searchResults', 3, { q: 'zee' }), '3 resultaten voor “zee”');
  eq(D.labelsFor('nl', { searchResults: '{n} treffers' }).searchResultsOne, '{n} treffers');
  eq(JSON.stringify(D.normalizeLabels({ searchResults: '{n} treffers', searchResultsOne: '{n} treffers' }, 'nl')), '{"searchResults":"{n} treffers"}');
  ok(stories['zoeken.html'].includes('data-label-results-one="1 resultaat voor “{q}”"'));
  ok(C.PEBBLE_JS.includes("data-label-results-one"));
});
test('G4: previous/next before the comments, titles only', () => {
  ok(post7.indexOf('class="post-nav') < post7.indexOf('class="post-comments"'));
  ok(post7.includes('<nav class="post-nav post-nav--titles"'));
});
test('G5: the search icon as a menu item, before the button; a search box in the phone menu', () => {
  const nav = post7.slice(post7.indexOf('<ul class="site-menu">'), post7.indexOf('</nav>'));
  ok(nav.indexOf('site-menu__item--search') > 0 && nav.indexOf('site-menu__item--search') < nav.indexOf('site-menu__button'));
  ok(nav.includes('<form class="site-search__form site-menu__search-form" action="../zoeken.html"'));
  ok(nav.includes('class="icon icon--solid"'));
  ok(post7.includes('<script src="../pebble.js" defer></script>'));
});
test('G6: a copy-to-sender box only with a form service, and the checker explains it', () => {
  ok(stories['contact.html'].includes('form__field--checkbox form__field--copy-to-sender'));
  const raw = read('docs/examples/stories.json');
  const form = raw.pages.find((p) => p.file === 'contact.html').sections.flatMap((s) => s.columns.flatMap((c) => c.blocks)).find((b) => b.type === 'form');
  form.data.action = ''; form.data.email = 'info@example.org';
  ok(!compile(raw)['contact.html'].includes('copy-to-sender'), 'hidden in mailto mode');
  ok(K.explain(raw, S.normalizeSite(raw)).some((i) => i.level === 'warn' && /can’t send a copy/.test(i.msg)));
  eq(S.normalizeBlockData('form', { fields: [{ type: 'text', name: 'a', role: 'copy-to-sender' }] }).fields[0].role, '');
});
test('G7: redirect files at any depth, with refresh, canonical and a link; collisions removed', () => {
  const deep = stories['mijn-verhalen/in-de-vrijheid/2220193_een-nieuw-begin/index.html'];
  ok(deep.includes('<meta http-equiv="refresh" content="0; url=../../../blog/een-nieuw-begin.html">'));
  ok(deep.includes('<link rel="canonical" href="https://www.example.org/blog/een-nieuw-begin.html">'));
  ok(deep.includes('<a href="../../../blog/een-nieuw-begin.html">Een nieuw begin</a>'));
  ok(stories['mijn-verhalen/index.html'].includes('url=../verhalen.html'));
  ok(C.isPebblePage(deep), 'marked as Pebble’s, so sync removes it when it is no longer listed');
  const raw = read('docs/examples/stories.json');
  raw.settings.redirects = [{ from: '/contact', to: 'index.html' }, { from: '/old/', to: 'nope.html' }, { from: '/assets/x', to: 'index.html' }, { from: '/a.html', to: 'index.html' }, { from: '/ok/', to: 'contact.html#form' }];
  const site = S.normalizeSite(raw);
  eq(JSON.stringify(site.settings.redirects), '[{"from":"/ok","to":"contact.html#form"}]');
  const issues = K.explain(raw, site).filter((i) => i.level === 'error').map((i) => i.path);
  eq(issues.join(' '), 'settings.redirects[0].from settings.redirects[1].to settings.redirects[2].from settings.redirects[3].from');
  ok(compile(raw)['ok/index.html'].includes('url=../contact.html#form'));
});
test('G8: sticky header: "menu" keeps the sections above the menu out of the sticky header', () => {
  ok(post7.includes('<header class="site-header site-header--sticky">'));
  const raw = read('docs/examples/stories.json');
  raw.header.sections.unshift({ columns: [{ blocks: [{ type: 'text', data: { html: '<p>Welkom</p>' } }] }] });
  const html = compile(raw)['index.html'];
  ok(html.indexOf('<div class="site-header-intro">') < html.indexOf('Welkom') && html.indexOf('Welkom') < html.indexOf('<header class="site-header site-header--sticky">'));
  const css = baseCss.replace(/\s+/g, ' ');
  ok(/@media \(min-width: 721px\) \{ \.site-header--sticky \{ position: sticky; top: 0;/.test(css));
});
test('G9: arrow pager, date below the title, exact height, solid search icon', () => {
  ok(stories['index-page-2.html'].includes('<a class="pagination__prev" href="index.html" rel="prev" aria-label="Vorige">‹</a>'));
  const below = withSettings((r) => { r.pages[0].sections.forEach((s) => s.columns.forEach((c) => c.blocks.forEach((b) => { if (b.type === 'blog-feed') b.data.datePosition = 'below'; }))); });
  ok(/<h3 class="blog-card__title">[^<]*<\/h3><time class="blog-card__date"/.test(below['index.html']));
  ok(stories['index.html'].includes('page-section--exact'));
  eq(cssDecls('.page-section--exact').height, 'var(--section-min-height)');
  eq(cssDecls('.icon--solid')['stroke-width'], '3');
});

console.log(`\n${passed} passed, ${failed} failed`);
process.exit(failed ? 1 : 0);
