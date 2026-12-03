/**
 * Allows at most `limit` tasks to start within any sliding `windowMs` window.
 * Tasks over the limit wait in a FIFO queue and are never dropped. A task
 * counts toward the limit from the moment it starts, whether it later
 * resolves or rejects.
 */
export class SlidingWindowRateLimiter {
  private readonly startedAt: number[] = []
  private readonly queue: Array<() => void> = []
  private timer: ReturnType<typeof setTimeout> | undefined

  constructor(
    private readonly limit: number,
    private readonly windowMs: number,
  ) {
    if (!Number.isInteger(limit) || limit < 1) {
      throw new Error(`Rate limit must be a positive integer, got ${limit}`)
    }
    if (!(windowMs > 0)) {
      throw new Error(`Rate window must be positive, got ${windowMs}`)
    }
  }

  schedule<T>(fn: () => Promise<T>): Promise<T> {
    return new Promise<T>((resolve, reject) => {
      this.queue.push(() => {
        try {
          fn().then(resolve, reject)
        } catch (error) {
          reject(error)
        }
      })
      this.drain()
    })
  }

  private drain(): void {
    if (this.timer !== undefined) return

    while (this.queue.length > 0) {
      const now = Date.now()
      while (
        this.startedAt.length > 0 &&
        now - this.startedAt[0] >= this.windowMs
      ) {
        this.startedAt.shift()
      }

      if (this.startedAt.length >= this.limit) {
        const waitMs = this.startedAt[0] + this.windowMs - now
        this.timer = setTimeout(() => {
          this.timer = undefined
          this.drain()
        }, waitMs)
        return
      }

      const task = this.queue.shift()
      if (!task) return
      this.startedAt.push(now)
      task()
    }
  }
}
