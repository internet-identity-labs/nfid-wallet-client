import { Principal } from "@icp-sdk/core/principal"
import { encodeIcrcAccount } from "@icp-sdk/canisters/ledger/icrc"

import { marketplaceService } from "@nfid/integration/marketplace"

import { RPCMessage } from "../../type"
import { ICRC7TransferMetadata } from "./interfaces"
import { getIcrc7TokenImage, getIcrc7TokenName } from "../utils.service"

export const getIcrc7TransferMetadata = async (
  message: MessageEvent<RPCMessage>,
  args: any,
): Promise<ICRC7TransferMetadata> => {
  const canisterId = message.data.params.canisterId
  const sender = message.data.params.sender

  const [transferArgs] = JSON.parse(args) as [Array<Record<string, unknown>>]
  if (!transferArgs.length)
    throw new Error("icrc7_transfer: empty transfer vec")
  const firstArg = transferArgs[0]

  const toOwnerText =
    (firstArg.to as any)?.owner?.__principal__ ?? (firstArg.to as any)?.owner

  const subaccountOpt: Record<string, number>[] | undefined = (
    firstArg.to as any
  )?.subaccount
  const subaccountBytes = subaccountOpt?.length
    ? Object.values(subaccountOpt[0])
    : undefined

  const toAddress = encodeIcrcAccount({
    owner: Principal.fromText(toOwnerText),
    ...(subaccountBytes ? { subaccount: new Uint8Array(subaccountBytes) } : {}),
  })

  const tokenIds = transferArgs.map((arg) => BigInt(String(arg.token_id)))

  const [collectionMeta, metadataMap] = await Promise.all([
    marketplaceService.getCollectionMetadata(canisterId),
    marketplaceService.getTokenMetadata(canisterId, tokenIds),
  ])

  const tokens = tokenIds.map((tokenId) => {
    const entries = metadataMap.get(tokenId) ?? []
    return {
      tokenId: tokenId.toString(),
      tokenName: getIcrc7TokenName(tokenId, entries, collectionMeta.name),
      tokenImage: getIcrc7TokenImage(entries),
    }
  })

  return {
    collectionName: collectionMeta.name,
    collectionLogo: collectionMeta.logo,
    tokenId: tokens[0].tokenId,
    tokenName: tokens[0].tokenName,
    tokenImage: tokens[0].tokenImage,
    toAddress,
    sender,
    tokens,
  }
}
