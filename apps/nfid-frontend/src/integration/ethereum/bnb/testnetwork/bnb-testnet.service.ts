import { ChainId } from "@nfid/integration/token/icrc1/enum/enums"
import { createInfuraProvider } from "frontend/integration/ethereum/infura/infura-provider"
import { EVMService } from "../../evm.service"

export class BnbTestnetService extends EVMService {
  constructor() {
    super()
    this.provider = createInfuraProvider(ChainId.BNB_TESTNET)
  }
}

export const bnbTestnetService = new BnbTestnetService()
