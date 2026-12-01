// CSS cannot read the breakpoint registry (src/ui/layout-breakpoints.js), so every width condition in
// a media or container query of ANY stylesheet under src/styles must repeat a registry value of the
// file's group, with the same inclusiveness (name suffix: AtOrBelow = max inclusive, Below = max
// exclusive, From / MinWidth = min inclusive). A width form this parser cannot classify fails too,
// so a new spelling cannot slip past the check. Problems name file:line.
import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { BREAKPOINTS } from '../src/ui/layout-breakpoints.js';

const STYLES = path.join(path.dirname(fileURLToPath(import.meta.url)), '..', 'src', 'styles');
const GROUP_OF_PREFIX = { 'court-': 'shell', 'standup-call-': 'standupCall', 'order-rail-': 'orderRail' };
const REM_PX = 16;
const KINDS = [[/AtOrBelow$/, 'max', true], [/Below$/, 'max', false], [/(From|MinWidth)$/, 'min', true]];
const OPS = { '<': ['max', false], '<=': ['max', true], '>': ['min', false], '>=': ['min', true] };
const FLIP = { '<': '>', '<=': '>=', '>': '<', '>=': '<=' };

const groupOf = (file) => Object.entries(GROUP_OF_PREFIX).find(([prefix]) => file.startsWith(prefix))?.[1];

/** "48.5rem" -> 776, "777px" -> 777; anything else (em, calc, var, a bare number) -> null. */
function lengthPx(token) {
  const m = /^(\d+\.?\d*|\.\d+)(px|rem)$/.exec(token ?? '');
  return m ? Number(m[1]) * (m[2] === 'rem' ? REM_PX : 1) : null;
}

/** One `( ... )` width feature -> [{bound, inclusive, px}], or null when its form is not understood. */
function classifyFeature(text) {
  const t = text.replace(/(<=|>=|<|>|=|:)/g, ' $1 ').trim().toLowerCase().split(/\s+/);
  const cond = (bound, inclusive, token) => (lengthPx(token) === null ? null : { bound, inclusive, px: lengthPx(token) });
  let found;
  if (t.length === 3 && /^(min|max)-width$/.test(t[0]) && t[1] === ':') found = [cond(t[0].slice(0, 3), true, t[2])];
  else if (t.length === 3 && t[0] === 'width' && OPS[t[1]]) found = [cond(...OPS[t[1]], t[2])];
  else if (t.length === 3 && t[2] === 'width' && OPS[t[1]]) found = [cond(...OPS[FLIP[t[1]]], t[0])];
  else if (t.length === 5 && t[2] === 'width' && ['<', '<='].includes(t[1]) && ['<', '<='].includes(t[3])) {
    found = [cond(...OPS[FLIP[t[1]]], t[0]), cond(...OPS[t[3]], t[4])];
  } else return null;
  return found.includes(null) ? null : found;
}

