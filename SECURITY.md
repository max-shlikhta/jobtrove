# Security policy

## Reporting a vulnerability

Please do not open a public issue for a security problem. Report it privately through
[GitHub's private vulnerability reporting](https://github.com/max-shlikhta/jobtrove/security/advisories/new)
for this repository.

Include what you found, how to reproduce it and what an attacker could do with it. The
report stays private until a fix is released.

## Supported versions

Only the latest commit on `main` is supported. Self-hosted copies should be kept up to date with
it.

## Scope

Jobtrove keeps each user's data apart in one database, so anything that lets one account read or
change another account's data is in scope, as are authentication, sessions, the agent API, the
MCP server and its OAuth flow, and file uploads.
