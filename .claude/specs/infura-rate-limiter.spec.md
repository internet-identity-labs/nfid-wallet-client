# Spec: Infura request rate limiter

> Status: APPROVED (2026-12-01, incl. requirements 11–15)
> Shortcut: sc-19808
> Created: 2026-11-29

## Overview

Infura limits traffic per API key. Today every EVM service builds its own `InfuraProvider`, and
WalletConnect builds a fresh one per call, so one browser tab can burst far above the limit and get
`429` / `-32005` errors. Route the wallet's Infura traffic through one shared, client-side limiter
that caps a browser tab at **5 HTTP requests per second in total, across all chains**, and batch
JSON-RPC calls so fewer HTTP requests are needed. No user-facing change: under load, requests wait in
a queue instead of failing.

## Scope

- App/area: `apps/nfid-frontend/src/integration/ethereum/` (EVM chain services, `evm.service.ts`) and
  `apps/nfid-frontend/src/integration/walletconnect/walletconnect.service.ts`.
- Entry point: any code path that sends a JSON-RPC request through an in-scope Infura provider
  (balances, gas estimation, nonce, broadcast, `response.wait()` polling, Aave via
  `service["provider"]`).
- Exit state: same results as today; the tab never sends more than 5 HTTP requests to Infura in any
  1-second window through in-scope providers.

## Requirements

1. There is one rate limiter instance per browser tab (module-level singleton, in memory). No
   cross-tab coordination.
2. The limiter allows at most **5 HTTP requests in any sliding 1000 ms window**, counted across all
   chains together. A JSON-RPC batch sent as one HTTP request counts as 1.
3. Requests over the limit are queued and sent in FIFO order as soon as the window allows; they are
   never dropped and never rejected by the limiter itself. There is no priority (broadcasts wait like
   reads) and no extra queue timeout.
4. A single factory (e.g. `createInfuraProvider(chainId)`) is the only way in-scope code creates an
   Infura provider. It returns an ethers 6 `InfuraProvider` (same type as today) whose HTTP
   requests go through the shared limiter (via ethers `FetchRequest` hooks).
5. Providers from the factory keep ethers 6 JSON-RPC batching on with its defaults
   (`batchStallTime` 10 ms, `batchMaxCount` 100): `InfuraProvider` doesn't accept provider options.
   (Amended 2026-11-29, engineer-approved with the plan.)
6. Every `new InfuraProvider(...)` under `apps/nfid-frontend/src/integration/ethereum/` (all chain,
   ERC-20 and testnet services, and the `EVMService` base constructor) and in
   `walletconnect.service.ts` (nonce lookup and broadcast) is replaced by the factory.
7. Aave keeps using `service["provider"]` and so is limited without its own changes.
8. Retries by the existing `withRetry` (`integration/ethereum/utils.ts`) are unchanged; each retry
   passes through the limiter and counts toward the limit.
9. Public types stay compatible: fields typed `InfuraProvider` keep that type; no caller outside the
   files above has to change.
10. Unit tests cover: ≤5 requests per sliding second under a burst of N>5; FIFO order; queued
    requests eventually resolve; a failed request still frees its slot correctly; the factory
    returns providers that share one limiter across different chain IDs. Tests use fake timers and
    no real network.

### Amendment 2026-12-01: ICP rate without the `exchange-rate` lambda

Added to this branch at the engineer's request; independent of the Infura limiter.

11. `getExchangeRate()` (`integration/rosetta/get-exchange-rate.ts`) returns the ICP/USD rate from
    `exchangeRateService` (`cacheUsdIcpRate()`, then `getICP2USD()`), not from the lambda. It drops
    its `symbol` parameter: the only value ever passed is `"ICP"`.
12. The result is a `number` rounded to 2 decimals, as today.
13. `getExchangeRate()` never rejects. If the refresh fails, it returns the last rate loaded in this
    tab, or `0` if there is none (today: `0` on a lambda error). `getPublicProfile` still resolves.
14. `PriceService`, `wrappedTokenMap` (used only by it) and their test are removed, along with every
    tracked `AWS_EXCHANGE_RATE` reference (env files, webpack, Nx, Jest, types) and the
    `/exchange-rate` dev proxy. The `TokenPrice` type stays (used by the ERC-20 service).
15. Unit tests mock `exchangeRateService` (no network) and cover: refresh before read, rounding,
    failure with a previous rate, and failure without one.

## User Flow

1. User does anything that reads EVM state or sends an EVM tx (open wallet, view balances, send,
   Aave supply/withdraw, WalletConnect tx).
2. Requests are batched (≤10 calls per HTTP request) and passed to the limiter.
3. The limiter sends up to 5 HTTP requests per sliding second; the rest wait in FIFO order.
4. Results come back as before; under heavy load the UI is just slower to fill in.

## Data & State

- Fetch: Infura JSON-RPC through ethers 6 `InfuraProvider`.
- Mutations and side effects: none new (broadcasts go through the same limiter).
- New state: one in-memory limiter singleton (timestamps of recent sends + FIFO queue). No XState,
  Jotai or context.

## E2E expectations

None. No UI change, and request rate isn't reliably observable from WebdriverIO; covered by unit
tests (requirement 10) plus a manual check in the Network tab.

## Edge Cases

- Burst of many calls at app start (all chains' balances): batched, then queued; none fail because
  of the limiter.
- A request that errors or times out (ethers default timeout) still counts as sent at its start time;
  the queue moves on.
- `response.wait()` block polling goes through the limiter like any other request.
- Many providers for the same chain (WalletConnect per-call creation) all share the one limiter.

## Out of Scope

- `execute_candid` and the other lambda endpoints; switching off the `exchange-rate` lambda itself.
- Cross-tab / cross-window limiting.
- `bridge.service.ts` (its `JsonRpcProvider` and the Infura URLs passed to the external bridge
  library at `:93-105`): not limited.
- `features/walletconnect/coordinator.tsx:335` `InfuraProvider`: not limited.
- A server-side proxy or hiding `INFURA_API_KEY` from the bundle.
- Changes to `withRetry` or to Infura CSP entries in `webpack.config.js`.
