import {
  FetchRequest,
  GetUrlResponse,
  InfuraProvider,
  toUtf8Bytes,
  toUtf8String,
} from "ethers"

import {
  INFURA_RATE_WINDOW_MS,
  RateLimitedInfuraProvider,
  createInfuraProvider,
  infuraRateLimiter,
} from "./infura-provider"

type JsonRpcRequest = { id: number; method: string }

describe("createInfuraProvider", () => {
  const httpCalls: Array<{ at: number; url: string }> = []

  const fakeGetUrl = async (req: FetchRequest): Promise<GetUrlResponse> => {
    httpCalls.push({ at: Date.now(), url: req.url })
    const body = JSON.parse(toUtf8String(req.body ?? new Uint8Array()))
    const requests: JsonRpcRequest[] = Array.isArray(body) ? body : [body]
    const responses = requests.map(({ id }) => ({
      jsonrpc: "2.0",
      id,
      result: "0x1",
    }))
    return {
      statusCode: 200,
      statusMessage: "OK",
      headers: { "content-type": "application/json" },
      body: toUtf8Bytes(JSON.stringify(responses)),
    }
  }

  // The limiter is a module singleton: keep one fake clock for the whole suite
  // so its timestamps stay comparable between tests.
  beforeAll(() => {
    jest.useFakeTimers({ now: 0 })
    FetchRequest.registerGetUrl(fakeGetUrl)
  })

  afterAll(() => {
    FetchRequest.registerGetUrl(FetchRequest.createGetUrlFunc())
    jest.useRealTimers()
  })

  beforeEach(() => {
    httpCalls.length = 0
  })

  afterEach(async () => {
    // Let the shared limiter's window empty before the next test.
    await jest.advanceTimersByTimeAsync(INFURA_RATE_WINDOW_MS * 10)
  })

  it("should return a rate-limited InfuraProvider", () => {
    const provider = createInfuraProvider(1)

    expect(provider).toBeInstanceOf(InfuraProvider)
    expect(provider).toBeInstanceOf(RateLimitedInfuraProvider)
  })

  it("should send each HTTP request through the shared limiter", async () => {
    const schedule = jest.spyOn(infuraRateLimiter, "schedule")
    const provider = createInfuraProvider(1)

    await expect(
      provider._send({
        id: 1,
        jsonrpc: "2.0",
        method: "eth_blockNumber",
        params: [],
      }),
    ).resolves.toEqual([{ jsonrpc: "2.0", id: 1, result: "0x1" }])

    expect(schedule).toHaveBeenCalledTimes(1)
    expect(httpCalls).toHaveLength(1)
    schedule.mockRestore()
  })

  it("should cap HTTP requests at 5 per second across chains", async () => {
    const providers = [createInfuraProvider(1), createInfuraProvider(137)]

    const results = Array.from({ length: 12 }, (_, i) =>
      providers[i % 2]._send({
        id: i,
        jsonrpc: "2.0",
        method: "eth_blockNumber",
        params: [],
      }),
    )

    await jest.advanceTimersByTimeAsync(0)
    expect(httpCalls).toHaveLength(5)

    await jest.advanceTimersByTimeAsync(INFURA_RATE_WINDOW_MS)
    expect(httpCalls).toHaveLength(10)

    await jest.advanceTimersByTimeAsync(INFURA_RATE_WINDOW_MS)
    expect(httpCalls).toHaveLength(12)
    await Promise.all(results)

    const hosts = new Set(httpCalls.map(({ url }) => new URL(url).host))
    expect(hosts).toEqual(
      new Set(["mainnet.infura.io", "polygon-mainnet.infura.io"]),
    )
    for (const { at } of httpCalls) {
      const inWindow = httpCalls.filter(
        (call) => call.at >= at && call.at < at + INFURA_RATE_WINDOW_MS,
      )
      expect(inWindow.length).toBeLessThanOrEqual(5)
    }
  })
})
