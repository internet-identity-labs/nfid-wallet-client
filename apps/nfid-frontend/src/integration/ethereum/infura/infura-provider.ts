import { FetchRequest, InfuraProvider, Networkish } from "ethers"

import { SlidingWindowRateLimiter } from "./rate-limiter"

export const INFURA_MAX_REQUESTS_PER_WINDOW = 5
export const INFURA_RATE_WINDOW_MS = 1000

/**
 * One limiter per browser tab, shared by every provider from
 * `createInfuraProvider`, whatever the chain: the Infura limit is per API key.
 */
export const infuraRateLimiter = new SlidingWindowRateLimiter(
  INFURA_MAX_REQUESTS_PER_WINDOW,
  INFURA_RATE_WINDOW_MS,
)

/**
 * `InfuraProvider` whose every HTTP attempt (including ethers' own 429
 * retries) waits for a slot in `infuraRateLimiter`. JSON-RPC batching keeps
 * the ethers defaults, so one batch is one HTTP request.
 */
export class RateLimitedInfuraProvider extends InfuraProvider {
  override _getConnection(): FetchRequest {
    const request = super._getConnection()
    const getUrl = request.getUrlFunc
    request.getUrlFunc = (req, signal) =>
      infuraRateLimiter.schedule(() => getUrl(req, signal))
    return request
  }
}

export function createInfuraProvider(network: Networkish): InfuraProvider {
  return new RateLimitedInfuraProvider(network, INFURA_API_KEY)
}
