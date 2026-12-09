import type { MetadataRoute } from 'next';
import { getLocale, getTranslations } from 'next-intl/server';

// In the language of the browser that installs the app.
const manifest = async (): Promise<MetadataRoute.Manifest> => ({
  name: 'Jobtrove',
  short_name: 'Jobtrove',
  description: (await getTranslations('app'))('description'),
  start_url: '/',
  scope: '/',
  display: 'standalone',
  background_color: '#f4f3ef',
  theme_color: '#f4f3ef',
  lang: await getLocale(),
  // «Поділитися» on a phone: a job link shared to Jobtrove opens the add form with it.
  share_target: {
    action: '/',
    method: 'GET',
    params: { url: 'url', text: 'text', title: 'title' },
  },
  icons: [
    { src: '/app-icon-192.png', sizes: '192x192', type: 'image/png', purpose: 'any' },
    { src: '/app-icon-512.png', sizes: '512x512', type: 'image/png', purpose: 'any' },
    { src: '/icon-maskable-512.png', sizes: '512x512', type: 'image/png', purpose: 'maskable' },
  ],
});

export default manifest;
