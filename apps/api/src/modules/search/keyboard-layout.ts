// The same keys on the English and the Ukrainian (or Russian) layout: a word typed with the wrong
// one switched on («куфсе» for «react») is still found. Keep in step with apps/web/src/lib/search.ts.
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

// The word as typed, then as it would read on the other layout and, for Cyrillic, in Latin
// letters; lower-cased, without repeats.
export const layoutVariants = (word: string) => {
  const lower = word.toLowerCase();
  const latin = /^[a-z[\];',.`]+$/.test(lower);
  const cyrillic = /^[а-яіїєґёыъэ'ʼ’]+$/.test(lower);
  const variants = [lower];

  if (latin) {
    variants.push(swap(lower, toUa));
  } else if (cyrillic) {
    variants.push(swap(lower, toEn), toLatin(lower));
  }

  return [...new Set(variants)].filter((variant) => variant.length > 0);
};
