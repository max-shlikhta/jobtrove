// Job boards recognised by their address; anything else keeps its host name.
const SOURCES: [RegExp, string][] = [
  [/(^|\.)djinni\.co$/, 'Djinni'],
  [/(^|\.)dou\.ua$/, 'DOU'],
  [/(^|\.)linkedin\.com$/, 'LinkedIn'],
  [/(^|\.)work\.ua$/, 'Work.ua'],
  [/(^|\.)robota\.ua$/, 'robota.ua'],
  [/(^|\.)indeed\.com$/, 'Indeed'],
  [/(^|\.)wellfound\.com$/, 'Wellfound'],
];

export const sourceFromUrl = (url: string | null | undefined) => {
  if (!url) {
    return null;
  }

  const host = new URL(url).hostname.replace(/^www\./, '');
  return SOURCES.find(([pattern]) => pattern.test(host))?.[1] ?? host.slice(0, 40);
};
