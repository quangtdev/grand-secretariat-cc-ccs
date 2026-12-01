import test from 'node:test';
import assert from 'node:assert/strict';
import { cleanLinkUrl, isCallerAtThisMachine } from '../server/open-link-in-default-browser.js';

const req = (headers) => ({ headers });
const tailnetHost = 'box.tail1234.ts.net:4780';

test('http and https links are kept', () => {
  assert.equal(cleanLinkUrl('https://example.com/a?b=c&d=e/f'), 'https://example.com/a?b=c&d=e/f');
  assert.equal(cleanLinkUrl('http://localhost:3000'), 'http://localhost:3000/');
});

test('anything else is refused', () => {
  for (const raw of ['file:///etc/passwd', 'javascript:alert(1)', '--version', 'not a link', '', null, { url: 'x' }, `https://a.b/${'x'.repeat(4000)}`]) {
    assert.equal(cleanLinkUrl(raw), null);
  }
});

test('only a direct local request counts as this machine', () => {
  assert.equal(isCallerAtThisMachine(req({ host: '127.0.0.1:4780' }), tailnetHost), true);
  assert.equal(isCallerAtThisMachine(req({ host: 'localhost:4780' }), ''), true);
  assert.equal(isCallerAtThisMachine(req({ host: tailnetHost }), tailnetHost), false);
  assert.equal(isCallerAtThisMachine(req({ host: '127.0.0.1:4780', 'x-forwarded-for': '100.64.0.2' }), tailnetHost), false);
  assert.equal(isCallerAtThisMachine(req({ host: '127.0.0.1:4780', 'tailscale-user-login': 'me@example.com' }), ''), false);
});
