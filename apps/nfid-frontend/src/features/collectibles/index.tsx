import clsx from "clsx"
import ProfileContainer from "packages/ui/src/atoms/profile-container/Container"
import { NFTs } from "packages/ui/src/organisms/nfts"
import { Balance } from "packages/ui/src/organisms/profile-info/balance"
import {
  useCallback,
  useContext,
  useState,
  useEffect,
  useMemo,
  memo,
} from "react"

import { Button, Skeleton } from "@nfid-frontend/ui"
import { authState } from "@nfid/integration"
import { ICP_CANISTER_ID } from "@nfid/integration/token/constants"
import {
  NftCollection,
  icrc7RegistryService,
} from "@nfid/integration/marketplace"
import { State } from "@nfid/integration/token/icrc1/enum/enums"
import { useSWR, useSWRWithTimestamp } from "@nfid/swr"

import { ProfileConstants } from "frontend/apps/identity-manager/profile/routes"
import { searchTokens } from "frontend/features/collectibles/utils/util"
import { NFT } from "frontend/integration/nft/nft"
import { nftService } from "frontend/integration/nft/nft-service"
import { ProfileContext } from "frontend/provider"

import { fetchTokens } from "../fungible-token/utils"
import { ftService } from "frontend/integration/ft/ft-service"
import { ModalType } from "../transfer-modal/types"
import { fetchNFTs } from "./utils/util"
import { useTokensInit } from "packages/ui/src/organisms/send-receive/hooks/token-init"
import { marketplaceService } from "@nfid/integration/marketplace"
import { fetchSellerListings } from "../marketplace/utils"

export interface NftCollectionWithState extends NftCollection {
  state: State
}

const DEFAULT_LIMIT_PER_PAGE = 8

