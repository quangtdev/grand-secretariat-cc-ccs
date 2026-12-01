// Every world pack words the health marks and the recap buttons; no label may
// double as one of that world's status labels, or a mark would read as a status.
import test from 'node:test';
import assert from 'node:assert/strict';
import { hueCourtVocabulary } from '../src/worlds/hue-court/hue-court-vocabulary.js';
import { officeVocabulary } from '../src/worlds/office/office-vocabulary.js';
import { spaceStationVocabulary } from '../src/worlds/space-station/space-station-vocabulary.js';
import { orderRailVocabulary } from '../src/worlds/order-rail/order-rail-vocabulary.js';
import { standupCallVocabulary } from '../src/worlds/standup-call/standup-call-vocabulary.js';
import { zooVocabulary } from '../src/worlds/zoo/zoo-vocabulary.js';

const PACKS = { hueCourtVocabulary, officeVocabulary, spaceStationVocabulary, orderRailVocabulary, standupCallVocabulary, zooVocabulary };
const MARK_KEYS = ['markLongStep', 'markQuiet', 'markRepeat', 'markFailures'];

for (const [name, vocabulary] of Object.entries(PACKS)) {
  test(`${name}: health mark words are short, distinct and not status labels`, () => {
    const statuses = Object.values(vocabulary.status).map((s) => s.toLowerCase());
    const seen = new Set();
    for (const key of MARK_KEYS) {
      const word = vocabulary[key];
      assert.equal(typeof word, 'string', key);
      assert.ok(word.trim() && word === word.toLowerCase() && word.length <= 20, `${key} is a short lowercase label`);
      assert.ok(!statuses.includes(word), `${key} is not a status label`);
      assert.ok(!seen.has(word), `${key} is unique`);
      seen.add(word);
    }
  });
}

for (const [name, vocabulary] of Object.entries(PACKS)) {
  test(`${name}: recap words exist and name this world's agent`, () => {
    for (const key of ['recapCopy', 'recapCopyDay', 'recapCopied', 'recapEmpty']) assert.ok(typeof vocabulary[key] === 'string' && vocabulary[key].trim(), key);
    assert.match(vocabulary.recapEmpty, new RegExp(vocabulary.agent.one));
    assert.equal(vocabulary.recapCopy, 'Copy as Markdown');
  });
}
