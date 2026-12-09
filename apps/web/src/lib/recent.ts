// The vacancies opened last, newest first, kept in this browser for the quick search.
const KEY = 'jobtrove:recent-vacancies';
const KEEP = 6;

export const readRecent = (): string[] => {
  try {
    const value: unknown = JSON.parse(localStorage.getItem(KEY) ?? '[]');
    return Array.isArray(value) ? value.filter((id): id is string => typeof id === 'string') : [];
  } catch {
    // A broken or blocked store only means no recent list.
    return [];
  }
};

// False where the browser refuses to store (private mode): the list then stays as it was.
export const rememberVacancy = (id: string) => {
  try {
    localStorage.setItem(
      KEY,
      JSON.stringify([id, ...readRecent().filter((item) => item !== id)].slice(0, KEEP)),
    );
    return true;
  } catch {
    return false;
  }
};

// Said by the quick search after it changed a vacancy, so a page showing it loads it again.
export const VACANCY_CHANGED = 'jobtrove:vacancy-changed';
