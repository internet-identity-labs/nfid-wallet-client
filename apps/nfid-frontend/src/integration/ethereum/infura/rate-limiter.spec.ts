import { SlidingWindowRateLimiter } from "./rate-limiter"

describe("SlidingWindowRateLimiter", () => {
  beforeEach(() => {
    jest.useFakeTimers({ now: 0 })
  })

  afterEach(() => {
    jest.useRealTimers()
  })

  const flush = () => jest.advanceTimersByTimeAsync(0)

  describe("constructor", () => {
    it.each([0, -1, 1.5, Number.NaN])("should reject limit %p", (limit) => {
      expect(() => new SlidingWindowRateLimiter(limit, 1000)).toThrow(
        "Rate limit must be a positive integer",
      )
    })

    it.each([0, -1, Number.NaN])("should reject window %p", (windowMs) => {
      expect(() => new SlidingWindowRateLimiter(5, windowMs)).toThrow(
        "Rate window must be positive",
      )
    })
  })

  describe("schedule", () => {
    it("should start at most `limit` tasks per window under a burst", async () => {
      const limiter = new SlidingWindowRateLimiter(5, 1000)
      const starts: number[] = []

      const results = Array.from({ length: 12 }, (_, i) =>
        limiter.schedule(async () => {
          starts.push(Date.now())
          return i
        }),
      )

      await flush()
      expect(starts).toHaveLength(5)

      await jest.advanceTimersByTimeAsync(999)
      expect(starts).toHaveLength(5)

      await jest.advanceTimersByTimeAsync(1)
      expect(starts).toHaveLength(10)

      await jest.advanceTimersByTimeAsync(1000)
      expect(starts).toHaveLength(12)

      await expect(Promise.all(results)).resolves.toEqual(
        Array.from({ length: 12 }, (_, i) => i),
      )
      expect(starts).toEqual([
        0, 0, 0, 0, 0, 1000, 1000, 1000, 1000, 1000, 2000, 2000,
      ])
    })

    it("should never start more than `limit` tasks in any sliding window", async () => {
      const limiter = new SlidingWindowRateLimiter(5, 1000)
      const starts: number[] = []
      const task = async () => {
        starts.push(Date.now())
      }

      for (let i = 0; i < 3; i++) void limiter.schedule(task)
      await jest.advanceTimersByTimeAsync(500)
      for (let i = 0; i < 5; i++) void limiter.schedule(task)
      await jest.advanceTimersByTimeAsync(3000)

      expect(starts).toEqual([0, 0, 0, 500, 500, 1000, 1000, 1000])
      for (const start of starts) {
        const inWindow = starts.filter((s) => s >= start && s < start + 1000)
        expect(inWindow.length).toBeLessThanOrEqual(5)
      }
    })

    it("should run queued tasks in FIFO order", async () => {
      const limiter = new SlidingWindowRateLimiter(2, 1000)
      const order: number[] = []

      for (let i = 0; i < 6; i++) {
        void limiter.schedule(async () => {
          order.push(i)
        })
      }
      await jest.advanceTimersByTimeAsync(3000)

      expect(order).toEqual([0, 1, 2, 3, 4, 5])
    })

    it("should propagate a rejection, count its slot and keep draining", async () => {
      const limiter = new SlidingWindowRateLimiter(1, 1000)
      const error = new Error("boom")

      const failed = limiter.schedule(() => Promise.reject(error))
      const next = limiter.schedule(async () => Date.now())

      await expect(failed).rejects.toBe(error)
      await jest.advanceTimersByTimeAsync(999)
      await jest.advanceTimersByTimeAsync(1)

      await expect(next).resolves.toBe(1000)
    })

    it("should reject when the task throws synchronously", async () => {
      const limiter = new SlidingWindowRateLimiter(1, 1000)
      const error = new Error("sync")

      await expect(
        limiter.schedule(() => {
          throw error
        }),
      ).rejects.toBe(error)
    })

    it("should start a task immediately when the window has room", async () => {
      const limiter = new SlidingWindowRateLimiter(5, 1000)
      const fn = jest.fn().mockResolvedValue("ok")

      const result = limiter.schedule(fn)

      expect(fn).toHaveBeenCalledTimes(1)
      await expect(result).resolves.toBe("ok")
    })
  })
})
