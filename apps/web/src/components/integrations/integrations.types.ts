import type { ApiToken } from '@/lib/types';

// What was just copied on the integrations page, to mark its button.
export type CopiedItem = 'prompt' | 'key' | 'template' | 'mcp' | null;

export type AgentsHeroProps = {
  // The shell's list; undefined while it loads.
  agents: ApiToken[] | undefined;
};

export type TokenListProps = {
  tokens: ApiToken[];
  // The token being revoked, to hold its button.
  busy: string | null;
  onRevoke: (token: ApiToken) => void;
};
