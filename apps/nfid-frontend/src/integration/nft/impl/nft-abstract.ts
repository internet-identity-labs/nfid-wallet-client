import { Actor, HttpAgent } from "@icp-sdk/core/agent"
import { Principal } from "@icp-sdk/core/principal"
import BigNumber from "bignumber.js"
import { entrepotAsset, getTokenLink } from "src/integration/entrepot/lib"
import { e8s } from "src/integration/nft/constants/constants"
import { MarketPlace } from "src/integration/nft/enum/enums"
import {
  AssetPreview,
  NFTTransactions,
  TokenProperties,
} from "src/integration/nft/impl/nft-types"
import { NFT, NFTDetails } from "src/integration/nft/nft"
import { IcpNftToken } from "src/integration/nft/sources/nft-sources-types"

import { exchangeRateService } from "@nfid/integration"
import { E8S } from "@nfid/integration/token/constants"
import { ChainId } from "@nfid/integration/token/icrc1/enum/enums"

const idlFactory = ({ IDL }: any) =>
  IDL.Service({
    nonExistingMethod: IDL.Func([], [IDL.Text], ["query"]),
  })

// Module-level cache: one IC call per collectionId per session.
// On error — entry is removed so the next call can retry.
const canisterStatusCache = new Map<string, Promise<void>>()

function extractRejectMessage(e: unknown): string | undefined {
  if (typeof e !== "object" || e === null) return undefined
  const cause = (e as Record<string, unknown>)["cause"]
  if (typeof cause !== "object" || cause === null) return undefined
  const code = (cause as Record<string, unknown>)["code"]
  if (typeof code !== "object" || code === null) return undefined
  const rejectMessage = (code as Record<string, unknown>)["rejectMessage"]
  return typeof rejectMessage === "string" ? rejectMessage : undefined
}

export abstract class NftImpl implements NFT {
  private readonly millis: number
  private readonly marketPlace: MarketPlace
  private readonly tokenNumber: number
  private readonly tokenId: string
  private readonly collectionId: string
  private readonly collectionName: string
  private readonly tokenName: string
  private readonly tokenFloorPriceICP?: number
  private tokenFloorPriceUSD?: number
  private inited: boolean
  private error: string | undefined

  protected assetPreview: AssetPreview | undefined
  protected details: NFTDetails | undefined

  public constructor(token: IcpNftToken) {
    this.millis = token.millis
    this.marketPlace = token.marketPlace
    this.tokenNumber = token.tokenNumber
    this.collectionId = token.collectionId
    this.collectionName = token.collectionName
    this.tokenName = token.name ?? `${this.collectionName} #${this.tokenNumber}`
    this.tokenFloorPriceICP = token.tokenFloorPriceIcp
    this.tokenId = token.tokenId
    this.inited = false
    this.error = undefined
  }

  async init() {
    try {
      const [assetPreview] = await Promise.all([
        this.getAssetPreviewAsync(),
        this.getCanisterStatus(this.collectionId),
      ])
      this.assetPreview = assetPreview
    } catch (e) {
      this.setError(e)
    } finally {
      this.inited = true
      return this
    }
  }

  setError(e: unknown): void {
    const msg = extractRejectMessage(e)
    if (msg) {
      this.error = msg
    } else if (e instanceof Error) {
      this.error = e.message
    }
  }

  getError(): string | undefined {
    return this.error
  }

  isInited(): boolean {
    return this.inited
  }

  getMillis(): number {
    return this.millis
  }

  getMarketPlace(): MarketPlace {
    return this.marketPlace
  }

  abstract getChainId(): ChainId

  abstract getNftStandard(): string

  isTradable(): boolean {
    return false
  }

  abstract getTokenMarketPlaceLink(): string

  abstract getCollectionMarketPlaceLink(): string

  getTokenId(): string {
    return this.tokenId
  }

  getTokenNumber(): number {
    return this.tokenNumber
  }

  getCollectionId(): string {
    return this.collectionId
  }

  getCollectionName(): string {
    return this.collectionName
  }

  getTokenName(): string {
    return this.tokenName
  }

  getTokenFloorPrice(): number | undefined {
    return this.tokenFloorPriceICP
  }

  getTokenFloorPriceFormatted(): string | undefined {
    const icpPrice = this.getTokenFloorPrice()
    return icpPrice
      ? BigNumber(icpPrice.toString()).div(E8S).toFormat({
          groupSeparator: "",
          decimalSeparator: ".",
        }) + " ICP"
      : undefined
  }

  getTokenFloorPriceUSDFormatted(): string | undefined {
    this.setUpPrice()
    return this.tokenFloorPriceUSD
      ? this.tokenFloorPriceUSD.toFixed(2) + " USD"
      : undefined
  }

  getTokenFloorPriceUSD(): number | undefined {
    this.setUpPrice()
    return this.tokenFloorPriceUSD
  }

  abstract getDetails(): Promise<NFTDetails>

  getAssetPreview(): AssetPreview | undefined {
    return this.assetPreview
  }

  getTokenLink(): string {
    return getTokenLink(this.getCollectionId(), this.getTokenNumber())
  }

  protected getAssetPreviewAsync(): Promise<AssetPreview> {
    if (this.assetPreview === undefined) {
      const url = entrepotAsset(
        this.getCollectionId(),
        this.getTokenId(),
        false,
      )
      return Promise.resolve({
        //TODO can we have not img format in preview?
        format: "img",
        url: url,
      })
    } else {
      return Promise.resolve(this.assetPreview)
    }
  }

  private setUpPrice() {
    if (this.tokenFloorPriceICP) {
      const usdIcp: BigNumber = exchangeRateService.getICP2USD()
      this.tokenFloorPriceUSD = usdIcp
        .multipliedBy(this.tokenFloorPriceICP)
        .dividedBy(e8s)
        .toNumber()
    }
  }

  private getCanisterStatus(canisterId: string): Promise<void> {
    const cached = canisterStatusCache.get(canisterId)
    if (cached) return cached

    const promise = this.checkCanisterAlive(canisterId).catch((e) => {
      canisterStatusCache.delete(canisterId)
      throw e
    })
    canisterStatusCache.set(canisterId, promise)
    return promise
  }

  private async checkCanisterAlive(canisterId: string): Promise<void> {
    try {
      const agent = await HttpAgent.create({ host: IC_HOST })

      const canister = Actor.createActor(idlFactory, {
        agent,
        canisterId: Principal.fromText(canisterId),
      })

      await canister.nonExistingMethod()
    } catch (e) {
      const rejectMessage = extractRejectMessage(e)
      if (
        rejectMessage?.includes(
          "Canister has no query method 'nonExistingMethod'",
        )
      ) {
        return
      }
      throw e
    }
  }
}

export abstract class NFTDetailsImpl implements NFTDetails {
  protected assetFullSize: Promise<AssetPreview> | undefined

  abstract getAbout(): string

  abstract getAssetFullSize(): Promise<AssetPreview>

  abstract getTransactions(from: number, to: number): Promise<NFTTransactions>

  abstract getProperties(): Promise<TokenProperties>
}
