// One word of a query, with the forms it is looked for in: as typed, as it reads when typed on
// the other keyboard layout, and a Cyrillic word in Latin letters.
export type SearchTerm = { word: string; variants: string[] };

// What the server found beyond the list of vacancies (GET /search).
export type SearchHitKind = 'note' | 'contact' | 'event' | 'vacancy';

export type SearchHit = {
  kind: SearchHitKind;
  id: string;
  vacancyId: string;
  vacancyTitle: string;
  companyName: string | null;
  title: string;
  snippet: string;
  at: string | null;
};
