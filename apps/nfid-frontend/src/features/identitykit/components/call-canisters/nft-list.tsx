import clsx from "clsx"
import React from "react"

import {
  IconCmpArrow,
  IconNftPlaceholder,
  ImageWithFallback,
} from "@nfid-frontend/ui"

export interface CallCanisterNFTCardToken {
  tokenId: string
  tokenName: string
  tokenImage?: string
  collectionName: string
}

export interface CallCanisterNFTCardProps {
  tokens: CallCanisterNFTCardToken[]
  collectionLogo?: string
  onShowList: () => void
}

export const CallCanisterNFTCard = ({
  tokens,
  collectionLogo,
  onShowList,
}: CallCanisterNFTCardProps) => {
  const isSingle = tokens.length === 1

  return (
    <div className="flex items-center justify-between gap-3 pt-[3px] pb-[3px] pl-[3px] pr-[10px] border border-black dark:border-white rounded-[12px]">
      <div className="relative w-[92px] h-[92px]">
        {tokens.map((token, index) => (
          <div
            key={`${token.collectionName}_${token.tokenId}`}
            className="absolute top-0 w-full h-full"
            style={{ left: `${index * 6}px` }}
          >
            <ImageWithFallback
              alt={token.tokenName}
              src={token.tokenImage ?? collectionLogo ?? "#"}
              fallbackSrc={IconNftPlaceholder}
              className="w-full h-full rounded-[10px] object-cover shrink-0 border border-[#FFFFFF80]"
            />
          </div>
        ))}
      </div>
      <div
        className="flex-1 min-w-0"
        style={{ paddingLeft: `${(tokens.length - 1) * 6}px` }}
      >
        <p className="text-sm font-semibold truncate dark:text-white">
          {isSingle ? tokens[0].tokenName : `${tokens.length} NFTs`}
        </p>
        <p className="text-xs text-gray-400 truncate dark:text-zinc-500">
          {[...new Set(tokens.map((t) => t.collectionName))].join(", ")}
        </p>
      </div>
      {!isSingle && (
        <IconCmpArrow
          className="w-4 h-4 text-black rotate-180 cursor-pointer shrink-0 dark:text-white"
          onClick={onShowList}
        />
      )}
    </div>
  )
}

export interface CallCanisterNFTListProps {
  showNFTList: boolean
  setShowNFTList: (v: boolean) => void
  nftList: {
    tokenId: string
    tokenName: string
    collectionName: string
    tokenImage?: string
  }[]
}

export const CallCanisterNFTList = ({
  nftList,
  showNFTList,
  setShowNFTList,
}: CallCanisterNFTListProps) => {
  return (
    <>
      <div
        className={clsx(
          showNFTList ? "block" : "hidden",
          "absolute bg-white z-[999] w-full h-full lg:h-screen lg-pt-[140px] lg-pb-[40px] dark:bg-zinc-800",
          "left-0 top-0",
          "flex items-center justify-center",
        )}
      >
        <div
          className={clsx(
            "p-5 lg:p-0 flex flex-col",
            "w-full lg:w-3/5 lg:w-[387px] flex flex-col h-full lg:h-auto lg:max-h-[80%]",
          )}
        >
          <p className="text-[20px] lg:text-[28px] font-bold text-center dark:text-white">
            {nftList.length} NFTs
          </p>
          <div className="mt-3">
            {nftList.map((nft) => (
              <div
                key={`${nft.collectionName}_${nft.tokenId}`}
                className="flex gap-2.5 items-center h-[60px]"
              >
                <ImageWithFallback
                  alt={nft.tokenName}
                  src={nft.tokenImage ?? "#"}
                  fallbackSrc={IconNftPlaceholder}
                  className="w-[48px] h-[48px] rounded-[12px] object-cover"
                />
                <div>
                  <p className="text-sm leading-5 text-black dark:text-white">
                    {nft.tokenName}
                  </p>
                  <p className="text-xs leading-5 text-gray-400 dark:text-zinc-500">
                    {nft.collectionName}
                  </p>
                </div>
              </div>
            ))}
          </div>
          <IconCmpArrow
            className={clsx(
              "transition-opacity cursor-pointer hover:opacity-50 z-20",
              "absolute left-5 top-5 dark:text-white",
            )}
            onClick={() => setShowNFTList(false)}
          />
        </div>
      </div>
    </>
  )
}
