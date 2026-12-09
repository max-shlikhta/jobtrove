# Contributing

Thanks for your interest in Jobtrove. Bug reports, ideas and pull requests are welcome.

## Before you start

- For anything larger than a small fix, open an issue first so we can agree on the approach.
- Security problems: please do not open a public issue. Use GitHub's private vulnerability
  reporting on this repository instead (see [SECURITY.md](SECURITY.md)).

## Setting up

Follow the development setup in the [README](README.md#development). `npm run check` must pass before a pull
request: it runs Prettier, the TypeScript compiler, ESLint and the API's integration tests
against the `jobtrove_test` database that `npm run db:up` creates.

## Branches and commits

- `main` holds released code; `develop` is where work is integrated.
- Branch from `develop` (`feat/<short-name>` or `fix/<short-name>`) and open the pull request
  into `develop`. `develop` is merged into `main` for a release.
- Keep commits focused, with a one-line message in the imperative mood
  (`Add calendar feed for next steps`).
- One topic per pull request; describe what changes for the user and how you checked it.

## Code conventions

- TypeScript everywhere, ESM with `.js` in relative imports, arrow functions, single quotes.
- Types, interfaces and enums live in dedicated `*.types.ts` files.
- Comments explain why, not what.
- **API.** A module lives in `apps/api/src/modules/<name>/`. Services throw `AppError`; only the
  error handler maps errors to HTTP statuses. Request schemas are `z.strictObject`. Every read of
  user data filters by `userId`; another user's record answers 404. A new user-owned entity gets
  a test that another account can neither see nor change it.
- **Database.** Schema changes only through a new migration (`npm run db:migration:new -- <name>`);
  never edit one that has been applied. `snake_case` columns, UUID keys, `timestamptz`.
- **Web.** Every colour is a role in `apps/web/src/app/globals.css` (light and dark). Phone
  first: inputs are at least 44 px tall with a 16 px font. No component or icon libraries.
- **Texts.** Every user-facing string lives in `locales/uk.json` and `locales/en.json`.

## License

By contributing, you agree that your contributions are licensed under the
[AGPL-3.0](LICENSE).
