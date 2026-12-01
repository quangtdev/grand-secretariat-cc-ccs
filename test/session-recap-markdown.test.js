import test from 'node:test';
import assert from 'node:assert/strict';
import { scribeRecap, dayRecap, publicPath, scrubHome, plainText } from '../src/ui/session-recap-markdown.js';
import { clockTime } from '../src/ui/court-annals-text.js';

const T0 = new Date(2026, 10, 14, 9, 5).getTime();
const T1 = new Date(2026, 10, 14, 11, 40).getTime();
const REPO = '/home/alice/work/shop-api';

const full = () => ({
  id: 'a1', ticket: 'login-fix', repo: REPO, repoName: 'shop-api', firstT: T0, lastT: T1,
  orderCount: 3, fileCount: 5, files: ['src/a.js', 'src/b.js', 'docs/c.md', 'x.js', 'y.js'],
  commitCount: 2, commits: [{ t: T0, msg: 'fix login redirect' }, { t: T1, msg: 'feat: add tests' }],
  waitedMs: { asking: 20 * 60000, done: 5 * 60000 }, tokens: { input: 1, output: 1 },
  toolCount: 142, failCount: 4, soldierCount: 2, workMs: 80 * 60000,
  last: { t: T1, kind: 'result', text: 'All done:\n  three files changed.' },
});

test('scribeRecap writes every fact of a full summary', () => {
  assert.equal(scribeRecap(full(), 'Today · Sat 14 Nov'), [
    '**login-fix** · shop-api · Today · Sat 14 Nov',
    '- Worked 1h 20m (09:05–11:40), waited on me 25m',
    '- 3 orders · 142 tool calls, 4 failed · 2 sub-agents · 2 commits',
    '- Files (5): `src/a.js`, `src/b.js`, `docs/c.md`, `x.js`, `y.js`',
    '- Commits: fix login redirect; feat: add tests',
    '- Last result: All done: three files changed.',
  ].join('\n'));
});

test('zero parts are left out; no work time gives the span alone', () => {
  const s = { ...full(), workMs: 0, toolCount: 0, failCount: 0, soldierCount: 0, waitedMs: { asking: 0, done: 0 }, files: [], fileCount: 0, commits: [], commitCount: 0, last: null };
  assert.equal(scribeRecap(s, 'Mon'), ['**login-fix** · shop-api · Mon', `- Active ${clockTime(T0)}–${clockTime(T1)}`, '- 3 orders'].join('\n'));
});

test('a legacy summary without the new fields still reads', () => {
  const { toolCount, failCount, soldierCount, workMs, last, lastT, ...legacy } = full();
  const text = scribeRecap({ ...legacy, firstT: T0 }, 'Mon');
  assert.match(text, /^\*\*login-fix\*\*/);
  assert.doesNotMatch(text, /tool call|sub-agent|Worked|Last/);
  assert.match(text, /- Active 09:05/);
});

test('a question is labelled as one', () => {
  assert.match(scribeRecap({ ...full(), last: { t: T1, kind: 'question', text: 'Ship it?' } }, 'd'), /- Last question: Ship it\?$/);
});

