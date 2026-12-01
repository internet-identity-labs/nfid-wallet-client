import { InfuraProvider } from "ethers"
import { Erc20Service } from "../../erc20-abstract.service"
import { ChainId } from "@nfid/integration/token/icrc1/enum/enums"
import { createInfuraProvider } from "frontend/integration/ethereum/infura/infura-provider"

export class BaseSepoliaErc20Service extends Erc20Service {
  protected provider: InfuraProvider
  protected chainId: ChainId = ChainId.BASE_SEPOLIA

  constructor() {
    super()
    this.provider = createInfuraProvider(BigInt(ChainId.BASE_SEPOLIA))
  }

  protected getDefiLlamaChainId(): string {
    return "base"
  }
}

export const baseSepoliaErc20Service = new BaseSepoliaErc20Service()
