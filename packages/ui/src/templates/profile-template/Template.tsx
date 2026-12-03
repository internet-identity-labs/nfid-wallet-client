/* eslint-disable @nx/enforce-module-boundaries */
import clsx from "clsx"
import {
  BannerCarousel,
  BannerSlide,
} from "packages/ui/src/molecules/banner-carousel"
import ProfileHeader from "packages/ui/src/organisms/header/profile-header"
import { WalletProfileInfo } from "packages/ui/src/organisms/profile-info"
import {
  HTMLAttributes,
  useState,
  ReactNode,
  FC,
  useMemo,
  useContext,
  useEffect,
  useCallback,
  SVGProps,
} from "react"
import { Outlet, useLocation, useNavigate } from "react-router-dom"
import { swapTransactionService } from "src/integration/swap/transaction/transaction-service"
import { SwapStage } from "src/integration/swap/types/enums"
import useSWRImmutable from "swr/immutable"
import { Principal } from "@icp-sdk/core/principal"

import {
  ArrowButton,
  ButtonType,
  Loader,
  TabsSwitcher,
  Tooltip,
} from "@nfid-frontend/ui"
import { authState } from "@nfid/integration"
import {
  BTC_NATIVE_ID,
  CKBTC_CANISTER_ID,
  ETH_NATIVE_ID,
} from "@nfid/integration/token/constants"
import { useSWR, useSWRWithTimestamp, mutate } from "@nfid/swr"

import { NFIDTheme } from "frontend/App"
import { useAuthentication } from "frontend/apps/authentication/use-authentication"
import {
  ProfileConstants,
  navigationPopupLinks,
} from "frontend/apps/identity-manager/profile/routes"
import { fetchVaults } from "frontend/features/vaults/utils"
import { fetchNFTs } from "frontend/features/collectibles/utils/util"
import { nftService } from "frontend/integration/nft/nft-service"
import {
  fetchTokens,
  getFullUsdValue,
} from "frontend/features/fungible-token/utils"
import { ftService } from "frontend/integration/ft/ft-service"
import { useTokensInit } from "packages/ui/src/organisms/send-receive/hooks/token-init"
import { syncDeviceIIService } from "frontend/features/security/sync-device-ii-service"
import { TransferModalCoordinator } from "frontend/features/transfer-modal/coordinator"
import { ModalType } from "frontend/features/transfer-modal/types"
import { useProfile } from "frontend/integration/identity-manager/queries"
import { ProfileContext } from "frontend/provider"
import { ttlCacheService } from "@nfid/client-db"
import { STAKED_TOKENS_CACHE_NAME } from "frontend/integration/staking/service/staking-service-impl"
import {
  EARN_POSITIONS_CACHE_NAME,
  AAVE_SUPPORTED_TOKENS_CACHE_NAME,
} from "frontend/integration/aave/aave.service"
import {
  EVM_ACTIVITIES_CACHE_NAME,
  EVM_ERC20_ACTIVITIES_CACHE_NAME,
} from "frontend/integration/ethereum/evm-transaction.service"
import { ACTIVITY_CACHE_NAME } from "@nfid/integration/token/icrc1"
import { ICP_NFT_CACHE_NAMES } from "frontend/integration/nft/nft-service"
import { EVM_NFT_FLOOR_PRICE_CACHE_NAME } from "frontend/integration/nft/impl/evm/evm-nft-floor-price.service"
import { getAllActivity } from "frontend/features/activity/utils/activity"
import { PAGINATION_ITEMS } from "frontend/features/activity/constants"
import {
  EVM_BALANCE_CACHE_NAME,
  EVM_NFTS_CACHE_NAME,
} from "frontend/integration/ethereum/evm.service"
import { INITED_TOKENS_CACHE_NAME } from "frontend/integration/ft/ft-service"
import {
  ICRC1_ORACLE_CACHE_NAME,
  icrc1OracleService,
} from "@nfid/integration/token/icrc1/service/icrc1-oracle-service"
import { ICRC1_REGISTRY_CACHE_NAME } from "@nfid/integration/token/icrc1/service/icrc1-registry-service"
import {
  ERC20_BALANCES_CACHE_NAME,
  ERC20_TOKENS_CACHE_NAME,
  ERC20_TOKENS_LIST_CACHE_NAME,
} from "frontend/integration/ethereum/erc20-abstract.service"
import { useUserPrefs } from "frontend/hooks/user-prefs"
import { useSupplyPositions } from "frontend/hooks"
import { promotionService } from "@nfid/integration/promotion"

