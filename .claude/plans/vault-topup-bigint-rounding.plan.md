# Plan: Vault top-up BigInt rounding error

> Status: IN PROGRESS
> Branch: `bugfixing-4`
> Created: 2026-12-29

## Modified Files

| File                                                                 | Change                                                                           |
| -------------------------------------------------------------------- | -------------------------------------------------------------------------------- |
| `apps/nfid-frontend/src/features/vaults/advanced-controls/index.tsx` | Wrap amount calculation in `Math.round` to prevent non-integer BigInt conversion |

## Implementation Checklist

- [ ] In `topUp` callback, change `BigInt(Number(amount) * 10 ** ICP_DECIMALS)` to `BigInt(Math.round(Number(amount) * 10 ** ICP_DECIMALS))`
