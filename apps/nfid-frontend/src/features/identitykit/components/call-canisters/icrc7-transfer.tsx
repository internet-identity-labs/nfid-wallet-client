import { Address } from "@nfid-frontend/ui"

import { CanisterCallTitle } from "../../constants"
import { ICRC7TransferMetadata } from "../../service/canister-calls-helpers/interfaces"
import { RPCPromptTemplate } from "../templates/prompt-template"
import { CallCanisterDetails } from "./details"
import { CallCanisterNFTCard, CallCanisterNFTList } from "./nft-list"
import React from "react"

export interface CallCanisterICRC7TransferProps {
  origin: string
  canisterId: string
  args: string
  request: any
  metadata: ICRC7TransferMetadata
  onApprove: (data: any) => void
  onReject: () => void
}

const CallCanisterICRC7Transfer = ({
  origin,
  canisterId,
  args,
  request,
  metadata,
  onApprove,
  onReject,
}: CallCanisterICRC7TransferProps) => {
  const [showNFTList, setShowNFTList] = React.useState(false)
  const applicationName = new URL(origin).host
  const tokens = (
    metadata.tokens ?? [
      {
        tokenId: metadata.tokenId,
        tokenName: metadata.tokenName,
        tokenImage: metadata.tokenImage,
      },
    ]
  ).map((t) => ({ ...t, collectionName: metadata.collectionName }))

  return (
    <RPCPromptTemplate
      title={CanisterCallTitle.icrc7_transfer}
      subTitle={
        <div className="dark:text-white">
          Request from{" "}
          <a
            href={origin}
            target="_blank"
            className="no-underline text-primaryButtonColor dark:text-teal-500"
            rel="noreferrer"
          >
            {applicationName}
          </a>
        </div>
      }
      onPrimaryButtonClick={() => onApprove(request)}
      onSecondaryButtonClick={onReject}
    >
      <div className="flex flex-col flex-1">
        <div className="flex flex-col gap-2">
          <CallCanisterNFTCard
            tokens={tokens}
            collectionLogo={metadata.collectionLogo}
            onShowList={() => setShowNFTList(true)}
          />
        </div>
        <div className="flex items-center justify-between h-[54px] text-sm dark:text-white mt-1">
          <span>To</span>
          <Address address={metadata.toAddress} />
        </div>
        <div className="flex items-center justify-between h-[54px] text-sm dark:text-white mt-1">
          <span>Network fee</span>
          <span>Never</span>
        </div>
        <CallCanisterDetails
          canisterId={canisterId}
          sender={metadata.sender}
          args={args}
          unwrapVecArgs
        />
        <CallCanisterNFTList
          nftList={tokens}
          showNFTList={showNFTList}
          setShowNFTList={setShowNFTList}
        />
      </div>
    </RPCPromptTemplate>
  )
}

export default CallCanisterICRC7Transfer
