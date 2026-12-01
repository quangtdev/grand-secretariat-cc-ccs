// callViewFor: which layout the standup call takes from the MAIN AREA (the verification matrix's rows).
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { callViewFor } from '../src/board/standup-call-shared-screen-view.js';

const SHARING = { sharing: true, popup: false, railStacked: false };
const RAIL = 304; // the rail's width when it is a side column
const view = (width, height, extra = {}) => callViewFor({ ...SHARING, width, height, ...extra });

test('the matrix: main area = window minus an open rail', () => {
  assert.equal(view(1920 - RAIL, 1080), 'film-side'); // 1616 landscape
  assert.equal(view(1920, 1080), 'film-side');
  assert.equal(view(1440 - RAIL, 900), 'film-strip'); // 1136: the strip is full size from 1100
  assert.equal(view(1440, 900), 'film-strip'); // rail closed: below 1600, so the bottom strip
  assert.equal(view(1080 - RAIL, 1920), 'film-compact'); // 776 on a portrait monitor
  assert.equal(view(1080, 1920), 'film-compact'); // 1080 < 1100
  assert.equal(view(1024 - RAIL, 768), 'film-compact'); // 720
  assert.equal(view(1024, 768), 'film-compact');
  assert.equal(view(820, 1180), 'film-compact'); // rail collapsed by default
  assert.equal(view(600, 900), 'grid'); // too narrow for a screen and a strip
  assert.equal(view(390, 844), 'grid');
});

test('thresholds sit exactly on the registry values', () => {
  assert.equal(view(699, 900), 'grid');
  assert.equal(view(700, 900), 'film-compact');
  assert.equal(view(1099, 900), 'film-compact');
  assert.equal(view(1100, 900), 'film-strip');
  assert.equal(view(1599, 900), 'film-strip');
  assert.equal(view(1600, 900), 'film-side');
  assert.equal(view(1600, 479), 'grid'); // too short
  assert.equal(view(1000, 480), 'film-compact');
  assert.equal(view(1000, 479), 'grid');
});

test('the side column needs landscape: a wide but taller-than-wide area keeps a strip', () => {
  assert.equal(view(1600, 1600), 'film-strip');
  assert.equal(view(1600, 1700), 'film-strip');
  assert.equal(view(1601, 1600), 'film-side');
});

test('not sharing, popup mode and a top-strip rail never leave the grid', () => {
  assert.equal(view(1920, 1080, { sharing: false }), 'grid');
  assert.equal(view(1920, 1080, { popup: true }), 'grid');
  assert.equal(view(1440, 900, { popup: true }), 'grid');
  assert.equal(view(820, 1180, { railStacked: true }), 'grid');
});

test('the answer depends on main-area inputs only: a stage size passed in changes nothing', () => {
  assert.equal(view(1136, 900, { stageWidth: 216 }), view(1136, 900));
  assert.equal(view(1000, 800, { stageWidth: 100 }), 'film-compact');
});
