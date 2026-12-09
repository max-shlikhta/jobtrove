import type { HomeScreenWay } from './home-screen.types';

// As in Chatalog: the steps by hand, for when the browser does not offer to install by itself. An
// iPhone or iPad never does; Chrome on Android only once it judges the site visited enough, never
// inside another app's browser.

// An iPad asking for desktop pages says it is a Mac; only its touch screen gives it away.
const isApple = (userAgent: string, touchPoints: number) =>
  /iPhone|iPad|iPod/.test(userAgent) || (userAgent.includes('Macintosh') && touchPoints > 1);

// Social apps open links in a browser of their own, which has no way to install a site; on
// Android any app's built-in browser says `; wv)`.
const IN_APP = /Instagram|FBAN|FBAV|FB_IAB|TikTok|musical_ly|BytedanceWebview|Telegram/;

export const homeScreenWay = (
  userAgent: string,
  touchPoints: number,
): HomeScreenWay | undefined => {
  if (isApple(userAgent, touchPoints)) {
    return IN_APP.test(userAgent) ? 'apple-in-app' : 'apple';
  }

  if (userAgent.includes('Android')) {
    return IN_APP.test(userAgent) || userAgent.includes('; wv)') ? 'android-in-app' : 'android';
  }

  return undefined;
};
