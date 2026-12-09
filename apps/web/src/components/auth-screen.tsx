'use client';

import { useTranslations } from 'next-intl';
import Link from 'next/link';
import { LanguageSwitch } from './language-switch';
import { ThemeToggle } from './theme-toggle';
import { useRouter, useSearchParams } from 'next/navigation';
import { type SubmitEvent, useEffect, useState } from 'react';
import { api } from '@/lib/api';
import { useLabels } from '@/lib/labels';
import type { Providers } from '@/lib/types';
import { Logo } from './app-shell';
import { GoogleMark, Icon } from './icon';
import { Button, CompanyTile, ErrorNote, Field, Input, PasswordInput } from './ui';

// Only a path inside the app, never another site.
const safeNext = (value: string | null) =>
  value?.startsWith('/') && !value.startsWith('//') ? value : '/';

const FEATURES = [
  { key: 'pipeline', icon: 'board' },
  { key: 'agent', icon: 'sparkle' },
  { key: 'reminders', icon: 'bell' },
] as const;

// Three cards of a pipeline as it looks inside: the stage of each on the right.
const SAMPLES = [
  {
    company: 'Fieldnote',
    title: 'Senior React Engineer',
    stage: 'sampleInterview',
    tone: 'text-[#a9b0ff] bg-[rgb(143_151_255/0.16)]',
  },
  {
    company: 'Quanta',
    title: 'Senior Frontend',
    stage: 'sampleOffer',
    tone: 'text-[#8fd3ae] bg-[rgb(52_211_153/0.14)]',
  },
  {
    company: 'Northwind',
    title: 'Full-stack TypeScript',
    stage: 'sampleApplied',
    tone: 'text-[#ffd27a] bg-[rgb(245_181_61/0.14)]',
  },
] as const;

// The pitch sits in the middle, level with the form, whatever the screen height: what Jobtrove
// does in three lines and a glimpse of the pipeline itself.
const Showcase = () => {
  const t = useTranslations('auth');

  return (
    <section className="sidebar relative hidden flex-1 flex-col overflow-hidden px-12 py-28 text-white lg:flex">
      <div className="absolute top-12 left-12">
        <Logo />
      </div>
      <div className="flex flex-1 flex-col justify-center gap-10">
        <div className="flex max-w-[540px] flex-col gap-4">
          <span className="inline-flex items-center gap-2 self-start rounded-full bg-white/8 px-3 py-1.5 text-[12.5px] font-extrabold text-ink-line shadow-[inset_0_0_0_1px_rgb(255_255_255/0.08)]">
            <Icon name="sparkle" size={14} className="text-gold" />
            {t('eyebrow')}
          </span>
          <h1 className="text-5xl leading-[1.05] font-extrabold tracking-tight">
            {t('pitchTitle')}
          </h1>
          <p className="text-[17px] leading-relaxed text-[#c9cad4]">{t('pitchText')}</p>
        </div>
        <div className="flex max-w-[860px] items-start gap-8 xl:gap-10">
          <ul className="flex max-w-[360px] flex-1 flex-col gap-4">
            {FEATURES.map((feature) => (
              <li key={feature.key} className="flex gap-3.5">
                <span className="tile-gradient flex size-10 shrink-0 items-center justify-center rounded-[12px]">
                  <Icon name={feature.icon} size={19} />
                </span>
                <span className="flex flex-col gap-0.5">
                  <span className="font-extrabold">{t(`features.${feature.key}.title`)}</span>
                  <span className="text-[14px] leading-snug text-[#a9aab5]">
                    {t(`features.${feature.key}.text`)}
                  </span>
                </span>
              </li>
            ))}
          </ul>
          <div className="sidebar-panel hidden w-[380px] shrink-0 flex-col gap-2.5 rounded-[22px] p-4 xl:flex">
            <span className="flex items-center justify-between px-1 pb-1">
              <span className="text-[11px] font-extrabold tracking-[0.1em] text-ink-muted uppercase">
                {t('previewTitle')}
              </span>
              <span className="flex items-center gap-1.5 text-[12.5px] font-bold text-ink-line">
                <Icon name="flame" size={14} className="text-gold" />
                {t('previewGoal')}
              </span>
            </span>
            {SAMPLES.map((sample, index) => (
              <div
                key={sample.company}
                style={{ animationDelay: `${String(200 + index * 120)}ms` }}
                className="flex animate-appear items-center gap-3 rounded-2xl bg-white/5 p-3 shadow-[inset_0_0_0_1px_rgb(255_255_255/0.06)]"
              >
                <CompanyTile name={sample.company} />
                <span className="flex min-w-0 flex-1 flex-col">
                  <span className="truncate font-bold">{sample.title}</span>
                  <span className="text-[13px] text-[#a9aab5]">{sample.company}</span>
                </span>
                <span
                  className={`shrink-0 rounded-full px-2.5 py-1 text-[12px] font-extrabold ${sample.tone}`}
                >
                  {t(sample.stage)}
                </span>
              </div>
            ))}
          </div>
        </div>
      </div>
    </section>
  );
};

