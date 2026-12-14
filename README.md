# Jobtrove

[![CI](https://github.com/max-shlikhta/jobtrove/actions/workflows/ci.yml/badge.svg)](https://github.com/max-shlikhta/jobtrove/actions/workflows/ci.yml)
[![CodeQL](https://github.com/max-shlikhta/jobtrove/actions/workflows/codeql.yml/badge.svg)](https://github.com/max-shlikhta/jobtrove/actions/workflows/codeql.yml)
[![License: AGPL-3.0](https://img.shields.io/badge/license-AGPL--3.0-blue.svg)](LICENSE)

A self-hosted job-search tracker: vacancies, interview stages, feedback and reminders in one
pipeline. It installs as an app (PWA), works on a phone and a computer, in light and dark, in
Ukrainian and English, and lets AI assistants work with your data through MCP.

![Pipeline](docs/screenshots/board.png)

<table>
  <tr>
    <td width="40%"><img src="docs/screenshots/overview.png" alt="Overview" /></td>
    <td width="40%"><img src="docs/screenshots/vacancy.png" alt="Vacancy in dark mode" /></td>
    <td width="20%"><img src="docs/screenshots/mobile-board.png" alt="Pipeline on a phone" /></td>
  </tr>
</table>

## Features

- **Pipeline.** Stages side by side on a computer (drag a card to move it), one stage at a time on
  a phone.
- **Vacancy.** Details, stack and requirements, salary, the next step with its date, a timeline
  (stage changes, interviews with a rating and what was asked, messages, test tasks), notes,
  contacts and files.
- **Overview.** Active processes, applications this week against a goal, conversion to
  interviews, response time, a 30-day funnel, what needs attention and what is coming.
- **Search.** Across vacancies, notes, contacts and the timeline, tolerant of the wrong
  keyboard layout.
- **Calendar.** Interviews, test tasks and next steps as an ICS feed for any calendar app.
- **Reminders in Telegram** through your own bot.
- **Accounts.** Email and password with optional two-factor authentication, or Google. Every
  user sees only their own data; isolation is enforced in the database schema.
- **AI integrations.** An MCP server (OAuth or a personal key), a REST API for agents with a
  public OpenAPI description, and an inbox folder that turns JSON files into vacancies.

## Stack

| Part     | Technology                                                           |
| -------- | -------------------------------------------------------------------- |
| API      | Node.js 24, Express 5, Sequelize 6, PostgreSQL 17, Zod 4             |
| Web      | Next.js 16, React 19, Tailwind CSS 4, next-intl                      |
| AI       | Model Context Protocol SDK (Streamable HTTP), OpenAPI 3              |
| Tests    | `node:test` integration tests against a real PostgreSQL database     |
| Delivery | Docker Compose; optional public address through Tailscale Funnel     |
| Tooling  | npm workspaces, TypeScript 6 (ESM), ESLint, Prettier, GitHub Actions |

## Run your own copy

New to the command line? Follow the [step-by-step guide](docs/getting-started.md)
([українською](docs/getting-started.uk.md)).

You need Docker. Get the code with `git clone` (or fork the repository first if you want to
change it), then:

```sh
cd jobtrove
cp .env.example .env                         # the database container
cp .env.production.example .env.production   # the app: set AUTH_SECRET (the command is in the file)
docker compose up -d                         # pulls the released image and starts it
```

Open http://localhost:38590 and create an account. Your data stays in a Docker volume on your
computer; migrations run on every start. A nightly `pg_dump` goes to `../jobtrove-backups` (set
`BACKUP_DIR` in `.env` to change it), two weeks are kept.

- **Update:** `docker compose pull && docker compose up -d`.
- **Stop:** `docker compose stop`.
- **Run your own changes:** `npm run prod:up` builds the image from this folder instead.
- **Only you should sign up:** set `SIGNUP=closed` in `.env.production` after creating your
  account; `npm run user:create` adds more.
- If you change `POSTGRES_PASSWORD` in `.env`, change it in `DATABASE_URL` in `.env.production`
  too.

### How it fits together

```mermaid
flowchart LR
  browser["Browser or installed app"] -->|"http://localhost:38590"| web
  agent["AI assistant (MCP)"] -->|"/api/v1/mcp"| web
  funnel["Tailscale Funnel (optional)"] -.->|"https://jobtrove.#60;tailnet#62;.ts.net"| web

  subgraph app["app container"]
    web["Next.js web app :38580"] -->|"/api/v1"| api["Express API :38581"]
  end

  api --> db[("PostgreSQL 17<br/>jobtrove database")]
  inbox[/"./inbox folder"/] -->|"JSON files"| api
  backup["backup container"] -->|"pg_dump every night"| dumps[/"../jobtrove-backups"/]
  db --- backup
```

- **app** serves the web app on port 38580 inside the container, published on your computer as
  `127.0.0.1:38590` (`APP_PORT` in `.env`). The browser talks only to the web app, which passes
  `/api/v1` to the API next to it, so there is one address and no CORS.
- **postgres** keeps everything in the `postgres_data` volume: the `jobtrove` database for this
  copy, plus `jobtrove_dev` and `jobtrove_test` for development. It listens on
  `127.0.0.1:55432` only.
- **backup** dumps the `jobtrove` database right after start and then every night.
- **tailscale** (only with `COMPOSE_PROFILES=prod,tailscale`) gives the app a public HTTPS address
  while it runs.

### Public address with Tailscale Funnel (optional)

To open your copy from a phone anywhere, without a server or a domain:

```sh
cp .env.tailscale.example .env.tailscale     # TS_AUTHKEY: an auth key, Ephemeral off
# in .env: COMPOSE_PROFILES=prod,tailscale
# in .env.production: APP_URL=https://jobtrove.<tailnet>.ts.net
docker compose up -d                         # the app and a Tailscale node named jobtrove
npm run prod:down                            # stop both: the address leaves the internet
```

The `tailscale` container serves the app at `https://jobtrove.<tailnet>.ts.net` only while it
runs. It keeps its identity in the `tailscale_state` volume, so the key is used once; turn off
key expiry for the machine in the Tailscale admin console.

### Troubleshooting

`docker compose logs app` shows why the app does not start.

| What you see                                          | What to do                                                                                                                               |
| ----------------------------------------------------- | ---------------------------------------------------------------------------------------------------------------------------------------- |
| `Replace the AUTH_SECRET placeholder` in the logs     | Put a random secret of 32+ characters into `AUTH_SECRET` in `.env.production` (the command is in the file), then `docker compose up -d`. |
| `port is already allocated`                           | Another program uses the port: set `APP_PORT` (the app) or `POSTGRES_PORT` (the database) in `.env` to a free one.                       |
| The page opens, but signing in or saving fails        | Open the app at exactly the `APP_URL` from `.env.production`. Add other addresses (a phone in your network) to `EXTRA_APP_URLS`.         |
| `password authentication failed` after editing `.env` | The database keeps the password it was created with. Put the old one back into `POSTGRES_PASSWORD` and `DATABASE_URL`.                   |
| `docker compose up` cannot pull the image             | Build it from the folder instead: `npm install && npm run prod:up`.                                                                      |
| No "Sign in with Google" button                       | Google sign-in is optional; set `GOOGLE_CLIENT_ID` and `GOOGLE_CLIENT_SECRET` (see below).                                               |
| The `tailscale` container waits for a login           | `TS_AUTHKEY` is missing in `.env.tailscale`, or remove `tailscale` from `COMPOSE_PROFILES` if you do not need a public address.          |

### Google sign-in (optional)

Create an OAuth client of type "Web application" in Google Cloud Console with the redirect URI
`<APP_URL>/api/v1/auth/google/callback` for every address that signs in, then set
`GOOGLE_CLIENT_ID` and `GOOGLE_CLIENT_SECRET` in `apps/api/.env` (development) or
`.env.production`. The button appears on the sign-in page by itself.

## Development

You need Node.js 24 (22.13+) and Docker.

```sh
cp .env.example .env                    # database container settings
cp apps/api/.env.example apps/api/.env  # then set AUTH_SECRET (the command is in the file)
npm install
npm run db:up                           # PostgreSQL in Docker, with jobtrove_dev and jobtrove_test
npm run dev                             # migrations, API and web app
```

Open http://localhost:38580 and create an account. The development copy has its own database
(`jobtrove_dev`) and runs next to the Docker one.

## AI and MCP

There are two ways in, both in the **AI integrations** section. Only a key's SHA-256 is stored.

- **MCP server** at `/api/v1/mcp` (Streamable HTTP, stateless). Clients that support OAuth
  (Claude, ChatGPT, Claude Code) sign in by themselves and get a connector key that does not
  expire; the person revokes it in the app. A personal key also works here, but gets no delete
  tools. A connector can do what the app does:
  read (`list_stages`, `search_vacancies`, `get_vacancy`, `get_overview`, `get_calendar`,
  `search_everything`, `get_profile`, `preview_link`), add (`add_vacancy_from_url`,
  `add_vacancy`, `add_note`, `add_contact`, `add_event`, `add_file`), change (`update_vacancy`,
  `move_vacancy`, `order_vacancies`, `update_note`, `update_contact`, `update_event`,
  `update_file`, `rename_stage`, `update_profile`) and delete (`delete_vacancy`, `delete_note`,
  `delete_contact`, `delete_event`, `delete_file`). A delete tool deletes nothing on its first
  call: it answers what would go and a signed confirmation, valid for 10 minutes, that the agent
  sends back only after the person has said yes. Passwords, two-factor, keys and Telegram stay
  in the app.
- **Agent API** at `/api/v1/agent` for any other agent, described by
  `/api/v1/agent/openapi.json` (request bodies are generated from the Zod schemas). It signs in
  only with a personal key (`ofl_…`), never with the browser session or a connector's key. It
  reads and changes everything the MCP server does, but **deletes nothing**: deleting is only
  for MCP, with the person's yes.
- **Personal keys are short-lived.** The person picks 30 minutes, 1, 3 or 8 hours (1 hour by
  default) when making one; at most 10 work at once. Every agent answer carries
  `X-Key-Expires-At` and `X-Key-Expires-In` (seconds), and `GET /me` gives `key.expiresAt` and
  `key.expiresInMinutes`, so the agent warns the person before the end. An ended key answers 401
  with `details: [{ path: "key", message: "expired" }]`; the agent then asks for a new key. Ended
  keys stay listed, marked, for a day and are then removed. The instruction copied for the agent
  (`agentPrompt.text` in `locales/<lang>.json`) says all this and includes the end time.
- **Inbox.** A JSON file dropped into `inbox/` becomes a vacancy within seconds; see
  [inbox/README.md](inbox/README.md).

## Commands

| Command                                                     | What it does                                        |
| ----------------------------------------------------------- | --------------------------------------------------- |
| `npm run dev`                                               | API and web app with auto-reload                    |
| `npm run check`                                             | Formatting, types, lint and the API tests           |
| `npm run build` then `npm start`                            | A production build without Docker                   |
| `npm run db:up` / `npm run db:down`                         | Start or stop PostgreSQL                            |
| `npm run db:migration:new -- <name>`                        | A new migration                                     |
| `npm run prod:up` / `prod:down` / `prod:logs`               | The Docker copy                                     |
| `JOBTROVE_PASSWORD=… npm run user:create -- <email> [name]` | An account when sign-up is closed (`SIGNUP=closed`) |

## Project layout

```
apps/api/src
  modules/<name>/   model, schema (Zod), service, controller, routes
  database/         Sequelize models and migrations (raw SQL for composite keys)
  shared/           errors, request parsing, cookies, security
apps/web/src
  app/              pages: (app)/ for signed-in ones, login, register
  components/       shell, cards, forms, UI kit (no component library)
  lib/              API client, types mirroring the API, formatting, theme, PWA
locales/            uk and en texts
inbox/              vacancy files waiting to be imported (kept out of git)
```

Every table a user owns has `user_id NOT NULL` and `UNIQUE (user_id, id)`; children point at
their parent with a composite foreign key, so data cannot cross accounts. Every service reads by
user, and every user-owned entity has a test that another account can neither see nor change it.

## Contributing

See [CONTRIBUTING.md](CONTRIBUTING.md).

## License

[GNU Affero General Public License v3.0](LICENSE). If you run a modified Jobtrove as a network
service, you must offer its source code to its users.
