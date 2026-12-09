// Where in a person's data a search found its words.
export type SearchHitKind = 'note' | 'contact' | 'event' | 'vacancy';

export type SearchHit = {
  kind: SearchHitKind;
  // The note, contact or event itself; for a vacancy, the vacancy's id again.
  id: string;
  vacancyId: string;
  vacancyTitle: string;
  companyName: string | null;
  // What the hit is called: a contact's name, an event's title, the field of a vacancy.
  title: string;
  // The words around the first match, so the person sees why it was found.
  snippet: string;
  // When it happened (an event) or was written (a note).
  at: string | null;
};
