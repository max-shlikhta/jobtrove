import { AppError } from '../../shared/app-error.js';
import { publicFetch } from '../../shared/http/public-fetch.js';
import type { SalaryPeriod, WorkFormat } from './vacancy.model.js';
import type { JsonObject, LinkPreview } from './vacancy.link.types.js';

const MAX_BYTES = 3 * 1024 * 1024;
const DESCRIPTION_MAX = 8000;

const ENTITIES: Record<string, string> = {
  amp: '&',
  lt: '<',
  gt: '>',
  quot: '"',
  apos: "'",
  nbsp: ' ',
  mdash: '—',
  ndash: '–',
  hellip: '…',
  rsquo: '’',
  lsquo: '‘',
  laquo: '«',
  raquo: '»',
};

const decode = (value: string) =>
  value.replace(/&(#x[\da-f]+|#\d+|[a-z]+);/gi, (whole, code: string) => {
    if (code.startsWith('#x') || code.startsWith('#X')) {
      return String.fromCodePoint(Number.parseInt(code.slice(2), 16));
    }

    if (code.startsWith('#')) {
      return String.fromCodePoint(Number.parseInt(code.slice(1), 10));
    }

    return ENTITIES[code.toLowerCase()] ?? whole;
  });

// HTML to plain text with its paragraphs and list items kept as lines.
const plainText = (html: string) =>
  decode(
    html
      .replace(/<(script|style)[\s\S]*?<\/\1>/gi, '')
      .replace(/<li[^>]*>/gi, '\n• ')
      .replace(/<(br|\/p|\/div|\/h\d|\/li|\/ul|\/ol)[^>]*>/gi, '\n')
      .replace(/<[^>]+>/g, ''),
  )
    .replace(/[ \t\u00a0]+/g, ' ')
    .replace(/ *\n */g, '\n')
    .replace(/\n{3,}/g, '\n\n')
    .trim();

const oneLine = (value: unknown) =>
  typeof value === 'string' && value.trim() ? plainText(value).replace(/\s+/g, ' ') : null;

const isObject = (value: unknown): value is JsonObject =>
  typeof value === 'object' && value !== null && !Array.isArray(value);

const parseJson = (source: string): unknown => {
  try {
    return JSON.parse(source) as unknown;
  } catch {
    // A broken block on someone else's page is skipped; the rest of the page still counts.
    return null;
  }
};