// On a phone the pitch shrinks to a dark band on top, and the form rises over its edge.
const PhoneHero = () => {
  const t = useTranslations('auth');

  return (
    <div className="ink-card-plain flex flex-col gap-5 rounded-b-[30px] px-5 pt-[calc(1.25rem+env(safe-area-inset-top))] pb-16 lg:hidden">
      <Logo />
      <div className="flex flex-col gap-2">
        <span className="text-[26px] leading-[1.1] font-extrabold tracking-tight">
          {t('pitchTitle')}
        </span>
        <span className="text-[14.5px] leading-relaxed text-ink-line">{t('phonePitch')}</span>
      </div>
      <ul className="flex flex-wrap gap-1.5">
        {FEATURES.map((feature) => (
          <li
            key={feature.key}
            className="inline-flex items-center gap-1.5 rounded-full bg-white/8 px-3 py-1.5 text-[12.5px] font-bold text-ink-line"
          >
            <Icon name={feature.icon} size={14} className="text-gold" />
            {t(`features.${feature.key}.short`)}
          </li>
        ))}
      </ul>
    </div>
  );
};

export const AuthScreen = ({ mode }: { mode: 'login' | 'register' }) => {
  const router = useRouter();
  const params = useSearchParams();
  const next = safeNext(params.get('next'));
  const googleError = params.get('error');
  const [providers, setProviders] = useState<Providers | null>(null);
  const [form, setForm] = useState({ name: '', email: '', password: '', code: '' });
  // After the password (or Google, ?step=code) of an account with two-factor on: the code.
  const [codeStep, setCodeStep] = useState(params.get('step') === 'code');
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<unknown>(null);
  const t = useTranslations('auth');
  const { errorMessage, fieldError, googleErrorMessage } = useLabels();

  useEffect(() => {
    api<Providers>('/auth/providers').then(setProviders, () => undefined);
    // Already signed in: straight to the app.
    api('/auth/me').then(
      () => {
        router.replace(next);
      },
      () => undefined,
    );
  }, [router, next]);

  const submit = async (event: SubmitEvent<HTMLFormElement>) => {
    event.preventDefault();
    setBusy(true);
    setError(null);

    try {
      if (codeStep) {
        await api('/auth/login/two-factor', { method: 'POST', body: { code: form.code.trim() } });
        router.replace(next);
        return;
      }

      const answer = await api<{ twoFactor?: boolean } | null>(
        mode === 'login' ? '/auth/login' : '/auth/register',
        {
          method: 'POST',
          body:
            mode === 'login'
              ? { email: form.email, password: form.password }
              : {
                  email: form.email,
                  password: form.password,
                  ...(form.name.trim() && { name: form.name.trim() }),
                },
        },
      );

      if (answer?.twoFactor) {
        setCodeStep(true);
        setBusy(false);
        return;
      }

      router.replace(next);
    } catch (caught) {
      setError(caught);
      setBusy(false);
    }
  };

  const set = (field: keyof typeof form) => (event: { target: { value: string } }) => {
    setForm((current) => ({ ...current, [field]: event.target.value }));
  };

  const isLogin = mode === 'login';

  return (
    <div className="flex min-h-dvh">
      <Showcase />
      <section className="auth-glow relative flex flex-1 flex-col lg:items-center lg:justify-center lg:px-5 lg:py-10">
        <div className="absolute top-[calc(1.25rem+env(safe-area-inset-top))] right-5 z-10 lg:top-7 lg:right-8">
          <div className="flex items-center gap-2">
            <LanguageSwitch />
            <ThemeToggle />
          </div>
        </div>
        <PhoneHero />
        <form
          onSubmit={(event) => void submit(event)}
          className="card mx-4 -mt-10 mb-8 flex animate-appear flex-col gap-4 rounded-[24px] p-5 sm:mx-auto sm:w-full sm:max-w-[440px] lg:mx-0 lg:mt-0 lg:mb-0 lg:p-8"
        >
          <div className="mb-1 flex flex-col gap-1.5">
            <h2 className="text-[26px] font-extrabold tracking-tight lg:text-[28px]">
              {codeStep ? t('codeTitle') : isLogin ? t('loginTitle') : t('registerHeading')}
            </h2>
            <p className="text-muted-foreground">
              {codeStep ? t('codeLead') : isLogin ? t('loginLead') : t('registerLead')}
            </p>
          </div>
          {codeStep ? (
            <>
              <Field label={t('codeLabel')} hint={t('codeHint')} error={fieldError(error, 'code')}>
                {(id) => (
                  <Input
                    id={id}
                    required
                    autoFocus
                    inputMode="numeric"
                    autoComplete="one-time-code"
                    pattern="[0-9]{6}"
                    maxLength={6}
                    placeholder="123456"
                    value={form.code}
                    onChange={set('code')}
                    className="text-center text-[22px] font-extrabold tracking-[0.4em]"
                  />
                )}
              </Field>
              {error !== null && <ErrorNote>{errorMessage(error)}</ErrorNote>}
              <Button type="submit" variant="primary" busy={busy} className="h-13">
                {t('confirm')}
              </Button>
              <button
                type="button"
                onClick={() => {
                  setCodeStep(false);
                  setError(null);
                }}
                className="text-center font-bold text-accent hover:text-accent-hover"
              >
                {t('otherWay')}
              </button>
            </>
          ) : (
            <>
              {googleError && <ErrorNote>{googleErrorMessage(googleError)}</ErrorNote>}
              {providers?.google && (
                <a
                  href={`/api/v1/auth/google?returnTo=${encodeURIComponent(next)}`}
                  className="flex h-13 items-center justify-center gap-2.5 rounded-xl border border-border-strong bg-surface font-bold transition-colors hover:bg-chip"
                >
                  <GoogleMark />
                  {isLogin ? t('googleLogin') : t('googleRegister')}
                </a>
              )}
              {providers?.google && (
                <div className="flex items-center gap-3 text-[13px] font-semibold text-muted-foreground">
                  <span className="h-px flex-1 bg-border" />
                  {t('orEmail')}
                  <span className="h-px flex-1 bg-border" />
                </div>
              )}
              {!isLogin && (
                <Field label={t('name')}>
                  {(id) => (
                    <Input id={id} autoComplete="name" value={form.name} onChange={set('name')} />
                  )}
                </Field>
              )}
              <Field label={t('email')} error={fieldError(error, 'email')}>
                {(id) => (
                  <Input
                    id={id}
                    type="email"
                    required
                    autoComplete="email"
                    placeholder="you@example.com"
                    value={form.email}
                    onChange={set('email')}
                  />
                )}
              </Field>
              <Field
                label={t('password')}
                hint={isLogin ? undefined : t('passwordHint')}
                error={fieldError(error, 'password')}
              >
                {(id) => (
                  <PasswordInput
                    id={id}
                    required
                    minLength={isLogin ? 1 : 10}
                    autoComplete={isLogin ? 'current-password' : 'new-password'}
                    value={form.password}
                    onChange={set('password')}
                  />
                )}
              </Field>
              {error !== null && <ErrorNote>{errorMessage(error)}</ErrorNote>}
              <Button type="submit" variant="primary" busy={busy} className="h-13">
                {isLogin ? t('login') : t('registerHeading')}
              </Button>
              {providers?.signup !== 'closed' && (
                <p className="mt-1 text-center text-muted-foreground">
                  {isLogin ? t('noAccount') : t('haveAccount')}{' '}
                  <Link
                    href={`${isLogin ? '/register' : '/login'}${next === '/' ? '' : `?next=${encodeURIComponent(next)}`}`}
                    className="font-bold text-accent hover:text-accent-hover"
                  >
                    {isLogin ? t('create') : t('login')}
                  </Link>
                </p>
              )}
              <p className="flex items-center justify-center gap-1.5 border-t border-divider pt-4 text-center text-[12.5px] font-semibold text-muted-foreground">
                <Icon name="key" size={14} />
                {t('trust')}
              </p>
            </>
          )}
        </form>
      </section>
    </div>
  );
};