test('60 files list 10 and count the rest', () => {
  const files = Array.from({ length: 50 }, (_, i) => `src/f${i}.js`);
  const text = scribeRecap({ ...full(), files, fileCount: 60 }, 'd');
  const line = text.split('\n').find((l) => l.startsWith('- Files'));
  assert.match(line, /^- Files \(60\): `src\/f0\.js`/);
  assert.equal((line.match(/`src/g) || []).length, 10);
  assert.match(line, /, and 50 more$/);
});

test('commits are capped at five', () => {
  const commits = Array.from({ length: 8 }, (_, i) => ({ t: T0, msg: `change ${i}` }));
  const line = scribeRecap({ ...full(), commits, commitCount: 8 }, 'd').split('\n').find((l) => l.startsWith('- Commits'));
  assert.equal(line, '- Commits: change 0; change 1; change 2; change 3; change 4; and 3 more');
});

test('no absolute path, home directory or repository path reaches the text', () => {
  const s = {
    ...full(),
    files: ['src/a.js', '/home/alice/other/secret.txt', '/Users/bob/x/y.js', 'C:\\Users\\carol\\z.js'],
    fileCount: 4,
    commits: [{ t: T0, msg: `fix ${REPO}/src/a.js and /home/alice/.ssh/key` }],
    last: { t: T1, kind: 'result', text: 'wrote /Users/bob/notes.md and C:\\Users\\carol\\n.txt' },
  };
  const text = scribeRecap(s, 'd');
  for (const leak of ['/home/', '/Users/', 'C:\\Users', REPO, 'alice', 'bob', 'carol']) assert.ok(!text.includes(leak), `leaks ${leak}`);
  assert.match(text, /`…\/secret\.txt`/);
  assert.match(text, /fix shop-api\/src\/a\.js and ~\/\.ssh\/key/);
});

test('helpers: publicPath, scrubHome', () => {
  assert.equal(publicPath('src/x.js'), 'src/x.js');
  assert.equal(publicPath('/etc/hosts'), '…/hosts');
  assert.equal(publicPath('~/notes/a.md'), '…/a.md');
  assert.equal(scrubHome('in /home/dev/app and /Users/me/app'), 'in ~/app and ~/app');
});

test('a backtick in a file name cannot close the code span', () => {
  assert.match(scribeRecap({ ...full(), files: ['we`ird.js'], fileCount: 1 }, 'd'), /- Files \(1\): `weird\.js`/);
});

test('free text cannot start a heading, list or tag, and is cut to length', () => {
  assert.equal(plainText('# Title'), '\\# Title');
  assert.equal(plainText('- item'), '\\- item');
  assert.equal(plainText('<b>hi</b>'), '\\<b\\>hi\\</b\\>');
  assert.equal(plainText('a'.repeat(500)).length, 280);
  assert.equal(plainText(undefined), '');
});

test('hostile free text cannot render a link, image, mention, code span, strike, table cell or tag', () => {
  const cases = {
    image: ['![x](https://evil.example/p)', '!\\[x\\]\\(https\\://evil.example/p\\)'],
    link: ['[docs](javascript:alert(1))', '\\[docs\\]\\(javascript:alert\\(1\\)\\)'],
    backtick: ['run `rm -rf', 'run \\`rm -rf'],
    mention: ['ping @everyone', 'ping \\@everyone'],
    emphasis: ['a_b_c *x* **y**', 'a\\_b\\_c \\*x\\* \\*\\*y\\*\\*'],
    strike: ['~~gone~~', '\\~\\~gone\\~\\~'],
    table: ['a | b', 'a \\| b'],
    autolink: ['see https://evil.example and www.evil.example', 'see https\\://evil.example and www\\.evil.example'],
    email: ['mail me@evil.example', 'mail me\\@evil.example'],
    quote: ['> quoted', '\\> quoted'],
    ordered: ['1. first', '1\\. first'],
    backslash: ['a\\[b', 'a\\\\\\[b'],
  };
  for (const [name, [input, expected]] of Object.entries(cases)) assert.equal(plainText(input), expected, name);
  const text = scribeRecap({ ...full(), commits: [{ t: T0, msg: '![x](https://evil.example/p)' }], last: { t: T1, kind: 'result', text: '[a](javascript:1) `' }, ticket: '@all' }, 'd');
  assert.ok(!/(?<!\\)\]\(/.test(text), 'no unescaped link syntax');
  assert.ok(!/(?<!\\)@/.test(text), 'no unescaped mention');
});

test('home directories of every platform become ~ (the repository path too)', () => {
  const home = {
    '/home/x/proj/a.js': '~/proj/a.js',
    '/Users/x/proj/a.js': '~/proj/a.js',
    '/root/proj/a.js': '~/proj/a.js',
    'C:\\Users\\x\\proj\\a.js': '~\\proj\\a.js',
    'c:/users/x/proj': '~/proj',
    '/mnt/c/Users/x/proj/a.js': '~/proj/a.js',
    'cd /root && ls': 'cd ~ && ls',
  };
  for (const [input, expected] of Object.entries(home)) assert.equal(scrubHome(input), expected, input);
  assert.equal(scrubHome('/rootfs/x'), '/rootfs/x');
  assert.equal(plainText('open /home/al_ice/my_app'), 'open ~/my\\_app'); // "~" itself stays readable
  for (const leak of ['alice', 'carol']) assert.ok(!plainText('/mnt/c/Users/alice/x C:\\Users\\carol\\y').includes(leak));
});

test('dayRecap: heading, blocks, totals; empty day', () => {
  const day = dayRecap([full(), { ...full(), ticket: 'second' }], 'Today · Sat 14 Nov');
  assert.match(day, /^## Today · Sat 14 Nov\n\n\*\*login-fix\*\* · shop-api\n- Worked/);
  assert.match(day, /\n\n\*\*second\*\* · shop-api\n/);
  assert.match(day, /\n\n\*\*Total:\*\* 2 agents · 6 orders · 284 tool calls, 8 failed · 4 commits$/);
  assert.equal(dayRecap([], 'Mon'), '## Mon\n\nNothing recorded.');
});
