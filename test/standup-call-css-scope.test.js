// Scope guards for the standup call's responsive CSS: its rules must reach only its own world.
//  1. every selector in standup-call-responsive-grid.css names `[data-call-view="grid"]`, so the
//     narrow-stage container rules can never hit the filmstrip (whose stage is a strip or column);
//  2. any selector in a standup stylesheet that names a class of the shared shell (.shell, .dock,
//     .rail, .stage, .dock-tab, .rail-expand) also carries the world or the call view, so the
//     other six worlds never see it.
import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const STYLES = path.join(path.dirname(fileURLToPath(import.meta.url)), '..', 'src', 'styles');
const read = (file) => fs.readFileSync(path.join(STYLES, file), 'utf8');
const SHARED_SHELL_CLASS = /\.(shell|dock|rail|stage|dock-tab|rail-expand)(?![\w-])/;

/** Every rule's selectors (split on top-level commas) with the line the rule starts on. Comments are blanked, @-rules are descended into. */
function selectorsOf(css) {
  const clean = css.replace(/\/\*[\s\S]*?\*\//g, (comment) => comment.replace(/[^\n]/g, ' '));
  const found = [];
  const re = /([^{}]+)\{/g;
  let match;
  while ((match = re.exec(clean))) {
    const prelude = match[1].trim();
    if (!prelude || prelude.startsWith('@')) continue;
    const line = clean.slice(0, match.index + match[0].length - 1).split('\n').length;
    let depth = 0;
    let current = '';
    for (const ch of prelude) {
      if (ch === '(' || ch === '[') depth++;
      if (ch === ')' || ch === ']') depth--;
      if (ch === ',' && depth === 0) { found.push({ line, selector: current.trim() }); current = ''; } else current += ch;
    }
    found.push({ line, selector: current.trim() });
  }
  return found;
}

test('selector extraction splits lists and skips at-rules', () => {
  const found = selectorsOf('@container stage (width < 3rem) {\n a, :is(b, c) d { x: y }\n}\n/* .shell { } */');
  assert.deepEqual(found.map((f) => f.selector), ['a', ':is(b, c) d']);
});

test('every selector of the responsive grid file names the grid view', () => {
  const file = 'standup-call-responsive-grid.css';
  const css = read(file);
  const found = selectorsOf(css);
  assert.ok(found.length > 0, 'no selectors found');
  const loose = found.filter(({ selector }) => !selector.includes('[data-call-view="grid"]')).map(({ line, selector }) => `${file}:${line} ${selector}`);
  assert.deepEqual(loose, []);
});

test('standup selectors that name a shared shell class also name the world or the call view', () => {
  const files = fs.readdirSync(STYLES).filter((file) => file.startsWith('standup-call-') && file.endsWith('.css'));
  const loose = [];
  for (const file of files) {
    for (const { line, selector } of selectorsOf(read(file))) {
      if (SHARED_SHELL_CLASS.test(selector) && !selector.includes('[data-world="standup-call"]') && !selector.includes('[data-call-view')) loose.push(`${file}:${line} ${selector}`);
    }
  }
  assert.deepEqual(loose, []);
});
