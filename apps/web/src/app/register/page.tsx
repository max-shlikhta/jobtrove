import type { Metadata } from 'next';
import { getTranslations } from 'next-intl/server';
import { Suspense } from 'react';
import { AuthScreen } from '@/components/auth-screen';

export const generateMetadata = async (): Promise<Metadata> => ({
  title: (await getTranslations('auth'))('registerTitle'),
});

const RegisterPage = () => (
  <Suspense>
    <AuthScreen mode="register" />
  </Suspense>
);

export default RegisterPage;
