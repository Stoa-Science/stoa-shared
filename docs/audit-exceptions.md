# Dependency Audit Exceptions

This file records every advisory currently listed under `audit.ignore` in `pnpm-workspace.yaml` for `stoa-shared`. Every exception must have a documented scope, a review date, and removal criteria enforced by `.github/workflows/ci.yml`.

## Active Exceptions

### `GHSA-fc5q-39xc-vjpf` (`picomatch` 4.0.7)

- **Scope:** Dev and build-time tooling only. `picomatch` 4.0.7 is pulled in transitively by `svelte-check` (`fdir` and `tinyglobby`) during local type checking and CI. It is never shipped in runtime exports of `@stoa/types`, `@stoa/ui`, `@stoa/fiat`, or `@stoa/porch-bridge`.
- **Review date:** `2027-01-24` (re-checked `2026-12-24`).
- **CI enforcement:** The `audit` job in `.github/workflows/ci.yml` fails automatically once UTC date passes `2027-01-24` if this ignore is still present.
- **How to remove:**
  1. Upgrade `svelte-check` (and transitive `tinyglobby` / `fdir`) once a patched `picomatch` release is adopted upstream.
  2. Remove `GHSA-fc5q-39xc-vjpf` from `audit.ignore` in `pnpm-workspace.yaml`.
  3. Remove the expiry check step in `.github/workflows/ci.yml` and update the Dependency exceptions section in `SECURITY.md`.
  4. Verify `pnpm audit --audit-level moderate` exits 0 with no ignored advisories.
