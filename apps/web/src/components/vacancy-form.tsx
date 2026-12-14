'use client';

import { useTranslations } from 'next-intl';
import Link from 'next/link';
import { type SubmitEvent, useEffect, useRef, useState } from 'react';
import { api } from '@/lib/api';
import { useFormat } from '@/lib/format';
import { useLabels } from '@/lib/labels';
import type { LinkPreview, SalaryPeriod, Vacancy, WorkFormat } from '@/lib/types';
import { Icon } from './icon';
import { Button, ErrorNote, Field, Input, Select, Sheet, Textarea } from './ui';
import type { Draft, FilledField, ReadState, VacancyFormProps } from './vacancy-form.types';

const CURRENCIES = ['USD', 'EUR', 'UAH', 'GBP', 'PLN'];
const PERIODS: SalaryPeriod[] = ['month', 'year', 'hour'];
const WORK_FORMATS: WorkFormat[] = ['remote', 'hybrid', 'office'];
// Fields kept under «more»: when the page fills one, the form opens it.
const MORE_FIELDS: FilledField[] = ['website', 'stack', 'requirements', 'description'];

const fromVacancy = (vacancy?: Vacancy): Draft => ({
  url: vacancy?.url ?? '',
  source: vacancy?.source ?? '',
  employment: vacancy?.employment ?? '',
  title: vacancy?.title ?? '',
  companyName: vacancy?.company?.name ?? '',
  companyWebsite: vacancy?.company?.website ?? '',
  workFormat: vacancy?.workFormat ?? '',
  location: vacancy?.location ?? '',
  seniority: vacancy?.seniority ?? '',
  salaryMin: vacancy?.salaryMin?.toString() ?? '',
  salaryMax: vacancy?.salaryMax?.toString() ?? '',
  salaryCurrency: vacancy?.salaryCurrency ?? 'USD',
  salaryPeriod: vacancy?.salaryPeriod ?? 'month',
  stack: vacancy?.stack.join(', ') ?? '',
  requirements: vacancy?.requirements.join('\n') ?? '',
  benefits: vacancy?.benefits.join('\n') ?? '',
  description: vacancy?.description ?? '',
});

const orNull = (value: string) => (value.trim() === '' ? null : value.trim());
const numberOrNull = (value: string) =>
  value.trim() === '' ? null : Number(value.replace(/\s/g, ''));
const list = (value: string, separator: RegExp) =>
  value
    .split(separator)
    .map((item) => item.trim())
    .filter(Boolean);

const toBody = (draft: Draft) => ({
  url: orNull(draft.url),
  title: draft.title.trim(),
  companyName: draft.companyName.trim(),
  companyWebsite: orNull(draft.companyWebsite),
  workFormat: draft.workFormat === '' ? null : draft.workFormat,
  location: orNull(draft.location),
  seniority: orNull(draft.seniority),
  employment: orNull(draft.employment),
  // Left empty, the job board is named after the link.
  ...(draft.source.trim() && { source: draft.source.trim() }),
  salaryMin: numberOrNull(draft.salaryMin),
  salaryMax: numberOrNull(draft.salaryMax),
  salaryCurrency: draft.salaryMin || draft.salaryMax ? draft.salaryCurrency : null,
  salaryPeriod: draft.salaryMin || draft.salaryMax ? draft.salaryPeriod : null,
  stack: list(draft.stack, /[,\n]/),
  requirements: list(draft.requirements, /\n/),
  benefits: list(draft.benefits, /\n/),
  description: orNull(draft.description),
});

