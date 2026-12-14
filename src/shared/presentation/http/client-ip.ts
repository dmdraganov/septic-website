import { createHash } from 'node:crypto';
import { isIP } from 'node:net';
import { getClientIpConfig } from '@/shared/config/env-config';

export function getClientIpPrefix(headers: Pick<Headers, 'get'>) {
  const { TRUSTED_CLIENT_IP_HEADER: header } = getClientIpConfig();
  const ip = header ? headers.get(header)?.trim() : undefined;
  if (!ip || ip.includes('%')) return undefined;
  const family = isIP(ip);
  if (!family) return undefined;
  if (family === 4) return ip;

  const canonical = new URL(`http://[${ip}]`).hostname.slice(1, -1);
  const [left, right] = canonical.split('::');
  const prefix = left ? left.split(':') : [];
  const suffix = right ? right.split(':') : [];
  const parts =
    right === undefined
      ? prefix
      : [
          ...prefix,
          ...Array<string>(8 - prefix.length - suffix.length).fill('0'),
          ...suffix,
        ];
  if (parts.slice(0, 6).join(':') === '0:0:0:0:0:ffff') {
    const high = Number.parseInt(parts[6], 16);
    const low = Number.parseInt(parts[7], 16);
    return [high >> 8, high & 255, low >> 8, low & 255].join('.');
  }
  return parts.slice(0, 4).join(':');
}

export function getClientIpBucket(headers: Pick<Headers, 'get'>) {
  const prefix = getClientIpPrefix(headers);
  return prefix && createHash('sha256').update(prefix).digest('hex');
}