// Every JSON-LD node on the page, with @graph lists and arrays opened up.
const jsonLdNodes = (html: string) => {
  const nodes: JsonObject[] = [];
  const visit = (value: unknown) => {
    if (Array.isArray(value)) {
      value.forEach(visit);
    } else if (isObject(value)) {
      nodes.push(value);

      if (Array.isArray(value['@graph'])) {
        value['@graph'].forEach(visit);
      }
    }
  };

  for (const match of html.matchAll(
    /<script[^>]+type=["']?application\/ld\+json["']?[^>]*>([\s\S]*?)<\/script>/gi,
  )) {
    visit(parseJson(match[1] ?? ''));
  }

  return nodes;
};

const isJobPosting = (node: JsonObject) => {
  const type = node['@type'];
  return type === 'JobPosting' || (Array.isArray(type) && type.includes('JobPosting'));
};

const first = (value: unknown): unknown => (Array.isArray(value) ? value[0] : value);

const meta = (html: string, name: string) => {
  for (const tag of html.matchAll(/<meta\b[^>]*>/gi)) {
    const attributes = tag[0];
    const key = /(?:property|name)=["']([^"']+)["']/i.exec(attributes)?.[1];

    if (key?.toLowerCase() === name) {
      return oneLine(/content=["']([^"']*)["']/i.exec(attributes)?.[1]);
    }
  }

  return null;
};

const PERIODS: Record<string, SalaryPeriod> = { MONTH: 'month', YEAR: 'year', HOUR: 'hour' };

const salaryOf = (posting: JsonObject) => {
  const base = first(posting.baseSalary ?? posting.estimatedSalary);

  if (!isObject(base)) {
    return { salaryMin: null, salaryMax: null, salaryCurrency: null, salaryPeriod: null };
  }

  const value = isObject(base.value) ? base.value : { value: base.value };
  const number = (raw: unknown) => {
    const parsed = typeof raw === 'string' ? Number(raw.replace(/[\s,]/g, '')) : raw;
    return typeof parsed === 'number' && Number.isFinite(parsed) && parsed > 0
      ? Math.round(parsed)
      : null;
  };
  const min = number(value.minValue) ?? number(value.value);
  const max = number(value.maxValue) ?? (min === null ? null : number(value.value));
  const unit = typeof value.unitText === 'string' ? value.unitText : base.unitText;
  const currency = typeof base.currency === 'string' ? base.currency.toUpperCase() : null;

  return {
    salaryMin: min,
    salaryMax: max,
    salaryCurrency:
      min === null && max === null ? null : /^[A-Z]{3}$/.test(currency ?? '') ? currency : null,
    salaryPeriod: typeof unit === 'string' ? (PERIODS[unit.toUpperCase()] ?? null) : null,
  };
};

const locationOf = (posting: JsonObject) => {
  const places = Array.isArray(posting.jobLocation) ? posting.jobLocation : [posting.jobLocation];
  const names = places.flatMap((place) => {
    if (!isObject(place)) {
      return [];
    }

    const address = isObject(place.address) ? place.address : {};
    const city = oneLine(address.addressLocality);
    const country = oneLine(
      isObject(address.addressCountry) ? address.addressCountry.name : address.addressCountry,
    );
    return [city ?? country].filter((name): name is string => name !== null);
  });
  return names.length > 0 ? [...new Set(names)].join(', ').slice(0, 160) : null;
};

const workFormatOf = (posting: JsonObject, text: string): WorkFormat | null => {
  if (posting.jobLocationType === 'TELECOMMUTE') {
    return 'remote';
  }

  if (/\b(hybrid|гібрид)/i.test(text)) {
    return 'hybrid';
  }

  return /\b(remote|віддалено|remotely)\b/i.test(text) ? 'remote' : null;
};

const listOf = (value: unknown, limit: number) => {
  const items = (
    Array.isArray(value) ? value : typeof value === 'string' ? value.split(/[,;\n]/) : []
  )
    .map((item) => oneLine(isObject(item) ? item.name : item))
    .filter((item): item is string => item !== null && item.length <= 60);
  return [...new Set(items)].slice(0, limit);
};

const linesOf = (value: unknown, limit: number) =>
  typeof value === 'string'
    ? plainText(value)
        .split('\n')
        .map((line) => line.replace(/^•\s*/, '').trim())
        .filter((line) => line.length > 0 && line.length <= 300)
        .slice(0, limit)
    : [];

const websiteOf = (organization: unknown, pageUrl: string) => {
  if (!isObject(organization)) {
    return null;
  }

  const board = new URL(pageUrl).hostname.replace(/^www\./, '');
  const candidates = [organization.sameAs, organization.url].flat();

  for (const candidate of candidates) {
    if (
      typeof candidate !== 'string' ||
      !/^https?:\/\//i.test(candidate) ||
      !URL.canParse(candidate)
    ) {
      continue;
    }

    const site = new URL(candidate);

    if (!site.hostname.replace(/^www\./, '').endsWith(board)) {
      return site.origin;
    }
  }

  return null;
};

// Reads what the page states: a schema.org JobPosting first, then its Open Graph tags.
export const parseJobPage = (html: string, url: string): LinkPreview => {
  const posting = jsonLdNodes(html).find(isJobPosting) ?? {};
  const organization = first(posting.hiringOrganization);
  const description =
    oneLine(posting.description) === null ? null : plainText(String(posting.description));
  const pageTitle = oneLine(/<title[^>]*>([\s\S]*?)<\/title>/i.exec(html)?.[1]);

  return {
    url,
    title: (oneLine(posting.title) ?? meta(html, 'og:title') ?? pageTitle)?.slice(0, 200) ?? null,
    companyName:
      (isObject(organization) ? oneLine(organization.name) : oneLine(organization))?.slice(
        0,
        160,
      ) ?? null,
    companyWebsite: websiteOf(organization, url),
    location: locationOf(posting),
    workFormat: workFormatOf(
      posting,
      `${oneLine(posting.title) ?? ''} ${locationOf(posting) ?? ''}`,
    ),
    ...salaryOf(posting),
    stack: listOf(posting.skills, 20),
    requirements: linesOf(posting.qualifications ?? posting.experienceRequirements, 20),
    description:
      (description ?? meta(html, 'og:description') ?? meta(html, 'description'))?.slice(
        0,
        DESCRIPTION_MAX,
      ) ?? null,
  };
};

export const previewLink = async (url: string) => {
  const page = await publicFetch(url, {
    accept: 'text/html,application/xhtml+xml',
    maxBytes: MAX_BYTES,
  }).catch((error: unknown) => {
    if (error instanceof AppError) {
      throw error;
    }

    throw new AppError('BAD_GATEWAY', 'The page could not be opened');
  });
  return parseJobPage(new TextDecoder().decode(page.bytes), page.url);
};
