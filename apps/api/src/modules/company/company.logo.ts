import { publicFetch } from '../../shared/http/public-fetch.js';
import { logger } from '../../shared/logger.js';
import type { CachedLogo } from './company.logo.types.js';

const MAX_IMAGE_BYTES = 300 * 1024;
const MAX_PAGE_BYTES = 512 * 1024;
const KEEP_MS = 24 * 60 * 60 * 1000;
const MAX_ENTRIES = 2000;
// SVG can carry scripts, so only raster pictures are passed on.
const IMAGE_TYPES = /^image\/(png|jpeg|gif|webp|x-icon|vnd\.microsoft\.icon)\b/i;

const cache = new Map<string, CachedLogo>();

// Icons the home page names, the larger kinds first.
const iconLinks = (html: string, base: string) => {
  const found: { href: string; rank: number }[] = [];

  for (const tag of html.matchAll(/<link\b[^>]*>/gi)) {
    const rel = /rel=["']([^"']+)["']/i.exec(tag[0])?.[1]?.toLowerCase() ?? '';
    const href = /href=["']([^"']+)["']/i.exec(tag[0])?.[1];

    if (!href || !rel.includes('icon') || /\.svg(\?|$)/i.test(href) || !URL.canParse(href, base)) {
      continue;
    }

    found.push({ href: new URL(href, base).toString(), rank: rel.includes('apple-touch') ? 0 : 1 });
  }

  return found.sort((a, b) => a.rank - b.rank).map((link) => link.href);
};

const image = async (url: string) => {
  const answer = await publicFetch(url, { accept: 'image/*', maxBytes: MAX_IMAGE_BYTES + 1 });
  return IMAGE_TYPES.test(answer.contentType) &&
    answer.bytes.byteLength > 0 &&
    answer.bytes.byteLength <= MAX_IMAGE_BYTES
    ? { bytes: answer.bytes, contentType: answer.contentType.split(';')[0] ?? 'image/png' }
    : null;
};

const firstImage = async (urls: string[]) => {
  for (const url of urls) {
    const found = await image(url).catch(() => null);

    if (found) {
      return found;
    }
  }

  return null;
};

const fetchLogo = async (website: string) => {
  const page = await publicFetch(website, {
    accept: 'text/html',
    maxBytes: MAX_PAGE_BYTES,
  }).catch((error: unknown) => {
    logger.info('company logo: home page not reached', { website, error: String(error) });
    return null;
  });
  const base = page?.url ?? website;
  const links = page ? iconLinks(new TextDecoder().decode(page.bytes), base) : [];
  return firstImage([
    ...links,
    new URL('/apple-touch-icon.png', base).toString(),
    new URL('/favicon.ico', base).toString(),
  ]);
};

// The company's logo from its own site; fetched once a day at most, misses included.
export const companyLogo = async (website: string) => {
  const cached = cache.get(website);

  if (cached && Date.now() - cached.fetchedAt < KEEP_MS) {
    return cached.logo;
  }

  const logo = await fetchLogo(website);

  if (cache.size >= MAX_ENTRIES) {
    cache.delete(cache.keys().next().value ?? '');
  }

  cache.set(website, { logo, fetchedAt: Date.now() });
  return logo;
};
