import { BlockList, isIP, isIPv4 } from 'node:net';

import { env } from './env';

import type { HttpBindings } from '@hono/node-server';
import type { Context } from 'hono';

const MAPPED_IPV4_PREFIX = '::ffff:';

const getFamily = (address: string): 'ipv4' | 'ipv6' => (isIPv4(address) ? 'ipv4' : 'ipv6');

/** A valid IP address, with `::ffff:10.0.0.1` (IPv4 on a dual-stack socket) as `10.0.0.1`. */
const normaliseIp = (value: string | null | undefined): string | undefined => {
  const address = value?.trim() ?? '';
  if (isIP(address) === 0) return undefined;
  const mapped = address.toLowerCase().startsWith(MAPPED_IPV4_PREFIX)
    ? address.slice(MAPPED_IPV4_PREFIX.length)
    : '';
  return isIPv4(mapped) ? mapped : address;
};

/** `entries` are IP addresses or CIDR ranges, already validated (see env.ts). */
const composeProxyList = (entries: string[]): BlockList => {
  const proxies = new BlockList();
  entries.forEach((entry) => {
    const [address = '', prefix] = entry.split('/');
    if (prefix === undefined) proxies.addAddress(address, getFamily(address));
    else proxies.addSubnet(address, Number(prefix), getFamily(address));
  });
  return proxies;
};

/**
 * Finds the browser's address the way Express does with `trust proxy` (the backend uses that).
 * The socket peer is the only address a caller cannot forge, so X-Forwarded-For counts only when
 * the peer is one of `trustedProxies`. It is then read from its last entry backwards, as long as
 * the hop that reported an entry is trusted: the client is the first address that is not a proxy.
 * From any other peer the header is ignored and the peer is the client.
 */
export const createClientIpResolver = (trustedProxies: string[]) => {
  const proxies = composeProxyList(trustedProxies);
  const isTrustedProxy = (address: string): boolean => proxies.check(address, getFamily(address));

  return (peerAddress: string | undefined, headers: Headers): string | undefined => {
    const peer = normaliseIp(peerAddress);
    if (!peer) return undefined;

    // Nearest hop first: each proxy appends the address it received the request from.
    const reported = (headers.get('x-forwarded-for') ?? '').split(',').reverse();
    const findClient = (hop: string, index: number): string => {
      const previous = normaliseIp(reported[index]);
      return previous && isTrustedProxy(hop) ? findClient(previous, index + 1) : hop;
    };
    return findClient(peer, 0);
  };
};

const resolveClientIp = createClientIpResolver(env.TRUST_PROXY);

/** The browser's address for this request; `undefined` when there is no socket (unit tests). */
export const getClientIp = (context: Context<{ Bindings?: Partial<HttpBindings> }>) =>
  resolveClientIp(context.env?.incoming?.socket.remoteAddress, context.req.raw.headers);
