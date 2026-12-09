// How a phone puts a site on its home screen by hand: an iPhone through Safari's «Поділитися»,
// Android through the browser's menu; `-in-app` when the page is open inside another app's browser,
// which cannot do it.
export type HomeScreenWay = 'apple' | 'apple-in-app' | 'android' | 'android-in-app';
