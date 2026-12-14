import type { z } from 'zod';
import type {
  agentFileSchema,
  agentFromUrlSchema,
  agentListSchema,
  agentMoveSchema,
  agentOrderSchema,
  agentProfileSchema,
} from './agent.schema.js';

// One limit of the agent API: at most `max` requests in `windowMs` for one key.
export type AgentLimit = { name: string; max: number; windowMs: number };

// Whose search an agent works on, the app's address for links, and what its limits count by.
// locale: the person's language, for the names of their stages.
export type AgentContext = {
  userId: string;
  appUrl: string;
  limitKey: string;
  locale: string | null;
  // Only an MCP connector (signed in through OAuth) may delete, and only with the person's yes;
  // a personal key for an outside agent never can.
  canDelete: boolean;
};

export type AgentList = z.output<typeof agentListSchema>;
export type AgentFromUrl = z.output<typeof agentFromUrlSchema>;
export type AgentMove = z.output<typeof agentMoveSchema>;
export type AgentOrder = z.output<typeof agentOrderSchema>;
export type AgentFile = z.output<typeof agentFileSchema>;
export type AgentProfile = z.output<typeof agentProfileSchema>;
