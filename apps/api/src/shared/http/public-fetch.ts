import { lookup } from 'node:dns/promises';
import { isIP } from 'node:net';
import { AppError } from '../app-error.js';
import type { PublicFetchOptions } from './public-fetch.types.js';

const TIMEOUT_MS = 8000;
const MAX_REDIRECTS = 4;

// Addresses a page on the internet never has: this machine, the local network, link-local and
// carrier NAT. Asking for them would let a link reach inside the server's own network.
const privateV4 = (address: string) => {
  const [a = 0, b = 0] = address.split('.').map(Number);
  return (
    a === 0 ||
    a === 10 ||
    a === 127 ||
    (a === 100 && b >= 64 && b <= 127) ||
    (a === 169 && b === 254) ||
    (a === 172 && b >= 16 && b <= 31) ||
    (a === 192 && b === 168) ||
    a >= 224
  );
};

const privateAddress = (address: string) => {
  if (isIP(address) === 4) {
    return privateV4(address);
  }

  const lower = address.toLowerCase();
  const mapped = /^::ffff:(\d+\.\d+\.\d+\.\d+)$/.exec(lower)?.[1];
  return mapped !== undefined
    ? privateV4(mapped)
    : lower === '::' ||
        lower === '::1' ||
        lower.startsWith('fc') ||
        lower.startsWith('fd') ||
        lower.startsWith('fe80');
};

const unreachable = () =>
  new AppError('VALIDATION_ERROR', 'This address cannot be opened', [
    { path: 'url', message: 'Leads to a private address' },
  ]);

const assertPublic = async (url: URL) => {
  if (url.protocol !== 'http:' && url.protocol !== 'https:') {
    throw unreachable();
  }

  const host = url.hostname.replace(/^\[|\]$/g, '');
  const addresses = isIP(host) ? [host] : (await lookup(host, { all: true })).map((a) => a.address);

  if (addresses.length === 0 || addresses.some(privateAddress)) {
    throw unreachable();
  }
};

const readCapped = async (response: Response, maxBytes: number) => {
  if (!response.body) {
    return new Uint8Array();
  }

  const chunks: Uint8Array[] = [];
  let size = 0;

  for await (const chunk of response.body as AsyncIterable<Uint8Array>) {
    chunks.push(chunk);
    size += chunk.byteLength;

    if (size >= maxBytes) {
      break;
    }
  }

  return new Uint8Array(Buffer.concat(chunks));
};

// Fetches a page or a picture from the open internet, following redirects by hand so each hop is
// checked again; the body is cut at maxBytes.
export const publicFetch = async (start: string, { accept, maxBytes }: PublicFetchOptions) => {
  let url = new URL(start);

  for (let hop = 0; hop <= MAX_REDIRECTS; hop += 1) {
    await assertPublic(url);
    const response = await fetch(url, {
      redirect: 'manual',
      signal: AbortSignal.timeout(TIMEOUT_MS),
      headers: {
        accept,
        'accept-language': 'uk,en;q=0.8',
        'user-agent': 'Mozilla/5.0 (compatible; JobtroveLinkPreview/1.0)',
      },
    });
    const location = response.headers.get('location');

    if (response.status >= 300 && response.status < 400 && location) {
      url = new URL(location, url);
      continue;
    }

    if (!response.ok) {
      throw new AppError('BAD_GATEWAY', `The page answered ${String(response.status)}`);
    }

    return {
      url: url.toString(),
      contentType: response.headers.get('content-type') ?? '',
      bytes: await readCapped(response, maxBytes),
    };
  }

  throw new AppError('BAD_GATEWAY', 'Too many redirects');
};