import BtcBannerBg from "../assets/btc-banner.png"
import DappsBannerBg from "../assets/dapps-banner.png"
import AddressBookBannerBg from "../assets/address-book-banner.png"
import PromotedDappBannerBg from "../assets/promoted-dapp-banner.png"
import VaultsBannerBg from "../assets/vaults-banner.png"
import MarketplaceBannerBg from "../assets/marketplace-banner.png"

interface IProfileTemplate extends HTMLAttributes<HTMLDivElement> {
  pageTitle?: string
  pageDescription?: string
  icon?: FC<SVGProps<SVGSVGElement>>
  showBackButton?: boolean
  backButtonPathname?: string
  onIconClick?: () => void
  headerClassName?: string
  containerClassName?: string
  isLoading?: boolean
  headerMenu?: ReactNode
  iconTooltip?: string
  iconId?: string
  className?: string
  isWallet?: boolean
  withPortfolio?: boolean
  titleClassNames?: string
  walletTheme?: NFIDTheme
  setWalletTheme?: (theme: NFIDTheme) => void
}

const ProfileTemplate: FC<IProfileTemplate> = ({
  pageTitle,
  pageDescription,
  icon,
  showBackButton,
  backButtonPathname = `${ProfileConstants.base}/${ProfileConstants.tokens}`,
  onIconClick,
  children,
  className,
  headerClassName,
  containerClassName,
  isLoading = false,
  headerMenu,
  iconTooltip,
  iconId,
  isWallet,
  titleClassNames,
  walletTheme,
  setWalletTheme,
}) => {
  const location = useLocation()
  const navigate = useNavigate()
  const { testnetEnabled } = useUserPrefs()

  const vaultId = location.pathname.match(/^\/vaults\/([^/]+)/)?.[1]
  const { data: vaults } = useSWR(vaultId ? "vaults" : null, fetchVaults)
  const vaultName = vaults?.find((v) => v.canisterId === vaultId)?.name

  const { isViewOnlyMode, viewOnlyAddress, viewOnlyAddressType } =
    useContext(ProfileContext)
  const [isRefreshing, setIsRefreshing] = useState(false)

  const isNftDetailsPage = /\/nfts\/[^/]+\/[^/]+/.test(location.pathname)

  const handleNavigateBack = () => {
    if (isNftDetailsPage && window.history.length > 1) {
      navigate(-1)
    } else {
      navigate({ pathname: backButtonPathname, search: location.search })
    }
  }

  const handleNavigateAddressBook = () => {
    navigate(ProfileConstants.addressBook)
  }

  const handleNavigateVaults = () => {
    navigate(ProfileConstants.vaults)
  }

  const handleNavigateMarketplace = () => {
    navigate(`${ProfileConstants.base}/${ProfileConstants.marketplace}`)
  }

  const handleNavigateDiscovery = () => {
    navigate(ProfileConstants.discovery)
  }

  const [hasUncompletedSwap, setHasUncompletedSwap] = useState(false)

  const tabs = useMemo(() => {
    return [
      {
        name: "Tokens",
        title: <>Tokens</>,
        path: `${ProfileConstants.base}/${ProfileConstants.tokens}`,
      },
      {
        name: "NFTs",
        title: <>NFTs</>,
        path: `${ProfileConstants.base}/${ProfileConstants.nfts}`,
      },
      {
        name: "Staking",
        title: <>Staking</>,
        path: `${ProfileConstants.base}/${ProfileConstants.staking}`,
      },
      {
        name: "Earn",
        title: <>Earn</>,
        path: `${ProfileConstants.base}/${ProfileConstants.earn}`,
      },
      {
        name: "Activity",
        title: <>Activity</>,
        path: `${ProfileConstants.base}/${ProfileConstants.activity}`,
        hasNotification: hasUncompletedSwap && !isViewOnlyMode,
      },
      {
        name: "Marketplace",
        title: <>Marketplace</>,
        path: `${ProfileConstants.base}/${ProfileConstants.marketplace}`,
      },
    ]
  }, [hasUncompletedSwap, isViewOnlyMode])

  useEffect(() => {
    if (isViewOnlyMode) return
    const checkTransactions = async () => {
      const transactions = await swapTransactionService.getTransactions()

      setHasUncompletedSwap(
        transactions.some((tx) => tx.getStage() !== SwapStage.Completed),
      )
    }

    checkTransactions()
  }, [isViewOnlyMode])

  const activeTab = useMemo(() => {
    return (
      tabs.find((tab) => location.pathname.startsWith(tab.path)) ?? { name: "" }
    )
  }, [location.pathname, tabs])
  const [isSyncEmailLoading, setIsSyncEmailLoading] = useState(false)
  const { profile } = useProfile()
  const { logout } = useAuthentication()

  const { data: tokens = [] } = useSWRWithTimestamp(
    isViewOnlyMode ? ["tokens", viewOnlyAddress] : "tokens",
    () => {
      if (!isViewOnlyMode) return fetchTokens()
      if (viewOnlyAddressType === "icp")
        return ftService.getIcpViewOnlyTokens(viewOnlyAddress!)
      if (viewOnlyAddressType === "btc") return ftService.getBtcViewOnlyTokens()
      return ftService.getEvmViewOnlyTokens(viewOnlyAddress!)
    },
    { revalidateOnFocus: false },
  )

  const { initedTokens } = useTokensInit(tokens)
  const { earnPositions, supportedTokens } = useSupplyPositions(
    initedTokens,
    viewOnlyAddress,
  )

  const btc = useMemo(() => {
    return initedTokens?.find(
      (token) => token.getTokenAddress() === BTC_NATIVE_ID,
    )
  }, [initedTokens])

  const eth = useMemo(() => {
    return initedTokens?.find(
      (token) => token.getTokenAddress() === ETH_NATIVE_ID,
    )
  }, [initedTokens])

  const { data: nfts } = useSWR("nftList", () => fetchNFTs(), {
    revalidateOnFocus: false,
  })

  const isReady = useMemo(() => {
    return (
      nfts &&
      Array.isArray(nfts?.items) &&
      initedTokens &&
      !!isWallet &&
      eth &&
      btc &&
      (earnPositions !== undefined || supportedTokens?.length === 0)
    )
  }, [nfts, initedTokens, isWallet, btc, eth, earnPositions, supportedTokens])

  const isViewOnly = isViewOnlyMode && viewOnlyAddress && viewOnlyAddressType

  const { data: fullUsdBalance, isLoading: isUsdLoading } = useSWR(
    isReady || (isViewOnly && initedTokens)
      ? isViewOnlyMode
        ? ["fullUsdValue", viewOnlyAddress]
        : "fullUsdValue"
      : null,
    async () => {
      if (isViewOnly) {
        const viewOnlyNfts = await nftService.getViewOnlyNFTs(
          viewOnlyAddress!,
          viewOnlyAddressType!,
        )
        const principal =
          viewOnlyAddressType === "icp"
            ? Principal.fromText(viewOnlyAddress!)
            : Principal.anonymous()
        return getFullUsdValue(
          viewOnlyNfts.items,
          initedTokens!,
          earnPositions!,
          principal,
        )
      }
      return getFullUsdValue(nfts?.items!, initedTokens!, earnPositions!)
    },
    { revalidateOnFocus: false },
  )

  const { data: discoveryApps } = useSWR(
    "discoveryApps",
    async () => icrc1OracleService.getDiscoveryApps(),
    { revalidateOnFocus: false },
  )

  const { data: promotionStatus } = useSWR(
    "promotionStatus",
    async () => promotionService.getStatus(),
    {
      revalidateOnFocus: false,
    },
  )

  const handleNavigatePromotedDapp = (url?: string) => {
    window.open(url, "_blank")
  }

  const dappSlide = useMemo(() => {
    if (!promotionStatus?.featured || !discoveryApps) return

    const dapp = discoveryApps.find(
      (app) => app.id === promotionStatus.featured?.appId,
    )

    return {
      id: "showPromotedDapp",
      title: dapp?.name || "",
      text: <div className="text-sm leading-[21px]">{dapp?.desc}</div>,
      image: PromotedDappBannerBg,
      isStoredInLocalStorage: false,
      actions: [
        {
          text: "Explore",
          type: "stroke" as ButtonType,
          classnames: "bg-white dark:!text-black border-0 w-full md:w-[120px]",
          handler: () => handleNavigatePromotedDapp(dapp?.url),
        },
      ],
    }
  }, [promotionStatus?.featured, discoveryApps])

  const {
    data: isEmailDeviceOutOfSyncWithII,
    mutate: refreshIsEmailDeviceOutOfSyncWithII,
  } = useSWRImmutable(
    profile?.anchor
      ? [profile.anchor.toString(), "isEmailDeviceOutOfSyncWithII"]
      : null,
    syncDeviceIIService.isEmailDeviceOutOfSyncWithII,
  )

  const syncEmailDeviceWithII = async (): Promise<void> => {
    setIsSyncEmailLoading(true)
    await syncDeviceIIService.syncEmailDeviceWithII()
    await refreshIsEmailDeviceOutOfSyncWithII()
    setIsSyncEmailLoading(false)
  }

  const globalServices = useContext(ProfileContext)

  const onSendClick = () => {
    globalServices.transferService.send({
      type: "ASSIGN_VAULTS_CANISTER",
      data: "",
    })
    globalServices.transferService.send({
      type: "ASSIGN_SOURCE_WALLET",
      data: "",
    })
    globalServices.transferService.send({
      type: "CHANGE_DIRECTION",
      data: ModalType.SEND,
    })
    globalServices.transferService.send({ type: "SHOW" })
  }

  const onReceiveClick = () => {
    globalServices.transferService.send({
      type: "ASSIGN_VAULTS_CANISTER",
      data: "",
    })
    globalServices.transferService.send({
      type: "ASSIGN_SOURCE_WALLET",
      data: "",
    })
    globalServices.transferService.send({
      type: "CHANGE_DIRECTION",
      data: ModalType.RECEIVE,
    })
    globalServices.transferService.send({ type: "SHOW" })
  }

  const onSwapClick = () => {
    globalServices.transferService.send({
      type: "ASSIGN_VAULTS_CANISTER",
      data: "",
    })
    globalServices.transferService.send({
      type: "ASSIGN_SOURCE_WALLET",
      data: "",
    })
    globalServices.transferService.send({
      type: "CHANGE_DIRECTION",
      data: ModalType.SWAP,
    })
    globalServices.transferService.send({
      type: "ASSIGN_SELECTED_TARGET_FT",
      data: "",
    })
    globalServices.transferService.send({ type: "SHOW" })
  }

  const onBtcSwapClick = () => {
    globalServices.transferService.send({
      type: "ASSIGN_VAULTS_CANISTER",
      data: "",
    })
    globalServices.transferService.send({
      type: "ASSIGN_SOURCE_WALLET",
      data: "",
    })
    globalServices.transferService.send({
      type: "CHANGE_DIRECTION",
      data: ModalType.SWAP,
    })
    globalServices.transferService.send({
      type: "ASSIGN_SELECTED_TARGET_FT",
      data: CKBTC_CANISTER_ID,
    })
    globalServices.transferService.send({ type: "SHOW" })
  }

  const onConvertClick = () => {
    globalServices.transferService.send({
      type: "ASSIGN_VAULTS_CANISTER",
      data: "",
    })
    globalServices.transferService.send({
      type: "ASSIGN_SOURCE_WALLET",
      data: "",
    })
    globalServices.transferService.send({
      type: "CHANGE_DIRECTION",
      data: ModalType.CONVERT,
    })
    globalServices.transferService.send({ type: "SHOW" })
  }

  const onStakeClick = () => {
    globalServices.transferService.send({
      type: "ASSIGN_VAULTS_CANISTER",
      data: "",
    })
    globalServices.transferService.send({
      type: "ASSIGN_SOURCE_WALLET",
      data: "",
    })
    globalServices.transferService.send({
      type: "CHANGE_DIRECTION",
      data: ModalType.STAKE,
    })
    globalServices.transferService.send({ type: "SHOW" })
  }

  const onBridgeClick = () => {
    globalServices.transferService.send({
      type: "ASSIGN_VAULTS_CANISTER",
      data: "",
    })
    globalServices.transferService.send({
      type: "ASSIGN_SOURCE_WALLET",
      data: "",
    })
    globalServices.transferService.send({
      type: "CHANGE_DIRECTION",
      data: ModalType.BRIDGE,
    })
    globalServices.transferService.send({ type: "SHOW" })
  }

  const onEarnClick = () => {
    globalServices.transferService.send({
      type: "ASSIGN_VAULTS_CANISTER",
      data: "",
    })
    globalServices.transferService.send({
      type: "ASSIGN_SOURCE_WALLET",
      data: "",
    })
    globalServices.transferService.send({
      type: "CHANGE_DIRECTION",
      data: ModalType.EARN,
    })
    globalServices.transferService.send({ type: "SHOW" })
  }

  const refreshPortfolio = useCallback(async () => {
    if (isRefreshing) return
    setIsRefreshing(true)

    switch (activeTab.name) {
      case "Tokens":
        await ttlCacheService.invalidate([
          INITED_TOKENS_CACHE_NAME,
          ICRC1_ORACLE_CACHE_NAME,
          ICRC1_REGISTRY_CACHE_NAME,
          EVM_BALANCE_CACHE_NAME,
          ERC20_TOKENS_LIST_CACHE_NAME,
          ERC20_TOKENS_CACHE_NAME,
          ERC20_BALANCES_CACHE_NAME,
        ])
        await mutate("tokens")
        await mutate("initedTokens")
        await mutate("ftUsdValue")
        break
      case "NFTs":
        await ttlCacheService.invalidate([
          ...ICP_NFT_CACHE_NAMES,
          EVM_NFTS_CACHE_NAME,
          EVM_NFT_FLOOR_PRICE_CACHE_NAME,
        ])
        await Promise.all([
          mutate("nftList"),
          mutate(
            (key) => typeof key === "string" && key.startsWith('["nftList"'),
          ),
        ])
        await mutate("nftTotalPrice")
        break
      case "Staking":
        await ttlCacheService.invalidate([STAKED_TOKENS_CACHE_NAME])
        await mutate("stakedTokens")
        break
      case "Earn":
        await ttlCacheService.invalidate([
          EARN_POSITIONS_CACHE_NAME,
          AAVE_SUPPORTED_TOKENS_CACHE_NAME,
        ])
        await mutate("aaveSupportedTokens")
        await mutate(
          (key) =>
            key === "earnPositions" ||
            (Array.isArray(key) && key[0] === "earnPositions"),
        )
        break
      case "Activity":
        await ttlCacheService.invalidate([
          EVM_ACTIVITIES_CACHE_NAME,
          EVM_ERC20_ACTIVITIES_CACHE_NAME,
          ACTIVITY_CACHE_NAME,
        ])
        await getAllActivity(
          PAGINATION_ITEMS,
          initedTokens ?? [],
          testnetEnabled,
        )
        await mutate(
          (key) => typeof key === "string" && key.startsWith('["activity"'),
        )
        break
    }

    await mutate("fullUsdValue")

    setIsRefreshing(false)
  }, [activeTab.name, isRefreshing, initedTokens, testnetEnabled])

  const isUsdBalanceLoading = isUsdLoading || !fullUsdBalance

  const bannerSlides: BannerSlide[] = [
    {
      id: "showBtcBanner",
      title: "Convert BTC to ckBTC",
      text: (
        <>
          <div className="text-sm leading-[18px] mb-4">
            ckBTC is wrapped Bitcoin on ICP and backed 1:1 with Bitcoin—fast,
            cheap, and powerful. Transfers take{" "}
            <span className="font-semibold">2 seconds</span> and cost{" "}
            <span className="font-semibold">less than $0.01.</span>
          </div>
          <div className="justify-between lg:flex">
            <ul className="text-sm leading-[18px] list-none !ml-0 mb-2 lg:mb-0">
              <li className="mb-2 list-none">• Trade runes on Odin.fun</li>
              <li className="list-none">• Send to friends & family</li>
            </ul>
            <ul className="text-sm leading-[18px] list-none !ml-0">
              <li className="mb-2 list-none">• Use across other ICP apps</li>
              <li className="list-none">• Convert 1:1 with BTC at any time</li>
            </ul>
          </div>
        </>
      ),
      image: BtcBannerBg,
      isStoredInLocalStorage: true,
      actions: [
        {
          text: "Convert BTC",
          type: "stroke",
          classnames: "bg-white dark:!text-black border-0 w-full md:w-[120px]",
          handler: onConvertClick,
        },
        {
          text: "Swap an ICP token for ckBTC",
          type: "ghost",
          classnames:
            "text-white dark:text-white border-white w-full md:w-[230px] hover:text-primaryButtonColor",
          handler: onBtcSwapClick,
        },
      ],
    },
    {
      id: "showIcpDappsBanner",
      title: "Explore dApps on ICP ecosystem",
      text: (
        <div className="text-sm leading-[21px]">
          Explore decentralized apps with transparent, near real-time data.
          Discover exciting dapps, complete quests to earn rewards, unravel
          trends, participate in airdrops, and explore additional opportunities
          including crypto gaming, NFTs, DeFi, AI tools, and SocialFi.
        </div>
      ),
      image: DappsBannerBg,
      isStoredInLocalStorage: true,
      actions: [
        {
          text: "Explore",
          type: "stroke",
          classnames: "bg-white dark:!text-black border-0 w-full md:w-[120px]",
          handler: handleNavigateDiscovery,
        },
      ],
    },
    {
      id: "showAddressBookBanner",
      title: "Simplify your transactions with Address Book",
      text: (
        <div className="text-sm leading-[21px]">
          You can now save addresses across ICP, Bitcoin, and EVM chains under a
          single, custom name, eliminating copy-paste anxiety and making sending
          crypto as easy as messaging a friend. You can initiate transfers with
          a simple tap, and rest assured that your funds will always reach the
          right destination.
        </div>
      ),
      image: AddressBookBannerBg,
      isStoredInLocalStorage: true,
      actions: [
        {
          text: "Explore",
          type: "stroke",
          classnames: "bg-white dark:!text-black border-0 w-full md:w-[120px]",
          handler: handleNavigateAddressBook,
        },
      ],
    },
    {
      id: "showVaultsBanner",
      title: "Vaults",
      text: (
        <div className="text-sm leading-[21px]">
          Vaults is the only way to securely manage assets without government
          intervention, trusting a corporation, or fearing wallet loss.
        </div>
      ),
      image: VaultsBannerBg,
      isStoredInLocalStorage: true,
      actions: [
        {
          text: "Explore",
          type: "stroke",
          classnames: "bg-white dark:!text-black border-0 w-full md:w-[120px]",
          handler: handleNavigateVaults,
        },
      ],
    },
    {
      id: "showMarketplaceBanner",
      title: "NFT Marketplace",
      text: (
        <div className="text-sm leading-[21px]">
          Browse ICP collections, list your assets for sale, and buy NFTs in
          just a few taps. Every trade settles in seconds with near-zero gas
          fees, all inside your self-custody wallet.
        </div>
      ),
      image: MarketplaceBannerBg,
      isStoredInLocalStorage: true,
      actions: [
        {
          text: "Explore",
          type: "stroke",
          classnames: "bg-white dark:!text-black border-0 w-full md:w-[120px]",
          handler: handleNavigateMarketplace,
        },
      ],
    },
  ]

  return (
    <div className={clsx("relative min-h-screen overflow-hidden", className)}>
      <ProfileHeader
        className={clsx("px-4 sm:px-[30px]", headerClassName)}
        isLoading={isSyncEmailLoading}
        isEmailOutOfSync={isEmailDeviceOutOfSyncWithII}
        syncEmail={syncEmailDeviceWithII}
        anchor={profile?.anchor}
        logout={logout}
        profileConstants={ProfileConstants}
        links={navigationPopupLinks}
        assetsLink={`${ProfileConstants.base}/${ProfileConstants.tokens}`}
        walletTheme={walletTheme}
        setWalletTheme={setWalletTheme}
        vaultName={vaultName}
      />
      {!isViewOnlyMode && <TransferModalCoordinator />}
      <div
        className={clsx(
          "relative z-1 px-[16px]",
          "sm:px-[30px]",
          "!block",
          isWallet && "pb-[130px] sm:pb-[90px]",
          containerClassName,
        )}
      >
        <section className={clsx("relative", className)}>
          <div
            className={clsx(
              "flex justify-between items-center leading-[40px]",
              showBackButton && !pageDescription && "mb-[30px]",
            )}
          >
            <div className="sticky left-0 flex items-center space-x-2">
              {showBackButton && (
                <ArrowButton
                  id={"backButton"}
                  buttonClassName="py-[7px] dark:hover:bg-zinc-700"
                  onClick={handleNavigateBack}
                  iconClassName="text-black dark:text-white"
                />
              )}
              <p
                className={clsx(
                  "text-[28px] leading-[32px] block dark:text-white",
                  titleClassNames,
                )}
                id={"page_title"}
              >
                {pageTitle}
              </p>
            </div>
            {icon &&
              onIconClick &&
              (() => {
                const Icon = icon
                return (
                  <>
                    {iconTooltip ? (
                      <Tooltip tip={iconTooltip}>
                        <Icon
                          id={iconId}
                          onClick={onIconClick}
                          className="cursor-pointer"
                        />
                      </Tooltip>
                    ) : (
                      <Icon
                        id={iconId}
                        onClick={onIconClick}
                        className="cursor-pointer"
                      />
                    )}
                  </>
                )
              })()}
            {headerMenu}
          </div>
          {pageDescription && (
            <div className="text-sm mt-[11px] leading-5 dark:text-white pl-[64px]">
              {pageDescription}
            </div>
          )}
          {isWallet && (
            <>
              <WalletProfileInfo
                usdBalance={isUsdBalanceLoading ? undefined : fullUsdBalance}
                isUsdLoading={isUsdBalanceLoading}
                onSendClick={onSendClick}
                onReceiveClick={onReceiveClick}
                onSwapClick={onSwapClick}
                onConvertClick={onConvertClick}
                onStakeClick={onStakeClick}
                onBridgeClick={onBridgeClick}
                onEarnClick={onEarnClick}
                refreshPortfolio={refreshPortfolio}
                isRefreshing={isRefreshing}
                address={
                  isViewOnlyMode
                    ? (viewOnlyAddress ?? "")
                    : authState.getUserIdData().publicKey
                }
              />
              {!isViewOnlyMode && (
                <BannerCarousel
                  slides={[...(dappSlide ? [dappSlide] : []), ...bannerSlides]}
                />
              )}
              <TabsSwitcher
                className="my-[30px] sm:overflow-x-visible overflow-x-auto overflow-y-hidden"
                tabClassName="!min-w-[100px] lg:!min-w-[150px]"
                tabs={tabs}
                activeTab={activeTab?.name}
                setActiveTab={(tabName) => {
                  const tab = tabs.find((t) => t.name === tabName)
                  if (tab)
                    navigate({ pathname: tab.path, search: location.search })
                }}
              />
            </>
          )}
          <Outlet />
          {children}
        </section>
      </div>
      <Loader isLoading={isLoading} />
    </div>
  )
}

export default ProfileTemplate