/** Every width condition of every @media / @container prelude in `css`, with its 1-based line; `unclassified` lists what could not be read. */
export function widthConditions(css) {
  const clean = css.replace(/\/\*[\s\S]*?\*\//g, (c) => c.replace(/[^\n]/g, ' '));
  const conditions = [];
  const unclassified = [];
  for (const m of clean.matchAll(/@(media|container)\b([^{;]*)[{;]/g)) {
    const line = clean.slice(0, m.index).split('\n').length;
    let rest = m[2];
    for (const [whole, inner] of [...rest.matchAll(/\(([^()]*)\)/g)]) {
      if (!/width|inline-size/i.test(inner)) continue;
      const parsed = classifyFeature(inner);
      if (parsed) { conditions.push(...parsed.map((c) => ({ ...c, line, text: whole }))); rest = rest.replace(whole, ' '); }
    }
    if (/width|inline-size/i.test(rest)) unclassified.push({ line, text: m[0].replace(/\s+/g, ' ').trim() });
  }
  return { conditions, unclassified };
}

/** Problems (strings) of one stylesheet against the registry group it belongs to (undefined: none). */
export function parityProblems(file, css, group, registry = BREAKPOINTS) {
  const { conditions, unclassified } = widthConditions(css);
  const problems = unclassified.map(({ line, text }) => `${file}:${line} width query form not understood: ${text}`);
  const entries = Object.entries(registry[group] ?? {}).flatMap(([name, px]) => {
    const kind = KINDS.find(([re]) => re.test(name));
    return kind ? [{ name, px, bound: kind[1], inclusive: kind[2] }] : [];
  });
  for (const { line, bound, inclusive, px, text } of conditions) {
    const what = `${bound}${inclusive ? ' inclusive' : ' exclusive'} ${px}px`;
    if (!group) problems.push(`${file}:${line} ${what}: no breakpoint group for this file (court-, standup-call-, order-rail-): ${text}`);
    else if (!entries.some((e) => e.bound === bound && e.inclusive === inclusive && e.px === px)) problems.push(`${file}:${line} ${what} is not in ${group} [${entries.map((e) => `${e.name}=${e.px}`).join(', ')}]: ${text}`);
  }
  return problems;
}

test('every registry name is a width kind the parity check understands, or a height', () => {
  for (const [group, values] of Object.entries(BREAKPOINTS)) {
    for (const name of Object.keys(values)) assert.ok(KINDS.some(([re]) => re.test(name)) || /MinHeight$/.test(name), `${group}.${name}`);
  }
});

test('width forms are read: min/max, range, reversed, px and rem, several lines', () => {
  const css = '@media (max-width: 1100px) {}\n@media (width <= 68.75rem) {}\n@media\n  (min-width:\n 700px) and (max-width: 900px) {}\n@container stage (700px <= width < 56.25rem) {}\n@media (1100px >= width) {}\n/* @media (width < 1px) */';
  const { conditions, unclassified } = widthConditions(css);
  assert.deepEqual(unclassified, []);
  assert.deepEqual(conditions.map((c) => `${c.line}:${c.bound}${c.inclusive ? '=' : ''}${c.px}`), ['1:max=1100', '2:max=1100', '3:min=700', '3:max=900', '6:min=700', '6:max900', '7:max=1100']);
});

test('the registered values pass in the forms CSS may use', () => {
  const ok = (group, css) => assert.deepEqual(parityProblems('x.css', css, group), [], css);
  ok('shell', '@media (max-width: 1100px) {}');
  ok('shell', '@media (width <= 68.75rem) {}');
  ok('standupCall', '@container stage (width < 56.25rem) {}');
  ok('standupCall', '@container stage (width >= 700px) {}');
  ok('standupCall', '@container stage (700px <= width < 900px) {}');
  ok('orderRail', '@container stage (width < 44rem) {}');
  ok('orderRail', '@media (pointer: coarse) {}\n@media (prefers-reduced-motion: reduce) {}');
});

test('anything else is rejected: other values, other rem spellings, other inclusiveness, unknown forms', () => {
  const bad = (group, css, file = 'x.css') => assert.ok(parityProblems(file, css, group).length > 0, css);
  bad('shell', '@media (width <= 777px) {}');
  bad('shell', '@media (max-width: 48.5rem) {}'); // 776
  bad('standupCall', '@container stage (width < 777px) {}');
  bad('shell', '@media (min-width: 48.5rem) {}');
  bad('standupCall', '@container stage (width >= 777px) {}');
  bad('shell', '@media\n  (max-width:\n 777px) {}'); // split over lines
  bad('shell', '@media (width < 1100px) {}'); // registered inclusive (AtOrBelow), written exclusive
  bad('shell', '@media (max-width: 1099.5px) {}');
  bad('standupCall', '@container stage (max-width: 56.25rem) {}'); // registered exclusive (Below), written inclusive
  bad('standupCall', '@container stage (width <= 900px) {}');
  bad('standupCall', '@container stage (width > 700px) {}'); // exclusive min: no registry name for it
  bad('standupCall', '@container stage (width < 700px) {}'); // 700 is a min (MinWidth), not a max
  bad('orderRail', '@container stage (width < 56.25rem) {}'); // a value of another group
  bad('shell', '@media (width = 1100px) {}');
  bad('shell', '@media (max-width: 68.75em) {}');
  bad('shell', '@media (width < calc(1000px + 100px)) {}');
  bad('standupCall', '@container (inline-size < 900px) {}');
  bad('standupCall', '@container stage (900px > width > 700px) {}');
  bad(undefined, '@media (max-width: 1100px) {}', 'world-themes.css'); // a file without a group
});

test('every width in every stylesheet under src/styles is a registered breakpoint of its group', () => {
  const files = fs.readdirSync(STYLES).filter((file) => file.endsWith('.css'));
  assert.ok(files.length > 0, 'found no stylesheets');
  const problems = files.flatMap((file) => parityProblems(file, fs.readFileSync(path.join(STYLES, file), 'utf8'), groupOf(file)));
  assert.deepEqual(problems, []);
});
