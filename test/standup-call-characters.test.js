// Standup-call characters: seeded look, pose mapping and the safety/shape of the SVG markup.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import {
  appearanceOf, BODY_PALETTE, ACCENT_PALETTE, ACCESSORIES, BACKDROPS, HAIR_STYLES, HEAD_SHAPES,
} from '../src/board/standup-call-seeded-appearance.js';
import { characterSvg } from '../src/board/standup-call-character-svg.js';
import { poseOf, POSES } from '../src/board/standup-call-character-expressions.js';

const ids = Array.from({ length: 200 }, (_, i) => `session-${i * 7919}-${i}`);

test('the same id always gets the same look; different ids differ', () => {
  assert.deepEqual(appearanceOf('abc-123'), appearanceOf('abc-123'));
  assert.equal(characterSvg(appearanceOf('abc-123')), characterSvg(appearanceOf('abc-123')));
  assert.notDeepEqual(appearanceOf('abc-123'), appearanceOf('abc-124'));
});

test('200 ids reach every body colour, accessory, backdrop, hair style and head shape', () => {
  const seen = { bodyIndex: new Set(), accessory: new Set(), backdrop: new Set(), hairStyle: new Set(), headShape: new Set() };
  for (const id of ids) {
    const a = appearanceOf(id);
    for (const key of Object.keys(seen)) seen[key].add(a[key]);
  }
  assert.equal(seen.bodyIndex.size, BODY_PALETTE.length);
  assert.deepEqual([...seen.accessory].sort(), [...ACCESSORIES].sort());
  assert.deepEqual([...seen.backdrop].sort(), [...BACKDROPS].sort());
  assert.deepEqual([...seen.hairStyle].sort(), [...HAIR_STYLES].sort());
  assert.deepEqual([...seen.headShape].sort(), [...HEAD_SHAPES].sort());
});

test('body and accent colours never fall in the glaze (yellow) or jade (green) hue bands', () => {
  for (const [l, c, h] of [...BODY_PALETTE, ...ACCENT_PALETTE]) {
    assert.ok(l > 0.2 && l < 0.95, `lightness ${l}`);
    if (c > 0.06) assert.ok(!(h >= 60 && h <= 110) && !(h >= 145 && h <= 185), `hue ${h} at chroma ${c}`);
  }
});

