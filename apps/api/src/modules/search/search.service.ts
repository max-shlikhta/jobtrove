import { literal, Op, type WhereOptions, where } from 'sequelize';
import { Company } from '../company/company.model.js';
import { VacancyContact } from '../contact/contact.model.js';
import { VacancyNote } from '../note/note.model.js';
import { VacancyEvent } from '../timeline/timeline.model.js';
import { Vacancy } from '../vacancy/vacancy.model.js';
import { layoutVariants } from './keyboard-layout.js';
import type { SearchHit } from './search.types.js';

const PER_KIND = 15;
const AROUND = 48;

// Typographic apostrophes are written as plain ones on both sides, so «пам'ять» finds «пам’ять».
const plain = (value: string) => value.replace(/[’ʼ‘`]/g, "'");
const unify = (sql: string) => `translate(${sql}, '’ʼ‘', '''''''')`;

const escapeLike = (value: string) => value.replace(/[\\%_]/g, '\\$&');

// Every word must be somewhere in the row, as typed or as typed on the other keyboard layout.
const matchAll = (columns: string[], words: string[][]): WhereOptions => ({
  [Op.and]: words.map((variants) => ({
    [Op.or]: columns.flatMap((column) =>
      variants.map((variant) =>
        where(literal(unify(column)), Op.iLike, `%${escapeLike(variant)}%`),
      ),
    ),
  })),
});

// The first stretch of the texts that holds a word, cut at word edges, with … where it is cut.
const snippetOf = (texts: (string | null | undefined)[], words: string[][]) => {
  const variants = words.flat();

  for (const text of texts) {
    if (!text) {
      continue;
    }

    const flat = plain(text).replace(/\s+/g, ' ').trim();
    const lower = flat.toLowerCase();
    const found = variants
      .map((variant) => lower.indexOf(variant))
      .filter((index) => index >= 0)
      .sort((a, b) => a - b)[0];

    if (found === undefined) {
      continue;
    }

    let start = Math.max(0, found - AROUND);
    let end = Math.min(flat.length, found + AROUND * 2);
    const before = flat.indexOf(' ', start);
    const after = flat.lastIndexOf(' ', end);
    start = start > 0 && before >= 0 && before < found ? before + 1 : start;
    end = end < flat.length && after > found ? after : end;
    return `${start > 0 ? '…' : ''}${flat.slice(start, end)}${end < flat.length ? '…' : ''}`;
  }

  return '';
};

const listText = (value: string[] | null | undefined) => (value ?? []).join(' · ');

export const searchService = {
  // Notes, contacts, timeline events and the long texts of vacancies (their description,
  // requirements, benefits): what the list of vacancies does not hold.
  search: async (userId: string, query: string): Promise<SearchHit[]> => {
    const words = plain(query).split(/\s+/).filter(Boolean).slice(0, 8).map(layoutVariants);

    if (words.length === 0) {
      return [];
    }

    const column = (table: string, name: string) => `"${table}"."${name}"`;
    const nullable = (table: string, name: string) => `coalesce(${column(table, name)}::text, '')`;

    const [notes, contacts, events, vacancies] = await Promise.all([
      VacancyNote.findAll({
        where: { [Op.and]: [{ userId }, matchAll([column('VacancyNote', 'body')], words)] },
        order: [['updatedAt', 'DESC']],
        limit: PER_KIND,
      }),
      VacancyContact.findAll({
        where: {
          [Op.and]: [
            { userId },
            matchAll(
              ['name', 'role', 'email', 'phone', 'link'].map((name) =>
                nullable('VacancyContact', name),
              ),
              words,
            ),
          ],
        },
        order: [['updatedAt', 'DESC']],
        limit: PER_KIND,
      }),
      VacancyEvent.findAll({
        where: {
          [Op.and]: [
            { userId },
            matchAll(
              ['title', 'details', 'participants', 'feedback'].map((name) =>
                nullable('VacancyEvent', name),
              ),
              words,
            ),
          ],
        },
        order: [['occurredAt', 'DESC']],
        limit: PER_KIND,
      }),
      Vacancy.findAll({
        where: {
          [Op.and]: [
            { userId },
            matchAll(
              ['description', 'requirements', 'benefits', 'employment'].map((name) =>
                nullable('Vacancy', name),
              ),
              words,
            ),
          ],
        },
        include: [{ model: Company, as: 'company' }],
        order: [['updatedAt', 'DESC']],
        limit: PER_KIND,
      }),
    ]);

    // The vacancy each note, contact and event belongs to, for its title and company.
    const parentIds = [
      ...new Set([...notes, ...contacts, ...events].map((item) => item.vacancyId)),
    ].filter((id) => !vacancies.some((vacancy) => vacancy.id === id));
    const parents = new Map(
      [
        ...vacancies,
        ...(parentIds.length > 0
          ? await Vacancy.findAll({
              where: { userId, id: parentIds },
              include: [{ model: Company, as: 'company' }],
            })
          : []),
      ].map((vacancy) => [vacancy.id, vacancy]),
    );
    const parentOf = (vacancyId: string) => {
      const vacancy = parents.get(vacancyId);
      return {
        vacancyId,
        vacancyTitle: vacancy?.title ?? '',
        companyName: vacancy?.company?.name ?? null,
      };
    };

    return [
      ...notes.map((note): SearchHit => ({
        kind: 'note',
        id: note.id,
        ...parentOf(note.vacancyId),
        // The app names a note in the person's language.
        title: '',
        snippet: snippetOf([note.body], words),
        at: note.updatedAt.toISOString(),
      })),
      ...contacts.map((contact): SearchHit => ({
        kind: 'contact',
        id: contact.id,
        ...parentOf(contact.vacancyId),
        title: contact.name,
        snippet: [contact.role, contact.email, contact.phone, contact.link]
          .filter(Boolean)
          .join(' · '),
        at: null,
      })),
      ...events.map((event): SearchHit => ({
        kind: 'event',
        id: event.id,
        ...parentOf(event.vacancyId),
        title: event.title,
        // The title is the hit's own name; the snippet shows what else was written.
        snippet:
          snippetOf([event.details, event.feedback, event.participants], words) ||
          (event.details ?? event.feedback ?? ''),
        at: event.occurredAt.toISOString(),
      })),
      ...vacancies.map((vacancy): SearchHit => ({
        kind: 'vacancy',
        id: vacancy.id,
        ...parentOf(vacancy.id),
        title: vacancy.title,
        snippet: snippetOf(
          [
            vacancy.description,
            listText(vacancy.requirements),
            listText(vacancy.benefits),
            vacancy.employment,
          ],
          words,
        ),
        at: null,
      })),
    ].filter((hit) => hit.vacancyTitle !== '');
  },
};
