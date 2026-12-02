/**
 * The rate limit counts per person. An IPv6 home or phone usually has a whole /64 block of addresses and
 * can switch between them at will, so the block is counted as one; IPv4 addresses count one by one.
 */
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { rateLimit, clientKey } from '../../server/middleware/rateLimit.js';

/** Sends one request from `ip` through the limiter; returns the status it would get. */
function send(limit, ip) {
  let status = 200;
  let passed = false;
  const res = {
    set: () => res,
    status: (code) => {
      status = code;
      return res;
    },
    json: () => res,
  };
  limit({ ip }, res, () => {
    passed = true;
  });
  return passed ? 200 : status;
}

test('addresses in one IPv6 /64 share a count, so switching addresses does not dodge the limit', () => {
  const limit = rateLimit({ max: 1 });
  assert.equal(send(limit, '2001:db8:1:2::1'), 200);
  assert.equal(send(limit, '2001:db8:1:2:ffff:ffff:ffff:9'), 429);
  assert.equal(send(limit, '2001:db8:1:3::1'), 200, 'the next /64 belongs to someone else');
});

test('IPv4 addresses count one by one, also when written as IPv6', () => {
  const limit = rateLimit({ max: 1 });
  assert.equal(send(limit, '203.0.113.5'), 200);
  assert.equal(send(limit, '::ffff:203.0.113.5'), 429);
  assert.equal(send(limit, '203.0.113.6'), 200);
});

test('a /64 gets the same key however its addresses are written', () => {
  assert.equal(clientKey('2001:DB8:0:0:1::1'), clientKey('2001:db8::1:0:0:2'));
  assert.equal(clientKey('2001:db8:0:0:1::1'), clientKey('2001:0db8:0000:0000:ffff::1'));
  assert.equal(clientKey('fe80::1%en0'), clientKey('fe80::2'), 'a zone name is not part of the address');
  assert.notEqual(clientKey('2001:db8:0:1::1'), clientKey('2001:db8:0:2::1'));
  assert.equal(clientKey('203.0.113.5'), '203.0.113.5');
  assert.equal(clientKey(undefined), 'unknown');
});
