# Jobtrove: notes for AI agents

Jobtrove is Max's job-search tracker (a personal tool today, built so it can become a product for
others). See [README.md](README.md) for setup and commands. Check the code before relying on
anything written here.

## Working with the owner

- Talk to the owner in Ukrainian, briefly and concretely. The UI is Ukrainian only.
- Start every task on its own branch (`feat/<short-name>`, `fix/<short-name>`) from `develop`; leave
  changes uncommitted for review unless asked to commit. Pull requests go into `develop`; the owner
  merges `develop` into `main` for a release. Never push to `develop` or `main`, never merge yourself.
- Do only the agreed task; propose the next step and wait. Never claim a check passed unless it ran.

## Adding a vacancy from a link

When the owner sends a link to a vacancy, read the page and write one file to `inbox/` as
[inbox/README.md](inbox/README.md) describes: the title, the company, salary, format, location,
stack, requirements and benefits as the page states them, the description shortened, nothing
invented. Leave out what the page does not say. A next step, if any, is a real task in Ukrainian
(«Підготуватися до скринінгу»), never «Відгукнутися»: applying is the stage button. Never suggest tailoring the CV to a vacancy
(the owner considers it a red flag), anywhere: tasks, prep items, notes, UI texts, prompts. When the owner
says he already applied (or got further) earlier, give the real dates in `savedAt` and
`stageHistory` (see the inbox README); ask for them if he did not say. Write the file under a temporary name and rename it
to `.json` when complete. The Docker copy (`npm run prod:up`, the public Tailscale address)
imports it within seconds; if it is not running, start it. Check `inbox/processed/` or
`inbox/failed/<name>.error.txt` and tell the owner what was added. `inbox-dev/` is only for testing with `npm run dev`.

## Agent API

AI agents work with a person's data in two ways. The REST API `/api/v1/agent`
(`apps/api/src/modules/agent`) is signed with a short-lived personal key from «Інтеграції з AI»
(`modules/api-token`, only the SHA-256 kept, 30 min to 8 h, `expires_at`). It never accepts the
session cookie or a connector's key, can do everything the MCP server does except delete, and is
described by the public `/api/v1/agent/openapi.json` (request bodies generated from the Zod
schemas). Every answer carries `X-Key-Expires-At` / `X-Key-Expires-In`; an ended key answers 401
with `details: [{ path: 'key', message: 'expired' }]`. The instruction agents get is
`agentPrompt.text` in `locales/<lang>.json` (built by `apps/web/src/lib/agent-prompt.ts`, with
the key's end time). The MCP server (`modules/mcp`) shares `agentService` and covers everything
the app does; OAuth connector keys (`oauth_client_id`) do not expire. Only they get the delete tools
(`AgentContext.canDelete`; a personal key never deletes anywhere), which work in two
steps (`agent/agent.confirm.ts`): the first call deletes nothing and returns a signed
confirmation, sent back only after the person's explicit yes. Every new action in the app gets an
MCP tool and, unless it deletes, an agent API route too.

## Two copies of the app

- Development: `npm run dev`, http://localhost:38580, database `jobtrove_dev`, `apps/api/.env`.
- Production copy: Docker services `app`, `backup` and `tailscale` (`npm run prod:up` / `prod:down` /
  `prod:logs`), database `jobtrove`, `.env.production`. The owner's `.env` has
  `COMPOSE_PROFILES=prod,tailscale`; without `tailscale` there the public address does not start. The `tailscale` container is the node
  `jobtrove` and serves https://jobtrove.<tailnet>.ts.net (the real address is in `.env.production`, `APP_URL`) with Funnel only while it runs
  (`deploy/tailscale/serve.json`, key in `.env.tailscale`); the app is also on `127.0.0.1:38590`.
  After changing code, `npm run prod:up` rebuilds it.

## Stack (do not change without the owner's approval)

- Node.js 24 (22.13+), npm workspaces, TypeScript `~6.0`, ESM with `.js` in relative imports.
- API (`apps/api`): Express 5, Sequelize 6, PostgreSQL 17, Zod 4, `node:test` + `fetch` tests
  against a real database.
- Web (`apps/web`): Next.js 16, React 19, Tailwind 4. No component libraries, no icon packages
  (icons are paths in `components/icon.tsx`). Read `node_modules/next/dist/docs/` before using
  an unfamiliar Next.js API: version 16 differs from older ones.

## API

- A module lives in `modules/<name>/`: `*.model.ts`, `*.schema.ts`, `*.service.ts`,
  `*.controller.ts` / `*.routes.ts`. Services throw `AppError`; only `error-handler.ts` maps
  errors to HTTP statuses. Responses: `{ data }`, lists `{ data, meta }`, errors
  `{ error: { code, message, details? } }`.
- Request schemas are `z.strictObject`; PATCH schemas have no defaults.
- **Isolation**: every user-owned table has `user_id NOT NULL` and `UNIQUE (user_id, id)`;
  children use composite foreign keys. Every read takes `userId` and filters by it; no `findByPk`
  for user data. Another user's record answers 404. Every new user-owned entity gets a test that
  another account can neither see nor change it.
- Read → check → write in one transaction with a row lock (`lock: true`).
- Schema changes only through new migrations (`npm run db:migration:new -- <name>`); never edit
  an applied one; no `sync()`. `snake_case` columns, UUID keys, `timestamptz`.
- System timeline events (`created`, `stage`) cannot be deleted and keep their text; only their
  date can be corrected (never into the future). The dates on the vacancy row (`savedAt`,
  `appliedAt`, `stageChangedAt`) follow the timeline through `vacancyService.syncDates`: call it
  after anything that changes events.
- Sessions: random token in an httpOnly cookie, only its SHA-256 stored; passwords with scrypt.
  Changing the password ends all sessions. Login attempts are rate-limited.

## Web

- Pages are client components; data through `api()` (`lib/api.ts`) and `useResource()`.
  Types in `lib/types.ts` mirror the API: update them together.
- Every colour is a role in `app/globals.css` (light and dark); never Tailwind's own palette.
- Phone first: inputs 44 px+ with a 16 px font, dialogs through `Sheet`, our own `Menu` instead
  of a native `<select>`. Labels and API error translations live in `lib/labels.ts`.

## Code style

Arrow functions only, single quotes, no empty `catch`. Comments explain why. Before finishing:
`npm run check` (format, types, lint, tests).
