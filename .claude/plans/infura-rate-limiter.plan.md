# Plan: Infura request rate limiter

> Status: PR OPEN — branch feature/sc-19808-implement-infura-request-proxy-middleware (manual check, /verify and /document skipped at the engineer's request)
> Spec: .claude/specs/infura-rate-limiter.spec.md
> Shortcut: sc-19808
> Created: 2026-11-29
> Branch: `feature/sc-19808-implement-infura-request-proxy-middleware`

## Goal

Cap each browser tab at 5 HTTP requests per sliding second to Infura, across all chains, by routing
every in-scope `InfuraProvider` through one shared in-memory limiter (see the spec). Done with a
small `InfuraProvider` subclass plus a factory, so field types and callers (incl. Aave) stay as they
are.

## Findings

| Topic                                                  | Evidence                                                                                                                               | Consequence                                                                                                                                                                          |
| ------------------------------------------------------ | -------------------------------------------------------------------------------------------------------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------ |
| ethers version                                         | `node_modules/ethers/package.json` → `6.17.0`                                                                                          | ethers 6 APIs below apply                                                                                                                                                            |
| `InfuraProvider` ctor fixes provider options           | `ethers/lib.esm/providers/provider-infura.js:157` → `super(request, network, { staticNetwork: network })`                              | Batching options can't be passed; ethers defaults apply: `batchStallTime: 10`, `batchMaxCount: 100` (`provider-jsonrpc.js:61-63`). Batching is **already on** today. See Decision 1. |
| Static network                                         | same line                                                                                                                              | No `eth_chainId` probe on start; nothing extra to limit                                                                                                                              |
| Every HTTP send goes through `FetchRequest.getUrlFunc` | `ethers/lib.esm/utils/fetch.js:458` `await this.getUrlFunc(req, signal)`; setter at `:383`; `clone()` keeps it (`:579`)                | Wrapping `getUrlFunc` counts every real HTTP attempt, **including ethers' own internal 429 retries** (`fetch.js:470-474`), which a `_send` wrapper would miss                        |
| Per-request connection                                 | `provider-jsonrpc.js:895-896` `_getConnection() { return this.#connect.clone() }`, used by `_send` at `:907`                           | Override `_getConnection()` in a subclass to set the wrapped `getUrlFunc` on each clone                                                                                              |
| Polling (`response.wait()`)                            | `JsonRpcApiPollingProvider` → `_send`                                                                                                  | Polling is limited too, as the spec requires                                                                                                                                         |
| In-scope `new InfuraProvider`                          | `grep -rn "new InfuraProvider" apps/nfid-frontend/src` → 20 chain services + `evm.service.ts:195` + `walletconnect.service.ts:638,707` | All listed in the file table                                                                                                                                                         |
| Out of scope (spec)                                    | `features/walletconnect/coordinator.tsx:335`, `ethereum/bridge/bridge.service.ts:93-105,250-259`                                       | Not touched                                                                                                                                                                          |
| Aave                                                   | `aave.service.ts` uses `service["provider"]`, typed `InfuraProvider` (`:805,:838`)                                                     | Limited automatically; the subclass is an `InfuraProvider`, so no change                                                                                                             |
| Field types                                            | `erc20-abstract.service.ts:76` `protected abstract provider: InfuraProvider`; `evm.service.ts:188`                                     | Subclass keeps them valid; those type declarations aren't changed                                                                                                                    |
| `withRetry`                                            | `integration/ethereum/utils.ts:1-20`                                                                                                   | Unchanged; its retries call the provider again → go through the limiter                                                                                                              |
| `INFURA_API_KEY`                                       | global, `types/env/index.d.ts:67`, `config/webpack-env.js:134`, `config/jest-globals.cjs:83` (`""` in Jest)                            | Factory reads the global; tests never hit the network                                                                                                                                |
| Existing tests                                         | `ethereum/erc20.spec.ts`, `ethereum/eth/ethereum.spec.ts`, `ft/test/ft.spec.ts` construct services but don't mock `InfuraProvider`     | Must still pass (compare with a `main` baseline by test name)                                                                                                                        |
| Docs                                                   | `grep -rni infura README.md apps/nfid-frontend/README.md docs` → nothing                                                               | No README to update                                                                                                                                                                  |

### Phase 4 findings (`exchange-rate` lambda)

| Topic                 | Evidence                                                                                                              | Consequence                                                                         |
| --------------------- | --------------------------------------------------------------------------------------------------------------------- | ----------------------------------------------------------------------------------- |
| Only lambda call      | `packages/integration/src/lib/asset/asset-util.ts:36`                                                                 | Reached only through `getExchangeRate("ICP")`                                       |
| Callers               | `use-icp-exchange-rate.ts:8`, `choose-account/services.ts:23`                                                         | Both pass `"ICP"`, so the parameter can go                                          |
| Replacement           | `exchange/exchange-rate.ts:32,40`, exported from `@nfid/integration`; `App.tsx:133` refreshes it with a 60 s interval | No new canister code                                                                |
| Error behaviour       | `fetchPrices` catches and returns `[]` → price `0`; `cacheUsdIcpRate()` rejects and leaves the stored rate as is      | Catch in `getExchangeRate`                                                          |
| Dead after the change | `git grep`: `PriceService`, `wrappedTokenMap` have no other users; `asset/index.ts` doesn't export them               | Delete. `TokenPrice` is used by `erc20-abstract.service.ts:19`, so it stays         |
| Variable              | `git grep AWS_EXCHANGE_RATE`                                                                                          | All tracked references are in the table; the git-ignored `.env.local` isn't touched |
| Docs                  | `git grep` over `*.md` outside `.claude`                                                                              | No README to update                                                                 |

## Modified / New Files

| File                                                                                            | Phase | Change                                                                                                                                                            |
| ----------------------------------------------------------------------------------------------- | ----- | ----------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `apps/nfid-frontend/src/integration/ethereum/infura/rate-limiter.ts`                            | 1     | New: `SlidingWindowRateLimiter` (`limit`, `windowMs`, FIFO queue, `schedule(fn)`)                                                                                 |
| `apps/nfid-frontend/src/integration/ethereum/infura/rate-limiter.spec.ts`                       | 1     | New: unit tests with Jest fake timers                                                                                                                             |
| `apps/nfid-frontend/src/integration/ethereum/infura/infura-provider.ts`                         | 2     | New: shared `infuraRateLimiter` (5 / 1000 ms), `RateLimitedInfuraProvider extends InfuraProvider` (overrides `_getConnection()`), `createInfuraProvider(chainId)` |
| `apps/nfid-frontend/src/integration/ethereum/infura/infura-provider.spec.ts`                    | 2     | New: provider routes HTTP through the shared limiter; different chains share it; network mocked                                                                   |
| `apps/nfid-frontend/src/integration/ethereum/evm.service.ts`                                    | 3     | Base ctor uses `createInfuraProvider(ChainId.ETH)`                                                                                                                |
| `apps/nfid-frontend/src/integration/ethereum/eth/ethereum.service.ts`                           | 3     | Use factory                                                                                                                                                       |
| `apps/nfid-frontend/src/integration/ethereum/eth/eth-erc20.service.ts`                          | 3     | Use factory                                                                                                                                                       |
| `apps/nfid-frontend/src/integration/ethereum/eth/testnetwork/eth-sepolia.service.ts`            | 3     | Use factory                                                                                                                                                       |
| `apps/nfid-frontend/src/integration/ethereum/eth/testnetwork/eth-sepolia-erc20.service.ts`      | 3     | Use factory                                                                                                                                                       |
| `apps/nfid-frontend/src/integration/ethereum/polygon/polygon.service.ts`                        | 3     | Use factory                                                                                                                                                       |
| `apps/nfid-frontend/src/integration/ethereum/polygon/pol-erc20.service.ts`                      | 3     | Use factory                                                                                                                                                       |
| `apps/nfid-frontend/src/integration/ethereum/polygon/testnetwork/pol-amoy.service.ts`           | 3     | Use factory                                                                                                                                                       |
| `apps/nfid-frontend/src/integration/ethereum/polygon/testnetwork/pol-amoy-erc20.service.ts`     | 3     | Use factory                                                                                                                                                       |
| `apps/nfid-frontend/src/integration/ethereum/arbitrum/arbitrum.service.ts`                      | 3     | Use factory                                                                                                                                                       |
| `apps/nfid-frontend/src/integration/ethereum/arbitrum/arbitrum-erc20.service.ts`                | 3     | Use factory                                                                                                                                                       |
| `apps/nfid-frontend/src/integration/ethereum/arbitrum/testnetwork/arb-sepolia.service.ts`       | 3     | Use factory                                                                                                                                                       |
| `apps/nfid-frontend/src/integration/ethereum/arbitrum/testnetwork/arb-sepolia-erc20.service.ts` | 3     | Use factory                                                                                                                                                       |
| `apps/nfid-frontend/src/integration/ethereum/base/base.service.ts`                              | 3     | Use factory                                                                                                                                                       |
| `apps/nfid-frontend/src/integration/ethereum/base/base-erc20.service.ts`                        | 3     | Use factory                                                                                                                                                       |
| `apps/nfid-frontend/src/integration/ethereum/base/testnetwork/base-sepolia.service.ts`          | 3     | Use factory                                                                                                                                                       |
| `apps/nfid-frontend/src/integration/ethereum/base/testnetwork/base-sepolia-erc20.service.ts`    | 3     | Use factory                                                                                                                                                       |
| `apps/nfid-frontend/src/integration/ethereum/bnb/bnb.service.ts`                                | 3     | Use factory                                                                                                                                                       |
| `apps/nfid-frontend/src/integration/ethereum/bnb/bnb-erc20.service.ts`                          | 3     | Use factory                                                                                                                                                       |
| `apps/nfid-frontend/src/integration/ethereum/bnb/testnetwork/bnb-testnet.service.ts`            | 3     | Use factory                                                                                                                                                       |
| `apps/nfid-frontend/src/integration/ethereum/bnb/testnetwork/bnb-testnet-erc20.service.ts`      | 3     | Use factory                                                                                                                                                       |
| `apps/nfid-frontend/src/integration/walletconnect/walletconnect.service.ts`                     | 3     | Nonce lookup (`:638`) and broadcast (`:707`) use factory                                                                                                          |
| `apps/nfid-frontend/src/integration/rosetta/get-exchange-rate.ts`                               | 4     | Use `exchangeRateService`; drop `symbol`; never reject                                                                                                            |
| `apps/nfid-frontend/src/integration/rosetta/get-exchange-rate.spec.ts`                          | 4     | Replace the live-network test with mocked ones                                                                                                                    |
| `apps/nfid-frontend/src/features/fungible-token/icp/hooks/use-icp-exchange-rate.ts`             | 4     | Call without `"ICP"`                                                                                                                                              |
| `apps/nfid-frontend/src/features/authentication/3rd-party/choose-account/services.ts`           | 4     | Call without `"ICP"`                                                                                                                                              |
| `packages/integration/src/lib/asset/asset-util.ts`                                              | 4     | Delete (`PriceService`)                                                                                                                                           |
| `packages/integration/src/lib/asset/asset.spec.ts`                                              | 4     | Delete (tests only `PriceService`)                                                                                                                                |
| `packages/integration/src/lib/asset/wrapped-token-map.ts`                                       | 4     | Delete (used only by `PriceService`)                                                                                                                              |
| `apps/nfid-frontend/webpack.config.js`                                                          | 4     | Remove the `/exchange-rate` dev proxy                                                                                                                             |
| `config/webpack-env.js`                                                                         | 4     | Remove `AWS_EXCHANGE_RATE`                                                                                                                                        |
| `config/webpack-env.ts`                                                                         | 4     | Remove `AWS_EXCHANGE_RATE`                                                                                                                                        |
| `config/jest-globals.js`                                                                        | 4     | Remove `AWS_EXCHANGE_RATE`                                                                                                                                        |
| `config/jest-globals.cjs`                                                                       | 4     | Remove `AWS_EXCHANGE_RATE`                                                                                                                                        |
| `types/env/index.d.ts`                                                                          | 4     | Remove `AWS_EXCHANGE_RATE`                                                                                                                                        |
| `nx.json`                                                                                       | 4     | Remove `AWS_EXCHANGE_RATE`                                                                                                                                        |
| `.env.dev`                                                                                      | 4     | Remove `AWS_EXCHANGE_RATE`                                                                                                                                        |
| `.env.stage`                                                                                    | 4     | Remove `AWS_EXCHANGE_RATE`                                                                                                                                        |
| `.env.ic`                                                                                       | 4     | Remove `AWS_EXCHANGE_RATE`                                                                                                                                        |
| `.env.test`                                                                                     | 4     | Remove `AWS_EXCHANGE_RATE`                                                                                                                                        |
| `.env.local.template`                                                                           | 4     | Remove `AWS_EXCHANGE_RATE`                                                                                                                                        |

## E2E scope

- **None:** no user-visible behaviour change and request rate isn't observable from WebdriverIO
  (spec, "E2E expectations"). Existing EVM/WalletConnect scenarios run in CI as usual.
  Phase 4 only changes where the ICP rate comes from; unit tests cover it.

## Implementation Checklist

### Phase 1 — Sliding-window limiter

- [x] `SlidingWindowRateLimiter` with `schedule<T>(fn: () => Promise<T>): Promise<T>`: keeps start
      timestamps of the last `limit` sends; starts `fn` when fewer than `limit` started in the last
      `windowMs`, else queues FIFO and arms one `setTimeout` for the earliest free slot. A rejected
      `fn` propagates its error; its slot stays counted (it was sent). (`apps/nfid-frontend/src/integration/ethereum/infura/rate-limiter.ts`)
- [x] Unit tests (fake timers): burst of 12 → 5 start at t=0, 5 at t=1000, 2 at t=2000; never >5 in
      any 1000 ms window; FIFO order; rejection propagates and queue keeps draining; results
      resolve to `fn`'s value. (`apps/nfid-frontend/src/integration/ethereum/infura/rate-limiter.spec.ts`)
- [x] Phase check: `yarn nx lint nfid-wallet-client`,
      `npx tsc --noEmit -p apps/nfid-frontend/tsconfig.app.json`, `… -p apps/nfid-frontend/tsconfig.spec.json`,
      `yarn nx test nfid-wallet-client --testPathPatterns=infura/rate-limiter`

### Phase 2 — Rate-limited provider and factory

- [x] `export const infuraRateLimiter = new SlidingWindowRateLimiter(5, 1000)` (module singleton).
- [x] `class RateLimitedInfuraProvider extends InfuraProvider` overriding `_getConnection()`: take
      `super._getConnection()`, capture its `getUrlFunc`, set
      `getUrlFunc = (req, signal) => infuraRateLimiter.schedule(() => base(req, signal))`.
- [x] `export function createInfuraProvider(chainId: Networkish | bigint | number): InfuraProvider`
      → `new RateLimitedInfuraProvider(chainId, INFURA_API_KEY)`.
      (`apps/nfid-frontend/src/integration/ethereum/infura/infura-provider.ts`)
- [x] Unit tests: mock HTTP via `FetchRequest.registerGetUrl` (restored after each test), no real
      network; two providers for different chains fire 12 `send()` calls with batching defeated
      (distinct ticks) → ≤5 HTTP calls per 1000 ms; provider is `instanceof InfuraProvider`.
      (`apps/nfid-frontend/src/integration/ethereum/infura/infura-provider.spec.ts`)
- [x] Phase check: lint, both `tsc` configs, `yarn nx test nfid-wallet-client --testPathPatterns=infura/`

### Phase 3 — Switch call sites to the factory

- [x] Replace each `new InfuraProvider(<chain>, INFURA_API_KEY)` with `createInfuraProvider(<chain>)`
      in the 21 `integration/ethereum/**` files of the table; drop now-unused `InfuraProvider`
      value imports but keep the type import where the field is typed `InfuraProvider`.
- [x] Same in `walletconnect.service.ts` (`:638`, `:707`).
- [x] Check: `grep -rn "new InfuraProvider" apps/nfid-frontend/src` → only
      `infura/infura-provider.ts` and the out-of-scope `features/walletconnect/coordinator.tsx`.
- [x] Phase check: lint, both `tsc` configs, `yarn nx test nfid-wallet-client --testPathPatterns=integration/ethereum`
      and `--testPathPatterns=walletconnect` (compare with `main` baseline by test name; some suites
      need network/`LAMBDA_IDENTITY`), `yarn nx build nfid-wallet-client`.
- [ ] Manual: `yarn nx serve nfid-wallet-client`, open wallet with EVM tokens, DevTools Network
      filtered on `infura.io` → no more than 5 requests in any second; balances still load.

### Phase 4 — ICP rate without the `exchange-rate` lambda

- [x] Unit tests with `exchangeRateService` mocked: refresh happens before the read; rounds to 2
      decimals; refresh fails → last rate; refresh fails with no rate → `0`.
      (`apps/nfid-frontend/src/integration/rosetta/get-exchange-rate.spec.ts`)
- [x] `getExchangeRate()` uses `exchangeRateService`; update both callers.
- [x] Delete `asset-util.ts`, `asset.spec.ts` and `wrapped-token-map.ts`.
- [x] Remove `AWS_EXCHANGE_RATE` and the `/exchange-rate` proxy from the files in the table.
- [x] Check: `git grep -nE "AWS_EXCHANGE_RATE|PriceService\b|wrappedTokenMap" -- . ':!.claude'` →
      only the unrelated NFT `*FloorPriceService` names.
- [x] Phase check: lint `nfid-wallet-client` and `integration`, both `tsc` configs,
      `yarn nx test nfid-wallet-client --testPathPatterns=get-exchange-rate`,
      `yarn nx build nfid-wallet-client`.

## Decisions

| Question                                            | Decision                                                                                                                | Why                                                                                                                                                                                                                                                                                                                 |
| --------------------------------------------------- | ----------------------------------------------------------------------------------------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| 1. Batch size (spec req. 5 says `batchMaxCount` 10) | Keep ethers defaults (`batchStallTime` 10 ms, `batchMaxCount` 100); spec req. 5 amended (engineer approved 2026-11-29). | `InfuraProvider`'s ctor doesn't accept options and `#options` is private, so 10 is only reachable by dropping the `InfuraProvider` type (build a `JsonRpcProvider` from `InfuraProvider.getRequest`) — that breaks spec req. 4/9 and Aave/ERC-20 field types. Batching is already active today with these defaults. |
| Where to hook the limiter                           | Wrap `FetchRequest.getUrlFunc` in `_getConnection()`                                                                    | Counts each real HTTP attempt incl. ethers' internal 429 retries; `_send` would miss them                                                                                                                                                                                                                           |
| Algorithm                                           | Sliding window of start timestamps                                                                                      | Matches "≤5 in any 1000 ms window" exactly; token bucket allows edge bursts                                                                                                                                                                                                                                         |
| Location                                            | `apps/nfid-frontend/src/integration/ethereum/infura/`                                                                   | All callers live in this app; no other package needs it                                                                                                                                                                                                                                                             |
| Global `FetchRequest.registerGetUrl` instead        | Rejected                                                                                                                | Would also throttle non-Infura ethers traffic (bridge, other RPCs)                                                                                                                                                                                                                                                  |
| Phase 4: rate when the refresh fails                | Last rate loaded in this tab, else `0`                                                                                  | The rest of the app already shows `getICP2USD()`; `0` would hide a known rate                                                                                                                                                                                                                                       |
| Phase 4: same plan, not a second one                | Extend this plan                                                                                                        | Engineer wants one branch; `/implement` refuses files outside its plan, so two plans would block each other                                                                                                                                                                                                         |

## Risks

| Risk                                                                    | Mitigation                                                                        |
| ----------------------------------------------------------------------- | --------------------------------------------------------------------------------- |
| `_getConnection()` is a protected/internal-ish ethers API               | Pinned by `ethers@6.17.0`; unit test in Phase 2 fails if a future bump changes it |
| Startup feels slower (many chains × balances)                           | Batching keeps HTTP count low; manual check in Phase 3; follow-up if needed       |
| `response.wait()` polling consumes budget during a send                 | Polling interval is 4 s per provider; acceptable within 5 req/s                   |
| Phase 4: the rate differs slightly from the lambda's (different source) | Same source as the NFT and SDK transfer USD values in the app                     |
| Out-of-scope `coordinator.tsx` and bridge still bypass the limit        | Documented in spec Out of Scope; follow-up                                        |

## Follow-ups (not in this plan)

- Route `features/walletconnect/coordinator.tsx:335` and `bridge.service.ts` through the factory.
- Cross-tab limiting, if per-tab proves insufficient.
- Switch off the `exchange-rate` lambda after checking its traffic (cached frontends may still call it).
- `execute_candid`: check its traffic, then remove or migrate `ic_canisterCall`.

## Verify findings

<!-- Written by /verify. /implement fixes open findings before any new phase. -->

None yet.

## Docs sync

<!-- Written by /document. -->

Not run yet.

## Deviations

<!-- Anything that differs from the approved plan. An out-of-plan file sets Status back to DRAFT. -->

- **2026-12-01, Phase 4 added (engineer approved 2026-12-01).** What: get the ICP rate from
  `exchangeRateService` instead of the `exchange-rate` lambda. Why: the engineer asked for it in
  this branch. Files: all Phase 4 rows in the table. Spec: requirements 11–15.
- **2026-12-01, steps skipped.** The engineer asked to open the PR right away. Not done: the Phase 3
  manual Network-tab check (box left open), `/implement-e2e` (scope is None), `/verify` and
  `/document`.
