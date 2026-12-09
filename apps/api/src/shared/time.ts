// One time zone so far (the owner's); per-user zones come with other users.
export const TIME_ZONE = 'Europe/Kyiv';

const dayFormat = new Intl.DateTimeFormat('en-CA', {
  timeZone: TIME_ZONE,
  year: 'numeric',
  month: '2-digit',
  day: '2-digit',
});

// The calendar day of a moment in Kyiv, as YYYY-MM-DD.
export const kyivDay = (at: Date) => dayFormat.format(at);

// Something that already happened may be dated any time up to the end of today in Kyiv.
export const isNotFuture = (at: Date, now = new Date()) => kyivDay(at) <= kyivDay(now);
