# Stoa shared packages

Shared TypeScript packages for [Stoa](https://stoa.science), the open porch for public science.

License: GNU AGPLv3 or later. See `LICENSE`.

## Packages

- `packages/types`: shared public data shapes
- `packages/ui`: shared Svelte porch UI
- `packages/fiat`: split math, onramp, paymaster client, and Stripe webhook helpers
- `packages/porch-bridge`: signing, OSF, and activity mail helpers

Other Stoa repositories depend on these packages through git dependencies pinned to the `v0.1.0` tag, for example `github:Stoa-Science/stoa-shared#v0.1.0&path:/packages/types`.

## Checks

```sh
pnpm install
pnpm check
pnpm lint
pnpm --filter @stoa/porch-bridge test
```

## Security

Report vulnerabilities in private. See `SECURITY.md`.
