// @vitest-environment node
import { createClientIpResolver } from './client-ip';

const CLIENT = '203.0.113.10';
const forwardedFor = (value: string): Headers => new Headers({ 'x-forwarded-for': value });

describe('createClientIpResolver', () => {
  const resolve = createClientIpResolver(['10.0.0.0/8', '192.0.2.7', 'fd00::/8']);

  it.each([
    ['in a trusted range', '10.1.2.3'],
    ['in a trusted range, as an IPv4-mapped address', '::ffff:10.1.2.3'],
    ['a trusted single address', '192.0.2.7'],
    ['in a trusted IPv6 range', 'fd00::5'],
  ])('reads X-Forwarded-For when the socket peer is %s', (_case, peer) => {
    expect(resolve(peer, forwardedFor(CLIENT))).toBe(CLIENT);
  });

  it('takes the entry the proxy appended, not the ones the client sent before it', () => {
    expect(resolve('10.1.2.3', forwardedFor(`198.51.100.1, ${CLIENT}`))).toBe(CLIENT);
  });

  it('walks back through a chain of trusted proxies to the first address that is not one', () => {
    expect(resolve('10.1.2.3', forwardedFor(`198.51.100.1, ${CLIENT}, 192.0.2.7`))).toBe(CLIENT);
  });

  it('keeps a client address that happens to be in a trusted range', () => {
    expect(resolve('10.1.2.3', forwardedFor('10.7.7.7'))).toBe('10.7.7.7');
  });

  it.each([
    ['sends no address', new Headers()],
    ['sends something that is not an address', forwardedFor('unknown')],
  ])('uses the proxy address itself when a trusted proxy %s', (_case, headers) => {
    expect(resolve('10.1.2.3', headers)).toBe('10.1.2.3');
  });

  it.each([
    ['203.0.113.99', '203.0.113.99'],
    ['192.0.2.8', '192.0.2.8'],
    ['::ffff:127.0.0.1', '127.0.0.1'],
    ['2001:db8::1', '2001:db8::1'],
  ])('ignores the header from the untrusted peer %s', (peer, expected) => {
    expect(resolve(peer, forwardedFor('10.9.9.9'))).toBe(expected);
  });

  it('trusts nobody when the list is empty', () => {
    const direct = createClientIpResolver([]);
    expect(direct('10.1.2.3', forwardedFor(CLIENT))).toBe('10.1.2.3');
  });

  it('returns undefined without a socket address, whatever the header says', () => {
    expect(resolve(undefined, forwardedFor(CLIENT))).toBeUndefined();
  });
});
