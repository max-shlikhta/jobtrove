import { useTranslations } from 'next-intl';
import { useCallback } from 'react';
import { useFormat } from './format';

type PromptKey = { key: string; expiresAt: string | null };

// The instruction the person pastes into any AI agent (Claude, ChatGPT, Gemini, Cursor, …) so it
// can work with their Jobtrove through the agent API, in the app's language. The key and the time
// it ends are in it only right after it is made. The text lives in /locales (agentPrompt.text, one
// string per line) and is read raw: it is full of JSON braces, so %BASE%, %KEY% and %EXPIRES%
// stand in for the values.
export const useAgentPrompt = () => {
  const t = useTranslations('agentPrompt');
  const format = useFormat();

  return useCallback(
    (origin: string, created?: PromptKey) =>
      (t.raw('text') as string[])
        .join('\n')
        .replaceAll('%BASE%', `${origin}/api/v1/agent`)
        .replaceAll('%KEY%', created?.key ?? t('keyPlaceholder'))
        .replaceAll(
          '%EXPIRES%',
          created?.expiresAt
            ? `${format.when(created.expiresAt)} (${created.expiresAt})`
            : t('expiresPlaceholder'),
        ),
    [t, format],
  );
};
