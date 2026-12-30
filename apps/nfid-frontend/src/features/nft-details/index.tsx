import clsx from "clsx"
import { NFTDetails } from "packages/ui/src/organisms/nft-details"
import {
  useCallback,
  useContext,
  MouseEvent,
  useEffect,
  useReducer,
  FC,
} from "react"
import { useLocation, useParams } from "react-router-dom"

import {
  IconSvgArrow,
  IconSvgArrowWhite,
  Loader,
  Tooltip,
} from "@nfid-frontend/ui"
import { useSWR } from "@nfid/swr"

import { NFIDTheme } from "frontend/App"
import { useDarkTheme } from "frontend/hooks"
import { ProfileContext } from "frontend/provider"
import { NotFound } from "@nfid-frontend/ui"
import { ProfileTemplate } from "@nfid-frontend/ui"

import {
  fetchNFT,
  fetchNFTs,
  fetchViewOnlyNFT,
} from "../collectibles/utils/util"
import { ModalType } from "../transfer-modal/types"
import { nftInitialState, nftReducer } from "./utils"
import { ProfileConstants } from "frontend/apps/identity-manager/profile/routes"
import { fetchListingForNFT } from "../marketplace/utils"

type NftDetailsProps = {
  walletTheme: NFIDTheme
  setWalletTheme: (theme: NFIDTheme) => void
}

const DEFAULT_LIMIT_PER_PAGE = 8

