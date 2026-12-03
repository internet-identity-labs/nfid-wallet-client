import BigNumber from "bignumber.js"

import { exchangeRateService } from "@nfid/integration"

import { getExchangeRate } from "./get-exchange-rate"

jest.mock("@nfid/integration", () => ({
  exchangeRateService: {
    cacheUsdIcpRate: jest.fn(),
    getICP2USD: jest.fn(),
  },
}))

const cacheUsdIcpRate = jest.mocked(exchangeRateService.cacheUsdIcpRate)
const getICP2USD = jest.mocked(exchangeRateService.getICP2USD)

describe("getExchangeRate", () => {
  let rate: BigNumber

  beforeEach(() => {
    rate = new BigNumber(0)
    cacheUsdIcpRate.mockReset()
    getICP2USD.mockReset().mockImplementation(() => rate)
    jest.spyOn(console, "error").mockImplementation(() => undefined)
  })

  afterEach(() => {
    jest.restoreAllMocks()
  })

  it("should refresh the rate before reading it", async () => {
    cacheUsdIcpRate.mockImplementation(async () => {
      await Promise.resolve()
      rate = new BigNumber(12.5)
    })

    await expect(getExchangeRate()).resolves.toBe(12.5)
    expect(cacheUsdIcpRate).toHaveBeenCalledTimes(1)
  })

  it.each([
    ["4.56789", 4.57],
    ["4.561", 4.56],
  ])("should round %s to %s", async (loaded, expected) => {
    cacheUsdIcpRate.mockResolvedValue(undefined)
    rate = new BigNumber(loaded)

    await expect(getExchangeRate()).resolves.toBe(expected)
  })

  it("should return the last loaded rate when the refresh fails", async () => {
    cacheUsdIcpRate.mockRejectedValue(new Error("canister unavailable"))
    rate = new BigNumber(7.25)

    await expect(getExchangeRate()).resolves.toBe(7.25)
  })

  it("should return 0 when the refresh fails and no rate was loaded", async () => {
    cacheUsdIcpRate.mockRejectedValue(new Error("canister unavailable"))

    await expect(getExchangeRate()).resolves.toBe(0)
  })
})