// Fills the fields that are still empty with what the page states, and names what it filled.
const fillFrom = (draft: Draft, page: LinkPreview) => {
  const next = { ...draft };
  const filled: FilledField[] = [];
  const put = (field: keyof Draft, value: string | null, label: FilledField) => {
    if (value && !draft[field]) {
      Object.assign(next, { [field]: value });

      if (!filled.includes(label)) {
        filled.push(label);
      }
    }
  };

  put('title', page.title, 'title');
  put('companyName', page.companyName, 'company');
  put('companyWebsite', page.companyWebsite, 'website');
  put('workFormat', page.workFormat, 'format');
  put('location', page.location, 'city');
  put('salaryMin', page.salaryMin?.toString() ?? null, 'salary');
  put('salaryMax', page.salaryMax?.toString() ?? null, 'salary');
  put('stack', page.stack.join(', ') || null, 'stack');
  put('requirements', page.requirements.join('\n') || null, 'requirements');
  put('description', page.description, 'description');

  if (!draft.salaryMin && !draft.salaryMax && (page.salaryMin ?? page.salaryMax) !== null) {
    next.salaryCurrency = page.salaryCurrency ?? draft.salaryCurrency;
    next.salaryPeriod = page.salaryPeriod ?? draft.salaryPeriod;
  }

  return { next, filled };
};

