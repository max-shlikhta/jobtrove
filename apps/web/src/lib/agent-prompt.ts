import { useTranslations } from 'next-intl';
import { useCallback } from 'react';

// The instruction the person pastes into any AI agent (Claude, ChatGPT, Gemini, Cursor, …) so it
// can work with their Jobtrove through the agent API, in the app's language. The key is in it only
// right after it is made. The text lives in /locales (agentPrompt.text, one string per line) and is
// read raw: it is full of JSON braces, so %BASE% and %KEY% stand in for the values.
export const useAgentPrompt = () => {
  const t = useTranslations('agentPrompt');

  return useCallback(
    (origin: string, key?: string) =>
      (t.raw('text') as string[])
        .join('\n')
        .replaceAll('%BASE%', `${origin}/api/v1/agent`)
        .replaceAll('%KEY%', key ?? t('keyPlaceholder')),
    [t],
  );
};
