# Security

Report a vulnerability in private. Do not open a public GitHub issue for a security report, and do not include live keys or data from a real study.

## How to report

1. Open a draft advisory: <https://github.com/Stoa-Science/stoa-shared/security/advisories/new>
2. Describe the affected area, who can reach it, and a way to reproduce it.
3. If the page is unavailable, the repository owner still needs to turn on private vulnerability reporting under Settings, then Code security. Until that switch is on, contact a maintainer of the Stoa-Science organization directly. Do not send the report to a public channel.

We will acknowledge the report and work on a fix before any public disclosure.

## What to include

- The version, release tag, or commit you tested.
- Which package in this repository is affected (`@stoa/types`, `@stoa/ui`, `@stoa/fiat`, or `@stoa/porch-bridge`), and any consuming Stoa application if relevant.
- The impact: data exposure, signature or validation bypass, XSS or injection risk, or unsafe handling on a test network.

## Out of scope

- Mainnet deployment. `@stoa/fiat` refuses mainnet chain ids and live Stripe keys. Do not send a mainnet key.
- Issues that live only in another Stoa repository (`stoa-web`, `stoa-desktop`, `stoa-supabase`, or `stoa-contracts`). Report those through that repository's private security advisory page.

## Dependency exceptions

`pnpm audit` ignores one advisory, `GHSA-fc5q-39xc-vjpf` (`picomatch` 4.0.7), through 2027-01-24. It is a dev and build-time package only. The reason, the review date, and how to remove the ignore are in `docs/audit-exceptions.md`. The CI audit job fails after that date if the ignore is still present.

## Supported versions

Security fixes target the default branch. Release tags, once they exist, will be listed here.
