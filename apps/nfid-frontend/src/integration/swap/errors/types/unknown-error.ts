import { SwapName } from "../../types/enums"
import { ExchangeError } from "./abstract-transaction-error"
import { getUnknownError } from "./constants"

export class UnknownError extends ExchangeError {
  getDisplayMessage(provider: SwapName): string {
    return getUnknownError(provider)
  }

  constructor(e: Error | string) {
    super(e instanceof Error ? e.message : e)
  }
}
