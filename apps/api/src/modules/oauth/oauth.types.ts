// A sign-in an app asked for, waiting for the person to allow or refuse it on the consent page.
export type PendingAuthorization = {
  clientId: string;
  // null: the app sent no name (the consent page calls it an AI app).
  clientName: string | null;
  redirectUri: string;
  codeChallenge: string;
  state: string | undefined;
  resource: string | undefined;
  expiresAt: number;
};

// A one-time code the app trades for its key at the token endpoint.
export type IssuedCode = {
  clientId: string;
  userId: string;
  redirectUri: string;
  codeChallenge: string;
  expiresAt: number;
};

export type ConsentDto = { clientName: string | null; redirectHost: string };
