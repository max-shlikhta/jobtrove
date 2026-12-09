import type { ApiToken } from '../modules/api-token/api-token.model.js';
import type { Session } from '../modules/auth/session.model.js';
import type { User } from '../modules/auth/user.model.js';

declare global {
  namespace Express {
    interface Locals {
      requestId?: string;
      // The key an AI agent signed this request with (the agent API only).
      apiToken?: ApiToken;
      session?: Session;
      user?: User;
    }
  }
}

export {};