// Adding a vacancy and changing one use the same form; adding shows the essentials first.
export const VacancyForm = ({
  open,
  vacancy,
  stageId,
  initialUrl,
  agentConnected = false,
  onClose,
  onSaved,
}: VacancyFormProps) => {
  const [draft, setDraft] = useState(() => ({
    ...fromVacancy(vacancy),
    ...(initialUrl && { url: initialUrl }),
  }));
  const [more, setMore] = useState(vacancy !== undefined);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<unknown>(null);
  const t = useTranslations('vacancyForm');
  const format = useFormat();
  const { errorMessage, fieldError } = useLabels();

  // While a handed link is read, the form says so from the first frame.
  const [reading, setReading] = useState<ReadState>(initialUrl ? 'busy' : 'idle');

  // «Розпізнати»: the server opens the link and reads what the page says about the job.
  const preview = (url: string) =>
    api<LinkPreview>('/vacancies/link-preview', { method: 'POST', body: { url: url.trim() } }).then(
      (page) => {
        setDraft((current) => {
          const { next, filled } = fillFrom(current, page);
          setReading({ filled });

          if (filled.some((label) => MORE_FIELDS.includes(label))) {
            setMore(true);
          }

          return { ...next, url: url.trim() };
        });
      },
      (caught: unknown) => {
        setReading({ error: caught });
      },
    );

  const read = (url: string) => {
    if (/^https?:\/\/\S+\.\S+/.test(url.trim())) {
      setReading('busy');
      void preview(url);
    }
  };

  const started = useRef(false);

  useEffect(() => {
    if (initialUrl && !started.current) {
      started.current = true;
      void preview(initialUrl);
    }
    // Read once, for the link the form was opened with.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const set = (field: keyof Draft) => (event: { target: { value: string } }) => {
    setDraft((current) => ({ ...current, [field]: event.target.value }));
  };

  const submit = async (event: SubmitEvent<HTMLFormElement>) => {
    event.preventDefault();
    setBusy(true);
    setError(null);

    try {
      const saved = vacancy
        ? await api<Vacancy>(`/vacancies/${vacancy.id}`, { method: 'PATCH', body: toBody(draft) })
        : await api<Vacancy>('/vacancies', {
            method: 'POST',
            body: { ...toBody(draft), ...(stageId && { stageId }) },
          });
      onSaved(saved);

      if (!vacancy) {
        setDraft(fromVacancy());
      }
    } catch (caught) {
      setError(caught);
    } finally {
      setBusy(false);
    }
  };

  const formId = vacancy ? `vacancy-${vacancy.id}` : 'vacancy-new';

  return (
    <Sheet
      open={open}
      title={vacancy ? t('editTitle') : t('newTitle')}
      onClose={onClose}
      footer={
        <>
          <Button variant="secondary" onClick={onClose}>
            {t('cancel')}
          </Button>
          <Button type="submit" variant="primary" form={formId} busy={busy} icon="check">
            {t('save')}
          </Button>
        </>
      }
    >
      <form id={formId} onSubmit={(event) => void submit(event)} className="flex flex-col gap-4">
        {!vacancy && (
          <p className="claude-banner flex gap-3 rounded-2xl p-3.5 text-[13.5px] leading-relaxed font-semibold text-accent-ink-2">
            <span className="tile-gradient flex size-[30px] shrink-0 items-center justify-center rounded-[9px] text-white">
              <Icon name="sparkle" size={15} />
            </span>
            <span>
              {t.rich(agentConnected ? 'agentTipConnected' : 'agentTip', {
                link: (chunks) => (
                  <Link
                    href="/integrations"
                    onClick={onClose}
                    className="font-extrabold whitespace-nowrap text-accent-text underline underline-offset-2"
                  >
                    {chunks}
                  </Link>
                ),
              })}
            </span>
          </p>
        )}
        <Field label={t('url')} error={fieldError(error, 'url')}>
          {(id) => (
            <div className="flex gap-2">
              <Input
                id={id}
                type="url"
                data-autofocus={vacancy ? undefined : true}
                inputMode="url"
                placeholder="https://djinni.co/jobs/…"
                value={draft.url}
                onChange={set('url')}
                onPaste={(event) => {
                  const pasted = event.clipboardData.getData('text');

                  if (!vacancy && !draft.title) {
                    read(pasted);
                  }
                }}
                className="min-w-0 flex-1"
              />
              {!vacancy && (
                <Button
                  variant="secondary"
                  icon="sparkle"
                  busy={reading === 'busy'}
                  disabled={!draft.url.trim()}
                  onClick={() => {
                    read(draft.url);
                  }}
                >
                  {t('read')}
                </Button>
              )}
            </div>
          )}
        </Field>
        {typeof reading === 'object' && (
          <p
            role="status"
            className={
              'error' in reading || reading.filled.length === 0
                ? 'rounded-xl bg-warning-soft px-3.5 py-2.5 text-[13px] font-semibold'
                : 'rounded-xl bg-success-soft px-3.5 py-2.5 text-[13px] font-semibold'
            }
          >
            {'error' in reading
              ? t('readFailed', { error: errorMessage(reading.error) })
              : reading.filled.length === 0
                ? t('readEmpty')
                : t('readFilled', {
                    fields: reading.filled.map((field) => t(`filledFields.${field}`)).join(', '),
                  })}
          </p>
        )}
        <div className="grid gap-4 sm:grid-cols-2">
          <Field label={t('title')} error={fieldError(error, 'title')}>
            {(id) => (
              <Input
                id={id}
                required
                value={draft.title}
                onChange={set('title')}
                placeholder="Senior Frontend Engineer"
              />
            )}
          </Field>
          <Field label={t('company')} error={fieldError(error, 'companyName')}>
            {(id) => (
              <Input id={id} required value={draft.companyName} onChange={set('companyName')} />
            )}
          </Field>
        </div>
        <div className="grid gap-4 sm:grid-cols-2">
          <div className="flex flex-col gap-1.5">
            <span className="text-sm font-bold">{t('format')}</span>
            <Select
              label={t('format')}
              variant="field"
              value={draft.workFormat || 'none'}
              options={[
                { id: 'none', label: t('notSet') },
                ...WORK_FORMATS.map((id) => ({ id, label: format.workFormat(id) })),
              ]}
              onChange={(id) => {
                setDraft((current) => ({
                  ...current,
                  workFormat: id === 'none' ? '' : (id as WorkFormat),
                }));
              }}
            />
          </div>
          <Field label={t('city')}>
            {(id) => (
              <Input
                id={id}
                value={draft.location}
                onChange={set('location')}
                placeholder={t('cityPlaceholder')}
              />
            )}
          </Field>
        </div>
        <div className="grid grid-cols-[1fr_1fr_auto_auto] items-end gap-3 max-sm:grid-cols-2">
          <Field label={t('salaryFrom')} error={fieldError(error, 'salaryMin')}>
            {(id) => (
              <Input
                id={id}
                inputMode="numeric"
                pattern="[0-9 ]*"
                value={draft.salaryMin}
                onChange={set('salaryMin')}
              />
            )}
          </Field>
          <Field label={t('salaryTo')}>
            {(id) => (
              <Input
                id={id}
                inputMode="numeric"
                pattern="[0-9 ]*"
                value={draft.salaryMax}
                onChange={set('salaryMax')}
              />
            )}
          </Field>
          <Select
            label={t('currency')}
            variant="field"
            align="end"
            value={draft.salaryCurrency}
            options={[...new Set([...CURRENCIES, draft.salaryCurrency])].map((code) => ({
              id: code,
              label: code,
            }))}
            onChange={(id) => {
              setDraft((current) => ({ ...current, salaryCurrency: id }));
            }}
            className="w-28 max-sm:w-full"
          />
          <Select
            label={t('period')}
            variant="field"
            align="end"
            value={draft.salaryPeriod}
            options={PERIODS.map((id) => ({ id, label: t(`periods.${id}`) }))}
            onChange={(id) => {
              setDraft((current) => ({ ...current, salaryPeriod: id as SalaryPeriod }));
            }}
            className="w-32 max-sm:w-full"
          />
        </div>
        {more ? (
          <>
            <Field
              label={t('website')}
              hint={t('websiteHint')}
              error={fieldError(error, 'companyWebsite')}
            >
              {(id) => (
                <Input
                  id={id}
                  type="url"
                  inputMode="url"
                  placeholder="https://fieldnote.io"
                  value={draft.companyWebsite}
                  onChange={set('companyWebsite')}
                />
              )}
            </Field>
            <div className="grid gap-4 sm:grid-cols-2">
              <Field label={t('source')} hint={t('sourceHint')}>
                {(id) => (
                  <Input
                    id={id}
                    value={draft.source}
                    onChange={set('source')}
                    maxLength={40}
                    placeholder="Djinni"
                  />
                )}
              </Field>
              <Field label={t('employment')}>
                {(id) => (
                  <Input
                    id={id}
                    value={draft.employment}
                    onChange={set('employment')}
                    maxLength={40}
                    placeholder={t('employmentPlaceholder')}
                  />
                )}
              </Field>
            </div>
            <div className="grid gap-4 sm:grid-cols-2">
              <Field label={t('level')}>
                {(id) => (
                  <Input
                    id={id}
                    value={draft.seniority}
                    onChange={set('seniority')}
                    placeholder="Senior"
                  />
                )}
              </Field>
              <Field label={t('stack')} hint={t('stackHint')}>
                {(id) => (
                  <Input
                    id={id}
                    value={draft.stack}
                    onChange={set('stack')}
                    placeholder="React, TypeScript"
                  />
                )}
              </Field>
            </div>
            <Field label={t('requirements')} hint={t('requirementsHint')}>
              {(id) => (
                <Textarea id={id} value={draft.requirements} onChange={set('requirements')} />
              )}
            </Field>
            <Field label={t('benefits')} hint={t('benefitsHint')}>
              {(id) => <Textarea id={id} value={draft.benefits} onChange={set('benefits')} />}
            </Field>
            <Field label={t('description')}>
              {(id) => (
                <Textarea
                  id={id}
                  value={draft.description}
                  onChange={set('description')}
                  className="min-h-40"
                />
              )}
            </Field>
          </>
        ) : (
          <Button
            variant="ghost"
            icon="plus"
            className="self-start"
            onClick={() => {
              setMore(true);
            }}
          >
            {t('more')}
          </Button>
        )}
        {error !== null && <ErrorNote>{errorMessage(error)}</ErrorNote>}
      </form>
    </Sheet>
  );
};
