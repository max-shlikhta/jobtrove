'use client';

import { useTranslations } from 'next-intl';
import Link from 'next/link';
import { useParams, useRouter, useSearchParams } from 'next/navigation';
import { Suspense, useEffect, useState } from 'react';
import { AppHeader, useShell } from '@/components/app-shell';
import { EventForm } from '@/components/event-form';
import { SearchHighlight } from '@/components/search/search-highlight';
import { ErrorNote, PageSpinner, Segmented } from '@/components/ui';
import { VacancyForm } from '@/components/vacancy-form';
import { About } from '@/components/vacancy/about';
import { Contacts } from '@/components/vacancy/contacts';
import { Feedback } from '@/components/vacancy/feedback';
import { Files } from '@/components/vacancy/files';
import { Hero } from '@/components/vacancy/hero';
import { NextStep, StepBar } from '@/components/vacancy/next-step';
import { Notes } from '@/components/vacancy/notes';
import { Prep } from '@/components/vacancy/prep';
import { Stepper } from '@/components/vacancy/stepper';
import { EventDate, Timeline } from '@/components/vacancy/timeline';
import type { VacancyTab } from '@/components/vacancy/vacancy.types';
import { api } from '@/lib/api';
import { isSystemEvent } from '@/lib/events';
import { useLabels } from '@/lib/labels';
import { rememberVacancy, VACANCY_CHANGED } from '@/lib/recent';
import { useSession } from '@/lib/session';
import { isProgressStage } from '@/lib/stages';
import type { EventType, Vacancy, VacancyEvent } from '@/lib/types';
import { useResource } from '@/lib/use-resource';

const TABS: VacancyTab[] = ['timeline', 'details', 'feedback', 'people'];

