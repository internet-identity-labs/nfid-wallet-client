import { InfuraProvider } from "ethers"

import { EVMService } from "../evm.service"
import { ChainId } from "@nfid/integration/token/icrc1/enum/enums"
import { createInfuraProvider } from "frontend/integration/ethereum/infura/infura-provider"

export class EthereumService extends EVMService {
  protected provider: InfuraProvider

  constructor() {
    super()
    this.provider = createInfuraProvider(ChainId.ETH)
  }
}

export const ethereumService = new EthereumService()
