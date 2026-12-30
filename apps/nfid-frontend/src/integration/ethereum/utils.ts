export function resolveIpfsUrl(url: string | undefined): string | undefined {
  if (!url) return undefined
  if (url.startsWith("ipfs://")) {
    return `https://gateway.pinata.cloud/ipfs/${url.slice(7)}`
  }
  return url
}

export async function withRetry<T>(
  fn: () => Promise<T>,
  retries = 5,
  delayMs = 500,
  timeoutMs?: number,
): Promise<T> {
  for (let attempt = 0; attempt < retries; attempt++) {
    try {
      const call = fn()
      const result = timeoutMs
        ? await Promise.race([
            call,
            new Promise<never>((_, reject) =>
              setTimeout(
                () => reject(new Error("Request timed out")),
                timeoutMs,
              ),
            ),
          ])
        : await call
      return result
    } catch (e: unknown) {
      const isRetryable =
        e instanceof Error &&
        (e.message.includes("429") ||
          e.message.includes("Too Many Requests") ||
          e.message.includes("-32005") ||
          e.message === "Request timed out")
      if (!isRetryable || attempt === retries - 1) throw e
      await new Promise((r) => setTimeout(r, delayMs * 2 ** attempt))
    }
  }
  throw new Error("Unreachable")
}