const VacancyView = () => {
  const { id } = useParams<{ id: string }>();
  // Opened from the quick search: the words to mark, the part they were found in, its phone tab.
  const params = useSearchParams();
  const find = params.get('find') ?? '';
  const area = params.get('at');
  const router = useRouter();
  const t = useTranslations('vacancy');
  const { errorMessage } = useLabels();
  const { stages } = useSession();
  const { refresh } = useShell();
  const { data: vacancy, error, reload, replace } = useResource<Vacancy>(`/vacancies/${id}`);
  const [editing, setEditing] = useState(false);
  const [eventForm, setEventForm] = useState<{ event?: VacancyEvent; type?: EventType } | null>(
    null,
  );
  const [dateEvent, setDateEvent] = useState<VacancyEvent | null>(null);
  const [actionError, setActionError] = useState<unknown>(null);
  const [moving, setMoving] = useState(false);
  // Set by «Крок виконано»: offer the next stage until it is taken, dismissed or a new step is set.
  const [stepDone, setStepDone] = useState(false);
  const [tab, setTab] = useState<VacancyTab>(
    () => TABS.find((item) => item === params.get('tab')) ?? 'timeline',
  );

  useEffect(() => {
    rememberVacancy(id);
  }, [id]);

  // The quick search moved this vacancy to another stage.
  useEffect(() => {
    const onChanged = (event: Event) => {
      if ((event as CustomEvent<string>).detail === id) {
        reload();
        refresh();
      }
    };

    window.addEventListener(VACANCY_CHANGED, onChanged);
    return () => {
      window.removeEventListener(VACANCY_CHANGED, onChanged);
    };
  }, [id, reload, refresh]);

  if (!vacancy) {
    return error ? (
      <div className="flex flex-col items-start gap-4">
        <ErrorNote>{error.status === 404 ? t('notFound') : errorMessage(error)}</ErrorNote>
        <Link href="/board" className="font-bold text-accent-text">
          {t('toBoard')}
        </Link>
      </div>
    ) : (
      <PageSpinner />
    );
  }

  const stage = stages.find((item) => item.id === vacancy.stageId);
  const nextStage = stages.find(
    (item) => stage && item.position === stage.position + 1 && isProgressStage(item),
  );

  const changed = (saved: Vacancy) => {
    replace(saved);
    refresh();
  };

  const reloadAll = () => {
    reload();
    refresh();
  };

  const move = async (stageId: string) => {
    setStepDone(false);
    setMoving(true);
    setActionError(null);

    try {
      changed(
        await api<Vacancy>(`/vacancies/${vacancy.id}/stage`, { method: 'POST', body: { stageId } }),
      );
    } catch (caught) {
      setActionError(caught);
    } finally {
      setMoving(false);
    }
  };

  const remove = async () => {
    // A plain confirmation: deleting takes its history, notes, contacts and files with it.
    if (window.confirm(t('confirmDelete', { title: vacancy.title }))) {
      await api(`/vacancies/${vacancy.id}`, { method: 'DELETE' });
      refresh();
      router.replace('/board');
    }
  };

  const editEvent = (event: VacancyEvent) => {
    if (isSystemEvent(event)) {
      setDateEvent(event);
    } else {
      setEventForm({ event });
    }
  };

  const nextStep = (compact: boolean) => (
    <NextStep
      key={`${vacancy.nextStep ?? ''}${vacancy.nextStepAt ?? ''}`}
      vacancy={vacancy}
      onSaved={changed}
      onDone={() => {
        setStepDone(true);
      }}
      suggestedStage={stepDone ? nextStage : undefined}
      onMove={(target) => {
        void move(target.id);
      }}
      onDismiss={() => {
        setStepDone(false);
      }}
      compact={compact}
    />
  );

  const timeline = (
    <div data-area="timeline" className="flex flex-col">
      <Timeline
        vacancy={vacancy}
        limit={find && area === 'timeline' ? 200 : 8}
        onAdd={() => {
          setEventForm({});
        }}
        onEdit={editEvent}
      />
    </div>
  );
  const about = (
    <div data-area="about" className="flex flex-col">
      <About
        vacancy={vacancy}
        onEdit={() => {
          setEditing(true);
        }}
      />
    </div>
  );
  const feedback = (
    <Feedback
      vacancy={vacancy}
      stages={stages}
      onAdd={() => {
        setEventForm({ type: 'interview' });
      }}
      onEdit={editEvent}
    />
  );
  const notes = (
    <div data-area="notes" className="flex flex-col">
      <Notes key={vacancy.id} vacancy={vacancy} reload={reload} />
    </div>
  );
  const prep = (
    <Prep key={`prep-${vacancy.id}`} vacancy={vacancy} stage={stage} onSaved={changed} />
  );
  const contacts = (
    <div data-area="contacts" className="flex flex-col">
      <Contacts vacancy={vacancy} reload={reload} />
    </div>
  );
  const files = <Files vacancy={vacancy} reload={reload} />;

  return (
    <div className="appear-list flex flex-col gap-4 lg:gap-5">
      <SearchHighlight query={find} reveal area={area} />
      <div className="hidden lg:block">
        <AppHeader
          eyebrow={
            <>
              <Link href="/board" className="hover:text-foreground">
                {t('board')}
              </Link>
              {stage && ` / ${stage.name}`}
            </>
          }
          title={t('title')}
        />
      </div>
      <section className="flex flex-col gap-5 lg:rounded-[22px] lg:border lg:border-border lg:bg-surface lg:p-5 lg:shadow-card">
        <Hero
          vacancy={vacancy}
          stage={stage}
          nextStage={nextStage}
          moving={moving}
          onBack={() => {
            router.push('/board');
          }}
          onMove={(stageId) => {
            void move(stageId);
          }}
          onEdit={() => {
            setEditing(true);
          }}
          onRemove={() => {
            void remove();
          }}
        />
        <div className="hidden border-t border-divider pt-4 lg:block">
          <Stepper
            stages={stages}
            current={stage}
            events={vacancy.events}
            busy={moving}
            onMove={(target) => {
              void move(target.id);
            }}
            onEditDate={setDateEvent}
          />
        </div>
      </section>

      {actionError !== null && <ErrorNote>{errorMessage(actionError)}</ErrorNote>}

      {/* Phone: the step, then one section at a time */}
      <div className="flex flex-col gap-4 lg:hidden">
        {nextStep(true)}
        <Segmented
          label={t('section')}
          value={tab}
          options={TABS.map((item) => ({ id: item, label: t(`tabs.${item}`) }))}
          onChange={(value) => {
            setTab(value as VacancyTab);
          }}
          className="w-full [&>button]:flex-1 [&>button]:justify-center"
        />
        {tab === 'timeline' && timeline}
        {tab === 'details' && (
          <>
            {prep}
            {about}
            {notes}
            {files}
          </>
        )}
        {tab === 'feedback' && feedback}
        {tab === 'people' && contacts}
      </div>

      {/* Computer: two columns */}
      <div className="hidden items-start gap-5 lg:grid lg:grid-cols-[minmax(0,1fr)_minmax(300px,380px)]">
        <div className="flex min-w-0 flex-col gap-5">
          {nextStep(false)}
          {prep}
          {about}
          {feedback}
          {notes}
        </div>
        <div className="flex min-w-0 flex-col gap-5">
          {timeline}
          {contacts}
          {files}
        </div>
      </div>

      <StepBar
        key={`bar${vacancy.nextStep ?? ''}${vacancy.nextStepAt ?? ''}`}
        vacancy={vacancy}
        onSaved={changed}
        onDone={() => {
          setStepDone(true);
        }}
      />

      <VacancyForm
        key={vacancy.updatedAt}
        open={editing}
        vacancy={vacancy}
        onClose={() => {
          setEditing(false);
        }}
        onSaved={(saved) => {
          changed(saved);
          setEditing(false);
        }}
      />
      {dateEvent && (
        <EventDate
          vacancyId={vacancy.id}
          event={dateEvent}
          onClose={() => {
            setDateEvent(null);
          }}
          onSaved={() => {
            setDateEvent(null);
            reloadAll();
          }}
        />
      )}
      {eventForm && (
        <EventForm
          open
          vacancyId={vacancy.id}
          event={eventForm.event}
          initialType={eventForm.type}
          onClose={() => {
            setEventForm(null);
          }}
          onSaved={() => {
            setEventForm(null);
            reloadAll();
          }}
        />
      )}
    </div>
  );
};

// useSearchParams needs a Suspense boundary when the page is built.
const VacancyPage = () => (
  <Suspense>
    <VacancyView />
  </Suspense>
);

export default VacancyPage;