test('room walls stay nearly neutral and animation phase is a small negative delay', () => {
  for (const id of ids) {
    const a = appearanceOf(id);
    assert.ok(Number(/oklch\([\d.]+ ([\d.]+) /.exec(a.wall)[1]) <= 0.035, a.wall);
    assert.ok(a.phase <= 0 && a.phase > -5);
  }
});

test('every status maps to a distinct pose; deferred asking/done park quietly', () => {
  const poses = ['starting', 'idle', 'working', 'asking', 'done', 'exited'].map((status) => poseOf({ status }));
  assert.deepEqual(poses, ['starting', 'idle', 'working', 'asking', 'done', 'exited']);
  assert.equal(new Set([...poses, poseOf({ status: 'asking', deferred: true })]).size, 7);
  assert.equal(poseOf({ status: 'asking', deferred: true }), 'parked');
  assert.equal(poseOf({ status: 'done', deferred: true }), 'parked');
  assert.equal(poseOf({ status: 'working', deferred: true }), 'working');
  assert.equal(poseOf({ status: 'exited', deferred: true }), 'exited');
  assert.equal(poseOf({ status: 'bogus' }), 'starting');
  assert.equal(poseOf(undefined), 'starting');
  assert.deepEqual([...POSES].sort(), ['asking', 'done', 'exited', 'idle', 'parked', 'starting', 'working']);
});

test('markup is inert, balanced and carries a variant for every pose', () => {
  for (const id of ids.slice(0, 60)) {
    for (const small of [false, true]) {
      const svg = characterSvg(appearanceOf(id), { small });
      assert.doesNotMatch(svg, /<script|<foreignObject|\son\w+\s*=|href|javascript:/i);
      assert.match(svg, /^<svg xmlns="http:\/\/www\.w3\.org\/2000\/svg"/);
      assert.equal((svg.match(/<g[\s>]/g) || []).length, (svg.match(/<\/g>/g) || []).length);
      assert.ok(svg.endsWith('</svg>'));
      assert.match(svg, small ? /viewBox="0 0 80 80"/ : /viewBox="0 0 160 120"/);
      for (const pose of POSES) assert.ok(svg.includes(`pz-${pose}`), `${id} lacks ${pose}`);
    }
  }
});

test('a hostile id cannot reach the markup', () => {
  const svg = characterSvg(appearanceOf('"><script>alert(1)</script>'));
  assert.doesNotMatch(svg, /script|alert/);
});

test('the guest variant omits the desk, arms and room detail', () => {
  const full = characterSvg(appearanceOf('x'));
  const guest = characterSvg(appearanceOf('x'), { small: true });
  assert.ok(guest.length < full.length * 0.6);
  assert.doesNotMatch(guest, /ch-desk|ch-arms|ch-bubble/);
});

test('the stylesheet shows each pose, and stops loops for reduced motion, power saver and petitions', () => {
  const css = fs.readFileSync(new URL('../src/styles/standup-call-characters.css', import.meta.url), 'utf8');
  for (const pose of POSES) assert.ok(css.includes(`[data-pose="${pose}"] .ch .pz-${pose}`), pose);
  assert.match(css, /@media \(prefers-reduced-motion: reduce\)[\s\S]*animation: none !important/);
  assert.match(css, /\.is-calm \.ch \*/);
  assert.match(css, /\.is-petition-waiting \.ch/);
});

test('each character module stays under 200 lines', () => {
  const dir = new URL('../src/board/', import.meta.url);
  for (const file of fs.readdirSync(dir).filter((f) => /^standup-call-(character|seeded)/.test(f))) {
    assert.ok(fs.readFileSync(new URL(file, dir), 'utf8').split('\n').length < 200, file);
  }
});

// No XML parser is in the repo (and none may be added), so this is a small well-formedness check:
// every tag closes in order, attributes are quoted, no bare "<" or "&" in text. It catches what
// would make a browser drop a character (SVG as an image is strict XML).
function assertWellFormed(markup, label) {
  const stack = [];
  const tag = /<(\/?)([a-zA-Z][\w:-]*)((?:\s+[\w:-]+="[^"<]*")*)\s*(\/?)>/y;
  let i = 0;
  while (i < markup.length) {
    if (markup[i] !== '<') {
      assert.ok(!/[&]/.test(markup[i]) || /^&(amp|lt|gt|quot|apos|#\d+);/.test(markup.slice(i)), `${label}: bare & at ${i}`);
      i += 1;
      continue;
    }
    tag.lastIndex = i;
    const m = tag.exec(markup);
    assert.ok(m, `${label}: malformed tag at ${i}: ${markup.slice(i, i + 40)}`);
    if (m[1]) assert.equal(stack.pop(), m[2], `${label}: unbalanced </${m[2]}> at ${i}`);
    else if (!m[4]) stack.push(m[2]);
    i = tag.lastIndex;
  }
  assert.deepEqual(stack, [], `${label}: unclosed tags`);
}

test('character markup is well-formed XML (tags nest, attributes quoted, no bare & or <)', () => {
  for (const id of ids.slice(0, 60)) {
    for (const small of [false, true]) assertWellFormed(characterSvg(appearanceOf(id), { small }), `${id}/${small}`);
  }
  assert.throws(() => assertWellFormed('<svg><g></svg>', 'sample'), /unbalanced/);
  assert.throws(() => assertWellFormed('<svg width=4></svg>', 'sample'), /malformed/);
});
