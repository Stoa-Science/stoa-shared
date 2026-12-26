# Contributing to Stoa

Stoa is the open porch for public science. The code is licensed under the GNU Affero General Public License, version 3 or any later version (`AGPL-3.0-or-later`). The full text is `LICENSE`.

## What we welcome

Fixes, tests, documentation, and features that help researchers publish, review, and fund work in public. Use broad language: researchers, field studies, computational models, clinical trials, and grassroots discovery.

## Setup

- Node.js 22 or newer, and pnpm (the version in `package.json`). Do not use npm or yarn to install dependencies.

```sh
pnpm install
```

This repository does not require `.env` files to run checks or unit tests. Never commit `.env` files or real secrets.

## Checks

```sh
pnpm check
pnpm lint
pnpm test
```

Fiat and paymaster helpers stay in test mode and on Base Sepolia. Do not deploy to mainnet, and do not put a mainnet key, live Stripe key, or real secret in the repo.

## Commits

Use a conventional commit subject: `feat:`, `fix:`, `docs:`, `test:`, `refactor:`, or `chore:`.

Keep pull requests focused. Do not commit `.env` files, service role keys, ORCID or OSF client secrets, Stripe keys, or deployer keys.

## Security

Report vulnerabilities in private. See `SECURITY.md`. Do not open a public issue for a security bug.
