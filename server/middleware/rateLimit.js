/**
 * Per-client fixed-window rate limit, in memory. Free and dependency-free; on
 * serverless hosting each instance counts separately, so it limits abuse per
 * instance rather than globally.
 */
import { isIPv6 } from 'node:net';

/**
 * Who a request is counted against. An IPv4 address counts on its own. An IPv6 home or phone is normally
 * given a whole /64 block and can switch between its addresses at will, so the /64 is counted as one
 * client. IPv4 written as IPv6 (::ffff:203.0.113.5) counts as the IPv4 address.
 */
export function clientKey(ip) {
  if (typeof ip !== 'string' || !ip) return 'unknown';
  const address = ip.split('%')[0]; // fe80::1%en0: the zone name is not part of the address
  const mapped = /^::ffff:(\d{1,3}(?:\.\d{1,3}){3})$/i.exec(address);
  if (mapped) return mapped[1];
  if (!isIPv6(address)) return address;
  // Write out the 8 groups ("::" stands for the missing zero groups; a dotted IPv4 tail is 2 groups).
  const groups = (part) => (part ? part.split(':').flatMap((g) => (g.includes('.') ? ['0', '0'] : [g])) : []);
  const [head, tail] = address.includes('::') ? address.split('::') : [address, ''];
  const left = groups(head);
  const right = groups(tail);
  const all = [...left, ...Array(8 - left.length - right.length).fill('0'), ...right];
  return `${all.slice(0, 4).map((g) => parseInt(g, 16).toString(16)).join(':')}::/64`;
}

export function rateLimit({ windowMs = 60_000, max = 60, now = Date.now, message = 'Too many requests. Please wait a minute and try again.' } = {}) {
  const hits = new Map();
  return (req, res, next) => {
    const t = now();
    const key = clientKey(req.ip || req.socket?.remoteAddress);
    let entry = hits.get(key);
    if (!entry || entry.reset <= t) {
      entry = { count: 0, reset: t + windowMs };
      hits.set(key, entry);
    }
    entry.count += 1;
    res.set('RateLimit-Limit', String(max));
    res.set('RateLimit-Remaining', String(Math.max(0, max - entry.count)));
    if (hits.size > 10_000) for (const [k, v] of hits) if (v.reset <= t) hits.delete(k);
    if (entry.count > max) {
      res.set('Retry-After', String(Math.ceil((entry.reset - t) / 1000)));
      res.status(429).json({ error: { code: 'RATE_LIMITED', message } });
      return;
    }
    next();
  };
}
