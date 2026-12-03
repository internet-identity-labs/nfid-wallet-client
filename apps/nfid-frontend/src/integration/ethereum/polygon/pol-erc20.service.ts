import { InfuraProvider } from "ethers"
import { Erc20Service } from "../erc20-abstract.service"
import { ChainId } from "@nfid/integration/token/icrc1/enum/enums"
import { createInfuraProvider } from "frontend/integration/ethereum/infura/infura-provider"

export class PolygonErc20Service extends Erc20Service {
  protected provider: InfuraProvider
  protected chainId: ChainId = ChainId.POL

  constructor() {
    super()
    this.provider = createInfuraProvider(BigInt(ChainId.POL))
  }

  protected getDefiLlamaChainId(): string {
    return "polygon"
  }
}

export const polygonErc20Service = new PolygonErc20Service()
