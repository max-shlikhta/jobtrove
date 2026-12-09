import { useTranslations } from 'next-intl';
import Link from 'next/link';

const NotFound = () => {
  const t = useTranslations('notFound');

  return (
    <main className="flex min-h-dvh flex-col items-center justify-center gap-4 px-6 text-center">
      <h1 className="text-2xl font-extrabold">{t('title')}</h1>
      <Link href="/" className="font-bold text-accent">
        {t('home')}
      </Link>
    </main>
  );
};

export default NotFound;
