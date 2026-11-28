/* ==========================================================================
   Pebble in Node: loads the same browser scripts the editor uses
   (lib/design.js, site-state.js, compiler.js, site-check.js) into a jsdom
   window, so tools and tests run the exact code that publishes websites.
   ========================================================================== */

import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { JSDOM } from 'jsdom';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const SCRIPTS = ['design.js', 'legacy-format.js', 'site-state.js', 'compiler.js', 'site-check.js'];

/** @returns {{ D, S, C, K, baseCss: string, root: string, window }} */
export function loadPebble() {
  const dom = new JSDOM('<!doctype html><html><head></head><body></body></html>', { runScripts: 'outside-only' });
  const w = dom.window;
  for (const file of SCRIPTS) {
    const full = path.join(ROOT, 'lib', file);
    if (fs.existsSync(full)) w.eval(fs.readFileSync(full, 'utf8'));
  }
  return {
    D: w.PebbleDesign,
    S: w.PebbleState,
    C: w.PebbleCompiler,
    K: w.PebbleCheck,
    baseCss: fs.readFileSync(path.join(ROOT, 'lib', 'site-base.css'), 'utf8'),
    root: ROOT,
    window: w,
  };
}

/** JSON.parse with a "line X, column Y" message. */
export function parseJson(text, name = 'site.json') {
  try {
    return JSON.parse(text);
  } catch (err) {
    const m = String(err.message).match(/position (\d+)/);
    if (m) {
      const before = text.slice(0, Number(m[1]));
      const line = before.split('\n').length;
      const col = Number(m[1]) - before.lastIndexOf('\n');
      throw new Error(`${name} is not valid JSON (line ${line}, column ${col}): ${err.message}`);
    }
    throw new Error(`${name} is not valid JSON: ${err.message}`);
  }
}
