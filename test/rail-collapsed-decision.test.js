// railCollapsedAtLoad: stored choice ('1' / '0' / absent) x window width -> is the rail hidden at load?
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { railCollapsedAtLoad } from '../src/ui/rail-collapsed-decision.js';

test('no stored choice: hidden at 900px and below, shown from 901px', () => {
  assert.equal(railCollapsedAtLoad(null, 390), true);
  assert.equal(railCollapsedAtLoad(null, 900), true);
  assert.equal(railCollapsedAtLoad(null, 901), false);
  assert.equal(railCollapsedAtLoad(null, 1920), false);
});

test("'1' hides and '0' shows, whatever the width", () => {
  for (const width of [390, 900, 901, 2560]) {
    assert.equal(railCollapsedAtLoad('1', width), true, `'1' at ${width}`);
    assert.equal(railCollapsedAtLoad('0', width), false, `'0' at ${width}`);
  }
});

test('legacy or foreign stored values read as shown, like builds that only knew the hidden flag', () => {
  for (const legacy of ['', 'true', 'false', 'null', '2', ' 1']) {
    assert.equal(railCollapsedAtLoad(legacy, 390), false, JSON.stringify(legacy));
  }
});
