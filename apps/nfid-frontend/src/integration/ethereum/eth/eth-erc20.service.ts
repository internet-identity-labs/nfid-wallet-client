import { InfuraProvider } from "ethers"
import { Erc20Service } from "../erc20-abstract.service"
import { ChainId } from "@nfid/integration/token/icrc1/enum/enums"
import { createInfuraProvider } from "frontend/integration/ethereum/infura/infura-provider"

export class EthereumErc20Service extends Erc20Service {
  protected provider: InfuraProvider
  protected chainId: ChainId = ChainId.ETH

  constructor() {
    super()
    this.provider = createInfuraProvider(BigInt(ChainId.ETH))
  }

  protected getDefiLlamaChainId(): string {
    return "ethereum"
  }
}

export const ethErc20Service = new EthereumErc20Service()
