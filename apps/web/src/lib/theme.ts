// Light, dark or the system's: the choice lives in this browser (localStorage) and is put on
// <html data-theme> before the page paints (THEME_SCRIPT), so it never flashes.
export const THEMES = ['auto', 'light', 'dark'] as const;
export type Theme = (typeof THEMES)[number];

export const THEME_KEY = 'jobtrove-theme';

export const THEME_SCRIPT = `(() => {
  try {
    const saved = localStorage.getItem('${THEME_KEY}');
    const dark = saved === 'dark' || (saved !== 'light' && matchMedia('(prefers-color-scheme: dark)').matches);
    document.documentElement.dataset.theme = dark ? 'dark' : 'light';
  } catch (error) {
    document.documentElement.dataset.theme = 'light';
  }
})();`;

export const readTheme = (): Theme => {
  const saved = localStorage.getItem(THEME_KEY);
  return saved === 'light' || saved === 'dark' ? saved : 'auto';
};

export const applyTheme = (theme: Theme) => {
  if (theme === 'auto') {
    localStorage.removeItem(THEME_KEY);
  } else {
    localStorage.setItem(THEME_KEY, theme);
  }

  const dark =
    theme === 'dark' || (theme === 'auto' && matchMedia('(prefers-color-scheme: dark)').matches);
  document.documentElement.dataset.theme = dark ? 'dark' : 'light';
};