const NFTsPage = memo(() => {
  const globalServices = useContext(ProfileContext)
  const { isViewOnlyMode, viewOnlyAddress, viewOnlyAddressType } =
    globalServices
  const [nfts, setNfts] = useState<NFT[]>([])
  const [currentPage, setCurrentPage] = useState(1)
  const { transferService } = globalServices

  const {
    data: allNfts,
    isLoading: isAllNFTsLoading,
    mutate: mutateAllNfts,
  } = useSWR(
    isViewOnlyMode ? ["nftList", viewOnlyAddress] : "nftList",
    () =>
      isViewOnlyMode
        ? nftService.getViewOnlyNFTs(viewOnlyAddress!, viewOnlyAddressType!)
        : fetchNFTs(),
    { revalidateOnFocus: false, revalidateIfStale: false },
  )

  const {
    data,
    isLoading,
    isValidating,
    mutate: mutateNftPage,
  } = useSWR(
    isViewOnlyMode
      ? ["nftList", viewOnlyAddress, currentPage]
      : ["nftList", currentPage],
    () =>
      isViewOnlyMode
        ? nftService.getViewOnlyNFTs(
            viewOnlyAddress!,
            viewOnlyAddressType!,
            currentPage,
            DEFAULT_LIMIT_PER_PAGE,
          )
        : fetchNFTs(currentPage, DEFAULT_LIMIT_PER_PAGE),
    { revalidateOnFocus: false, revalidateIfStale: false },
  )

  const { data: tokens } = useSWRWithTimestamp(
    isViewOnlyMode ? ["tokens", viewOnlyAddress] : "tokens",
    () => {
      if (!isViewOnlyMode) return fetchTokens()
      if (viewOnlyAddressType === "icp")
        return ftService.getIcpViewOnlyTokens(viewOnlyAddress!)
      if (viewOnlyAddressType === "btc") return ftService.getBtcViewOnlyTokens()
      return ftService.getEvmViewOnlyTokens(viewOnlyAddress!)
    },
    {
      revalidateOnFocus: false,
      revalidateOnMount: false,
    },
  )

  const { initedTokens } = useTokensInit(tokens)

  const icp = useMemo(() => {
    if (!initedTokens) return
    return initedTokens.find(
      (token) => token.getTokenAddress() === ICP_CANISTER_ID,
    )
  }, [initedTokens])

  const {
    data: collections = [],
    isLoading: isCollectionsLoading,
    mutate: mutateCollections,
  } = useSWR(
    "marketplace-collections",
    async (): Promise<NftCollectionWithState[]> => {
      const [cols, stored] = await Promise.all([
        marketplaceService.getCollections(),
        icrc7RegistryService.getStoredCollections(),
      ])
      const stateMap = new Map(stored.map((c) => [c.canisterId, c.state]))
      return cols.map((c) => ({
        ...c,
        state: stateMap.get(c.canisterId) ?? State.Active,
      }))
    },
    {
      revalidateOnFocus: false,
      revalidateIfStale: false,
    },
  )

  const { data: sellerListings = [], isLoading: isSellerListingsLoading } =
    useSWR("user-listings", () => fetchSellerListings(), {
      revalidateOnFocus: false,
    })

  const {
    data: nftTotalPrice,
    isLoading: nftTotalPriceLoading,
    mutate,
  } = useSWR(
    allNfts?.items
      ? isViewOnlyMode
        ? ["nftTotalPrice", viewOnlyAddress]
        : "nftTotalPrice"
      : null,
    () => nftService.getNFTsTotalPrice(allNfts?.items, icp),
    {
      revalidateOnFocus: false,
      revalidateIfStale: false,
    },
  )

  useEffect(() => {
    mutate()
  }, [nfts, mutate])

  const onTransferNFT = useCallback(
    (nftId: string) => {
      transferService.send({ type: "ASSIGN_SELECTED_NFT", data: nftId })
      transferService.send({ type: "CHANGE_TOKEN_TYPE", data: "nft" })
      transferService.send({ type: "CHANGE_DIRECTION", data: ModalType.SEND })

      transferService.send({ type: "SHOW" })
    },
    [transferService],
  )

  useEffect(() => {
    if (!data) return

    let cancelled = false
    const { items } = data
    const newPlaceholders = Array(items.length).fill(null)

    setNfts((prevNfts) =>
      currentPage === 1 ? newPlaceholders : [...prevNfts, ...newPlaceholders],
    )

    Promise.all(
      items.map(async (nft: NFT, index: number) => {
        await nft.init()
        return { index, nft }
      }),
    ).then((resolvedNFTs) => {
      if (cancelled) return
      setNfts((prevNfts) => {
        const newNfts = [...prevNfts]

        resolvedNFTs.forEach(({ index, nft }: { index: number; nft: NFT }) => {
          newNfts[prevNfts.length - items.length + index] = nft
        })

        return newNfts
      })
    })

    return () => {
      cancelled = true
    }
  }, [data])

  const totalItems = useMemo(() => data?.totalItems || 0, [data])
  const totalPages = useMemo(() => data?.totalPages || 0, [data])

  const onFetchIcrc7 = async (canisterId: string) => {
    return marketplaceService.getCollectionMetadata(canisterId)
  }

  const onSubmitIcrc7 = async (canisterId: string) => {
    const { delegationIdentity } = authState.get()
    if (!delegationIdentity) throw new Error("Not authenticated")
    const metadata = await marketplaceService.getCollectionMetadata(canisterId)
    await marketplaceService.addCollection(delegationIdentity, metadata)
    await onUpdateCollections()
  }

  const onUpdateCollections = async () => {
    setCurrentPage(1)
    await Promise.all([mutateCollections(), mutateAllNfts(), mutateNftPage()])
  }

  return (
    <>
      <div className="p-[20px] md:p-[30px] border-gray-200 dark:border-zinc-700 border rounded-[24px] mb-[20px] md:mb-[30px] flex flex-col md:flex-row">
        <div className="flex flex-col flex-1 md:mr-[60px]">
          <p className="mb-[16px] text-sm font-bold text-gray-400 dark:text-zinc-500">
            NFT balance
          </p>
          <Balance
            id={"totalBalance"}
            isLoading={nftTotalPriceLoading || isAllNFTsLoading}
            className="text-[26px]"
            usdBalance={nftTotalPrice}
          />
        </div>
        <div className="flex mt-[20px] flex-1 md:my-[0]">
          <div className="flex flex-col mr-[60px]">
            <p className="mb-[10px] text-sm font-bold text-gray-400 dark:text-zinc-500">
              NFTs owned
            </p>
            <p
              id={"items-amount"}
              className="mb-0 text-[26px] font-bold dark:text-white"
            >
              {data === undefined ? (
                <Skeleton className="w-[80px] h-[20px] mt-[10px]" />
              ) : (
                data.totalItems
              )}
            </p>
          </div>
          <div className="flex flex-col">
            <p className="mb-[10px] text-sm font-bold text-gray-400 dark:text-zinc-500">
              NFTs w/o price
            </p>
            <p className="mb-0 text-[26px] font-bold dark:text-white">
              {data === undefined ? (
                <Skeleton className="w-[80px] h-[20px] mt-[10px]" />
              ) : (
                (data?.nftsWithoutPrice ?? 0)
              )}
            </p>
          </div>
        </div>
        <div className="flex-1"></div>
      </div>
      <ProfileContainer>
        <NFTs
          nfts={nfts}
          isLoading={
            isLoading || isValidating || !data || isSellerListingsLoading
          }
          searchTokens={searchTokens}
          links={ProfileConstants}
          totalItems={totalItems}
          currentPage={currentPage}
          onTransferNFT={onTransferNFT}
          onFetchIcrc7={onFetchIcrc7}
          onSubmitIcrc7={onSubmitIcrc7}
          onUpdateCollections={onUpdateCollections}
          collections={collections}
          isCollectionsLoading={isCollectionsLoading}
          sellerListings={sellerListings}
        />
        <Button
          disabled={isLoading}
          className={clsx(
            "block mx-auto",
            (totalPages === currentPage || !nfts.length || isLoading) &&
              "hidden",
          )}
          onClick={() => setCurrentPage((prev) => prev + 1)}
          type="ghost"
        >
          {isLoading ? "Loading..." : "Load more"}
        </Button>
      </ProfileContainer>
    </>
  )
})

export default NFTsPage
