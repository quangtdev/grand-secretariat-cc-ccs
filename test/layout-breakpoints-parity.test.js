// CSS cannot read the breakpoint registry, so every width literal used in a media or stage-container
// query must be a value of its group in src/ui/layout-breakpoints.js. A mismatch names file:line.
import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { BREAKPOINTS } from '../src/ui/layout-breakpoints.js';

const STYLES = path.join(path.dirname(fileURLToPath(import.meta.url)), '..', 'src', 'styles');
const GROUP_OF_PREFIX = { 'court-': 'shell', 'standup-call-': 'standupCall', 'order-rail-': 'orderRail' };
const REM_PX = 16;

const groupOf = (file) => Object.entries(GROUP_OF_PREFIX).find(([prefix]) => file.startsWith(prefix))?.[1];

/** Every px width a query in `css` tests, with its 1-based line. min-width N means "from N", i.e. N - 1. */
function queryWidths(css) {
  const found = [];
  css.split('\n').forEach((text, index) => {
    const line = index + 1;
    if (text.includes('@media')) {
      for (const [, kind, px] of text.matchAll(/(max|min)-width:\s*(\d+)px/g)) found.push({ line, px: kind === 'min' ? Number(px) - 1 : Number(px), text });
    }
    if (text.includes('@container')) {
      for (const [, rem] of text.matchAll(/(?:max-width:|width\s*<)\s*([\d.]+)rem/g)) found.push({ line, px: Number(rem) * REM_PX, text });
    }
  });
  return found;
}

test('query width extraction reads media and container forms', () => {
  const css = '@media (max-width: 820px) {\n@media (min-width: 1101px) {\n@container stage (max-width: 40rem) {\n@media (pointer: coarse) {';
  assert.deepEqual(queryWidths(css).map((q) => q.px), [820, 1100, 640]);
});

test('every width in a layout stylesheet is a registered breakpoint of its group', () => {
  const files = fs.readdirSync(STYLES).filter((file) => file.endsWith('.css') && groupOf(file));
  assert.ok(files.length > 0, 'found no layout stylesheets');
  const problems = [];
  for (const file of files) {
    const group = groupOf(file);
    const allowed = Object.values(BREAKPOINTS[group]);
    for (const { line, px, text } of queryWidths(fs.readFileSync(path.join(STYLES, file), 'utf8'))) {
      if (!allowed.includes(px)) problems.push(`${file}:${line} uses ${px}px, not in ${group} [${allowed.join(', ')}]: ${text.trim()}`);
    }
  }
  assert.deepEqual(problems, []);
});
