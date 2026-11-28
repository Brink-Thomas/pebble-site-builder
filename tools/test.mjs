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
  eq(site.version, 6);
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
  ok(stories['index.html'].includes('class="page-section page-section--filled page-section--light page-section--tall page-section--v-center home-banner" id="welkom"'));
});
test('comments, breadcrumb, prev/next, no cover', () => {
  const html = stories['blog/een-nieuw-begin.html'];
  ok(html.includes('<h2 class="post-comments__title">Reacties (2)</h2>'));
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

console.log(`\n${passed} passed, ${failed} failed`);
process.exit(failed ? 1 : 0);