const NFTDetailsPage: FC<NftDetailsProps> = ({
  walletTheme,
  setWalletTheme,
}) => {
  const isDarkTheme = useDarkTheme()
  const {
    transferService,
    isViewOnlyMode,
    viewOnlyAddress,
    viewOnlyAddressType,
  } = useContext(ProfileContext)
  const [state, dispatch] = useReducer(nftReducer, nftInitialState)
  const { collectionId, tokenId } = useParams()
  const location = useLocation()
  const currentPage = location.state?.currentPage
  const limitPerPage = currentPage ? DEFAULT_LIMIT_PER_PAGE : undefined

  const { data: nft, isLoading } = useSWR(
    tokenId ? ["nft", collectionId, tokenId] : null,
    ([, collectionId, tokenId]: [string, string, string]) =>
      isViewOnlyMode && viewOnlyAddress && viewOnlyAddressType
        ? fetchViewOnlyNFT(
            tokenId,
            viewOnlyAddress,
            viewOnlyAddressType,
            collectionId,
            currentPage,
            limitPerPage,
          )
        : fetchNFT(tokenId, collectionId, currentPage, limitPerPage),
  )

  const { data: nftList, isLoading: isNftLoading } = useSWR(
    isViewOnlyMode ? ["nftList", viewOnlyAddress] : "nftList",
    fetchNFTs,
    { revalidateOnMount: false, revalidateOnFocus: false },
  )

  const isOwner = nft
    ? (nftList?.items ?? []).some(
        (n) =>
          n.getCollectionId() === nft.getCollectionId() &&
          n.getTokenId() === nft.getTokenId(),
      )
    : false

  const getDetails = useCallback(async () => {
    if (!tokenId) return

    const nftDetails = await (
      isViewOnlyMode && viewOnlyAddress && viewOnlyAddressType
        ? fetchViewOnlyNFT(
            tokenId,
            viewOnlyAddress,
            viewOnlyAddressType,
            collectionId,
            currentPage,
            limitPerPage,
          )
        : fetchNFT(tokenId, collectionId, currentPage, limitPerPage)
    ).then((data) => data?.getDetails())
    if (nftDetails) {
      try {
        dispatch({ type: "SET_ABOUT", payload: nftDetails.getAbout() })
      } catch (e) {
        dispatch({
          type: "SET_ERROR",
          key: "about",
          payload: (e as Error).message,
        })
        console.error("About error: ", e)
      } finally {
        dispatch({ type: "SET_LOADING", key: "about", isLoading: false })
      }

      try {
        dispatch({
          type: "SET_FULL_SIZE",
          payload: await nftDetails.getAssetFullSize(),
        })
      } catch (e) {
        dispatch({
          type: "SET_ERROR",
          key: "fullSize",
          payload: (e as Error).message,
        })
        console.error("Asset full size error: ", e)
      } finally {
        dispatch({ type: "SET_LOADING", key: "fullSize", isLoading: false })
      }

      try {
        dispatch({
          type: "SET_PROPERTIES",
          payload: await nftDetails.getProperties(),
        })
      } catch (e) {
        dispatch({
          type: "SET_ERROR",
          key: "properties",
          payload: (e as Error).message,
        })
        console.error("Properties error: ", e)
      } finally {
        dispatch({ type: "SET_LOADING", key: "properties", isLoading: false })
      }

      try {
        dispatch({
          type: "SET_TRANSACTIONS",
          payload: await nftDetails.getTransactions(0, 10),
        })
      } catch (e) {
        dispatch({
          type: "SET_ERROR",
          key: "transactions",
          payload: (e as Error).message,
        })
        console.error("Transactions error: ", e)
      } finally {
        dispatch({ type: "SET_LOADING", key: "transactions", isLoading: false })
      }
    }
  }, [tokenId, collectionId, currentPage, isViewOnlyMode, viewOnlyAddress])

  useEffect(() => {
    getDetails()
  }, [getDetails])

  const onTransferNFT = useCallback(
    (e: MouseEvent<HTMLDivElement>) => {
      if (!nft) return
      e.preventDefault()

      transferService.send({
        type: "ASSIGN_SELECTED_NFT",
        data: nft.getTokenId(),
      })
      transferService.send({ type: "CHANGE_TOKEN_TYPE", data: "nft" })
      transferService.send({ type: "CHANGE_DIRECTION", data: ModalType.SEND })

      transferService.send({ type: "SHOW" })
    },
    [nft, transferService],
  )

  const { data: listing, isLoading: isListingLoading } = useSWR(
    collectionId && tokenId ? ["listing", collectionId, tokenId] : null,
    ([, cId, tId]: [string, string, string]) => fetchListingForNFT(cId, tId),
    { revalidateOnFocus: false },
  )

  const onListNFT = useCallback(
    (nftId: string) => {
      transferService.send({ type: "ASSIGN_VAULTS_CANISTER", data: "" })
      transferService.send({ type: "ASSIGN_SOURCE_WALLET", data: "" })
      transferService.send({
        type: "CHANGE_DIRECTION",
        data: ModalType.LIST_NFT,
      })
      transferService.send({
        type: "ASSIGN_SELECTED_LISTING",
        data: { id: BigInt(nftId), collectionId: nft?.getCollectionId() ?? "" },
      })
      transferService.send({ type: "SHOW" })
    },
    [nft, transferService],
  )

  const onDelistNFT = useCallback((listingId: string) => {
    transferService.send({ type: "ASSIGN_VAULTS_CANISTER", data: "" })
    transferService.send({ type: "ASSIGN_SOURCE_WALLET", data: "" })
    transferService.send({
      type: "CHANGE_DIRECTION",
      data: ModalType.DELIST_NFT,
    })
    transferService.send({
      type: "ASSIGN_SELECTED_LISTING",
      data: { id: BigInt(listingId), collectionId: "" },
    })
    transferService.send({ type: "SHOW" })
  }, [])

  const onBuy = useCallback((listingId: string) => {
    transferService.send({ type: "ASSIGN_VAULTS_CANISTER", data: "" })
    transferService.send({ type: "ASSIGN_SOURCE_WALLET", data: "" })
    transferService.send({ type: "CHANGE_DIRECTION", data: ModalType.BUY_NFT })
    transferService.send({
      type: "ASSIGN_SELECTED_LISTING",
      data: { id: BigInt(listingId), collectionId: "" },
    })
    transferService.send({ type: "SHOW" })
  }, [])

  if (isLoading || isNftLoading) return <Loader isLoading />
  if (!nft) return <NotFound hideNavigation />

  return (
    <ProfileTemplate
      titleClassNames="hidden sm:block"
      showBackButton
      backButtonPathname={`${ProfileConstants.base}/${ProfileConstants.nfts}`}
      walletTheme={walletTheme}
      setWalletTheme={setWalletTheme}
      headerMenu={
        !nft.getError() &&
        !isViewOnlyMode && (
          <div className="flex items-center space-x-4">
            <Tooltip
              tip={listing?.isOwnListing ? "Cannot send while listed" : "Send"}
            >
              <div
                className={clsx(
                  "p-[8px] rounded-[12px]",
                  listing?.isOwnListing
                    ? "opacity-30 cursor-not-allowed"
                    : "cursor-pointer hover:bg-gray-100 dark:hover:bg-zinc-700 active:bg-gray-200",
                )}
                onClick={listing?.isOwnListing ? undefined : onTransferNFT}
              >
                <img
                  className="rotate-[135deg]"
                  src={isDarkTheme ? IconSvgArrowWhite : IconSvgArrow}
                  alt="transfer"
                />
              </div>
            </Tooltip>
          </div>
        )
      }
      className="w-full z-[1]"
    >
      <NFTDetails
        nft={nft}
        about={state.about.data}
        properties={state.properties.data}
        assetPreview={state.fullSize.data}
        transactions={state.transactions.data}
        isAboutLoading={state.about.isLoading}
        isPreviewLoading={state.fullSize.isLoading}
        isPropertiesLoading={state.properties.isLoading}
        isTransactionsLoading={state.transactions.isLoading}
        isListingLoading={isListingLoading}
        onListNFT={onListNFT}
        onDelistNFT={onDelistNFT}
        listing={listing}
        isOwner={isOwner}
        onBuy={onBuy}
        isViewOnlyMode={isViewOnlyMode}
      />
    </ProfileTemplate>
  )
}

export default NFTDetailsPage
