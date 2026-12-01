import { ChainId } from "@nfid/integration/token/icrc1/enum/enums"
import { createInfuraProvider } from "frontend/integration/ethereum/infura/infura-provider"
import { EVMService } from "../../evm.service"

export class PolygonAmoyService extends EVMService {
  constructor() {
    super()
    this.provider = createInfuraProvider(ChainId.POL_AMOY)
  }
}

export const polygonAmoyService = new PolygonAmoyService()
