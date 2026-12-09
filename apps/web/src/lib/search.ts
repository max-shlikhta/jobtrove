import type { SearchTerm } from './search.types';
import type { VacancySummary } from './types';

// The same keys on the English and the Ukrainian (or Russian) layout: a word typed with the wrong
// one switched on («куфсе» for «react») is still found. Keep in step with the API's
// modules/search/keyboard-layout.ts.
const EN = "qwertyuiop[]asdfghjkl;'zxcvbnm,.`";
const UA = "йцукенгшщзхїфівапролджєячсмитьбю'";
const RU_ONLY: Record<string, string> = { ы: 's', ъ: ']', э: "'", ё: '`' };

const toUa = new Map(Array.from(EN).map((key, index) => [key, UA[index] ?? key]));
const toEn = new Map([
  ...Array.from(UA).map((key, index): [string, string] => [key, EN[index] ?? key]),
  ...Object.entries(RU_ONLY),
]);

const swap = (word: string, map: Map<string, string>) =>
  Array.from(word)
    .map((char) => map.get(char) ?? char)
    .join('');

// Cyrillic letters in Latin, so «телеграм» finds «Telegram» and «реакт» finds «React».
const LATIN: Record<string, string> = {
  а: 'a',
  б: 'b',
  в: 'v',
  г: 'g',
  ґ: 'g',
  д: 'd',
  е: 'e',
  є: 'ye',
  ж: 'zh',
  з: 'z',
  и: 'y',
  і: 'i',
  ї: 'yi',
  й: 'y',
  к: 'k',
  л: 'l',
  м: 'm',
  н: 'n',
  о: 'o',
  п: 'p',
  р: 'r',
  с: 's',
  т: 't',
  у: 'u',
  ф: 'f',
  х: 'kh',
  ц: 'ts',
  ч: 'ch',
  ш: 'sh',
  щ: 'shch',
  ь: '',
  ю: 'yu',
  я: 'ya',
  ы: 'y',
  э: 'e',
  ё: 'yo',
  ъ: '',
  "'": '',
};

const toLatin = (word: string) =>
  Array.from(word)
    .map((char) => LATIN[char] ?? char)
    .join('');

// Lower case, one kind of apostrophe. Every character stays one character, so a position found in
// the normalized text is the same position in the original.
export const normalize = (text: string) => text.toLowerCase().replace(/[’ʼ‘`]/g, "'");

export const searchTerms = (query: string): SearchTerm[] =>
  normalize(query)
    .split(/\s+/)
    .filter(Boolean)
    .slice(0, 8)
    .map((word) => {
      const variants = [word];

      if (/^[a-z[\];',.]+$/.test(word)) {
        variants.push(swap(word, toUa));
      } else if (/^[а-яіїєґёыъэ']+$/.test(word)) {
        variants.push(swap(word, toEn), toLatin(word));
      }

      return { word, variants: [...new Set(variants)] };
    });

// How many single edits (a letter added, dropped, changed or two swapped) turn one word into the
// other, stopping early once it is more than `limit`.
const editDistance = (a: string, b: string, limit: number) => {
  if (Math.abs(a.length - b.length) > limit) {
    return limit + 1;
  }

  let before: number[] = [];
  let previous = Array.from({ length: b.length + 1 }, (_, index) => index);

  for (let i = 1; i <= a.length; i += 1) {
    const current = [i];
    let best = i;

    for (let j = 1; j <= b.length; j += 1) {
      const cost = a[i - 1] === b[j - 1] ? 0 : 1;
      let value = Math.min(
        (previous[j] ?? 0) + 1,
        (current[j - 1] ?? 0) + 1,
        (previous[j - 1] ?? 0) + cost,
      );

      if (i > 1 && j > 1 && a[i - 1] === b[j - 2] && a[i - 2] === b[j - 1]) {
        value = Math.min(value, (before[j - 2] ?? 0) + 1);
      }

      current.push(value);
      best = Math.min(best, value);
    }

    if (best > limit) {
      return limit + 1;
    }

    before = previous;
    previous = current;
  }

  return previous[b.length] ?? limit + 1;
};

const TOKEN = /[\p{L}\p{N}'+#.]+/gu;

// How well one word fits the text: 4 at its start, 3 at the start of a word in it, 2 anywhere in
// it, 1 for a word in it that is one typo away (two for long words); 0 for no fit.
const termScore = (text: string, tokens: string[], term: SearchTerm) => {
  let score = 0;

  for (const variant of term.variants) {
    const index = text.indexOf(variant);

    if (index === 0) {
      return 4;
    }

    if (index > 0) {
      score = Math.max(score, /[\p{L}\p{N}]/u.test(text[index - 1] ?? '') ? 2 : 3);
    }
  }

  if (score > 0 || term.word.length < 4) {
    return score;
  }

  const limit = term.word.length >= 7 ? 2 : 1;
  const near = term.variants.some((variant) =>
    tokens.some(
      (token) =>
        editDistance(variant, token, limit) <= limit ||
        (token.length > variant.length &&
          editDistance(variant, token.slice(0, variant.length), limit) <= limit),
    ),
  );
  return near ? 1 : 0;
};

// The score of a text for a query: every word must fit somewhere; null when one does not.
export const matchScore = (text: string, terms: SearchTerm[]) => {
  if (terms.length === 0) {
    return 0;
  }

  const normalized = normalize(text);
  const tokens = normalized.match(TOKEN) ?? [];
  let total = 0;

  for (const term of terms) {
    const score = termScore(normalized, tokens, term);

    if (score === 0) {
      return null;
    }

    total += score;
  }

  return total;
};

export const matches = (text: string, terms: SearchTerm[]) => matchScore(text, terms) !== null;

// Everything a vacancy of the list is found by, with the words the app shows for it (its format,
// its stage) in the app's language.
export const vacancyText = (vacancy: VacancySummary, ...shown: (string | null | undefined)[]) =>
  [
    vacancy.title,
    vacancy.company?.name,
    vacancy.source,
    vacancy.location,
    vacancy.seniority,
    vacancy.nextStep,
    ...shown,
    ...vacancy.stack,
  ]
    .filter(Boolean)
    .join(' · ');

// Where in a text the query's words stand, as [start, end) pairs, in order and not overlapping.
export const findRanges = (text: string, terms: SearchTerm[]) => {
  const normalized = normalize(text);
  const ranges: [number, number][] = [];

  for (const variant of terms.flatMap((term) => term.variants)) {
    if (variant.length < 2 && terms.length > 1) {
      continue;
    }

    let from = normalized.indexOf(variant);

    while (from >= 0) {
      ranges.push([from, from + variant.length]);
      from = normalized.indexOf(variant, from + variant.length);
    }
  }

  ranges.sort((a, b) => a[0] - b[0]);
  return ranges.reduce<[number, number][]>((merged, range) => {
    const last = merged.at(-1);

    if (last && range[0] <= last[1]) {
      last[1] = Math.max(last[1], range[1]);
    } else {
      merged.push([...range]);
    }

    return merged;
  }, []);
};

// The part of a long text around the first word found, so a result shows why it was found.
export const excerpt = (text: string, terms: SearchTerm[], around = 60) => {
  const flat = text.replace(/\s+/g, ' ').trim();
  const first = findRanges(flat, terms)[0];

  if (!first || first[0] < around) {
    return flat;
  }

  const start = flat.indexOf(' ', first[0] - around) + 1;
  return `…${flat.slice(start > 0 && start <= first[0] ? start : first[0] - around)}`;
};
