import { exchangeRateService } from "@nfid/integration"

import { XdrUsd } from "frontend/integration/rosetta/rosetta_interface"

export async function mapToXdrUsd(response: Response): Promise<XdrUsd> {
  return response.json().then((data) => data as XdrUsd)
}

/**
 * ICP price in USD, rounded to 2 decimals. Never rejects: if the refresh fails,
 * returns the last loaded rate, or 0 if none was loaded.
 */
export async function getExchangeRate(): Promise<number> {
  try {
    await exchangeRateService.cacheUsdIcpRate()
  } catch (e) {
    console.error("getExchangeRate: failed to refresh the ICP rate", e)
  }

  return Number(exchangeRateService.getICP2USD().toFixed(2))
}
