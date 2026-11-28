#!/usr/bin/env node
/* ==========================================================================
   Pebble from the command line.

     node tools/compile.mjs <site.json> [outDir] [options]
     npm run compile -- site.json out

   Writes every file of the website into outDir (site.json, global.css,
   pages, posts, paged lists, search files), using exactly the code the
   editor publishes with. Prints what Pebble would remove or change.

   Options
     --check        only check site.json; write nothing (exit code 1 on problems)
     --write-json   also rewrite the input site.json, normalised (stable ids, defaults filled in)
     --clean        empty outDir's Pebble files first (*.html, blog/, site.json, global.css, …)
     --quiet        no list of written files
   ========================================================================== */

import fs from 'node:fs';
import path from 'node:path';
import { loadPebble, parseJson } from './pebble-node.mjs';

const args = process.argv.slice(2);
const flags = new Set(args.filter((a) => a.startsWith('--')));
const [input, outDir] = args.filter((a) => !a.startsWith('--'));

if (!input || flags.has('--help')) {
  console.log('Usage: node tools/compile.mjs <site.json> [outDir] [--check] [--write-json] [--clean] [--quiet]');
  process.exit(input ? 0 : 2);
}

const { S, C, K, baseCss } = loadPebble();

let raw;
try {
  raw = parseJson(fs.readFileSync(input, 'utf8'), path.basename(input));
} catch (err) {
  console.error(`✗ ${err.message}`);
  process.exit(1);
}

const site = C.withExcerpts(S.normalizeSite(raw));
const issues = K ? K.explain(raw, site) : [];
const counts = { error: 0, warn: 0, info: 0 };
for (const i of issues) {
  counts[i.level]++;
  console.log(`${{ error: '✗', warn: '!', info: '·' }[i.level]} ${i.path || '(file)'}: ${i.msg}`);
}
console.log(`${site.pages.length} pages, ${site.posts.length} posts · ${counts.error} problems, ${counts.warn} changes, ${counts.info} notes`);

if (flags.has('--check')) process.exit(counts.error ? 1 : 0);

if (flags.has('--write-json')) {
  fs.writeFileSync(input, JSON.stringify(site, null, 2) + '\n');
  console.log(`rewrote ${input}`);
}

if (!outDir) process.exit(counts.error ? 1 : 0);

const files = C.compileSite(site, { baseCss });

if (flags.has('--clean') && fs.existsSync(outDir)) {
  const pebbleOwned = (p) => /\.html$/.test(p) || ['site.json', 'global.css', 'theme.css', 'search-index.json', 'pebble.js'].includes(p);
  for (const name of fs.readdirSync(outDir)) {
    if (pebbleOwned(name)) {
      const text = name.endsWith('.html') ? fs.readFileSync(path.join(outDir, name), 'utf8') : '';
      if (!name.endsWith('.html') || C.isPebblePage(text)) fs.rmSync(path.join(outDir, name));
    }
  }
  const blog = path.join(outDir, 'blog');
  if (fs.existsSync(blog)) for (const name of fs.readdirSync(blog)) if (name.endsWith('.html') && C.isPebblePage(fs.readFileSync(path.join(blog, name), 'utf8'))) fs.rmSync(path.join(blog, name));
}

for (const [file, content] of Object.entries(files)) {
  const full = path.join(outDir, file);
  fs.mkdirSync(path.dirname(full), { recursive: true });
  fs.writeFileSync(full, content);
  if (!flags.has('--quiet')) console.log(`  wrote ${file} (${content.length})`);
}
console.log(`${Object.keys(files).length} files in ${outDir}`);
process.exit(counts.error ? 1 : 0);
