/* eslint-disable @nx/enforce-module-boundaries */
import clsx from "clsx"
import { HTMLAttributes, FC, useState, useContext } from "react"
import { FT } from "src/integration/ft/ft"

import { Skeleton, IDropdownPosition } from "@nfid-frontend/ui"
import { ArrowPercentChange } from "@nfid-frontend/ui"
import {
  ChainId,
  isTestnetToken,
  CHAIN_NAME,
} from "@nfid/integration/token/icrc1/enum/enums"

import { IProfileConstants } from ".."
import { AssetDropdown } from "./asset-dropdown"
import { FavoriteButton } from "../../../molecules/favorite-button"
import { TokenIdentity } from "./token-identity"
import { SelectedToken } from "frontend/features/transfer-modal/types"
import { ProfileContext } from "frontend/provider"

interface ActiveTokenProps extends HTMLAttributes<HTMLDivElement> {
  token: FT
  tokens: FT[]
  profileConstants: IProfileConstants
  onSendClick: (value: SelectedToken) => void
  onSwapClick: (value: SelectedToken) => void
  onConvertToBtc: () => void
  onConvertToCkBtc: () => void
  onConvertToEth: () => void
  onConvertToCkEth: () => void
  onConvertToSepoliaEth: () => void
  onConvertToCkSepoliaEth: () => void
  onConvertToErc20: (tokenAddress: string) => void
  onConvertToCkErc20: (tokenAddress: string) => void
  onStakeClick: (value: SelectedToken) => void
  onBridgeClick: (value: SelectedToken) => void
  onEarnClick: (value: SelectedToken) => void
  setToken: (value: FT) => void
  dropdownPosition: IDropdownPosition
  loadingToken: FT | null
  hideZeroBalance?: boolean
  testnetEnabled?: boolean
  arbitrumEnabled?: boolean
  baseEnabled?: boolean
  polygonEnabled?: boolean
  /** Shown only when `onToggleFavorite` is passed. */
  isFavorite?: boolean
  onToggleFavorite?: (token: FT) => void
  aaveTokens?: FT[]
  isPrivateAccount?: boolean
  isVault?: boolean
  updateVault?: () => Promise<void>
}

export const ActiveToken: FC<ActiveTokenProps> = ({
  token,
  tokens,
  profileConstants,
  onSendClick,
  onSwapClick,
  onConvertToBtc,
  onConvertToCkBtc,
  onConvertToEth,
  onConvertToCkEth,
  onConvertToSepoliaEth,
  onConvertToCkSepoliaEth,
  onConvertToErc20,
  onConvertToCkErc20,
  onStakeClick,
  onBridgeClick,
  onEarnClick,
  setToken,
  dropdownPosition,
  loadingToken,
  hideZeroBalance,
  testnetEnabled,
  arbitrumEnabled,
  baseEnabled,
  polygonEnabled,
  aaveTokens,
  isPrivateAccount = false,
  isVault,
  updateVault,
  isFavorite = false,
  onToggleFavorite,
  ...props
}) => {
  const [isTokenProcessed, setIsTokenProcessed] = useState(false)
  const { isViewOnlyMode } = useContext(ProfileContext)
  const tokenRateDayChange = token.getTokenRateDayChangePercent()
  const balance = token.getTokenBalance()
  const usdBalance = token.getUSDBalanceFormatted(true)
  const tokenPrice = token.getTokenRateFormatted("1", false)

  if (!testnetEnabled && isTestnetToken(token.getChainId())) return null
  if (!arbitrumEnabled && token.getChainId() === ChainId.ARB) return null
  if (!baseEnabled && token.getChainId() === ChainId.BASE) return null
  if (!polygonEnabled && token.getChainId() === ChainId.POL) return null

  if (hideZeroBalance && balance === BigInt(0) && token.isHideable())
    return null

  return (
    <tr
      id={`token_${token.getTokenName().replace(/\s+/g, "")}_${token.getChainId()}`}
      {...props}
      className={clsx(
        "group hover:bg-gray-50 hover:dark:bg-zinc-800 transition duration-200 relative",
        "after:absolute after:bg-gray-50 dark:after:bg-zinc-800 after:w-[30px] after:h-full after:right-[-30px]",
        "before:absolute before:bg-gray-50 dark:before:bg-zinc-800 before:w-[30px] before:h-full before:left-[-30px]",
        "after:opacity-0 hover:after:opacity-100 after:transition after:duration-200",
        "before:opacity-0 hover:before:opacity-100 before:transition before:duration-200",
        "after:hidden before:hidden sm:after:block sm:before:block",
        {
          "opacity-30": isTokenProcessed || loadingToken === token,
        },
      )}
    >
      <td className="py-[10px] sm:py-0 sm:h-16 pr-[10px] sm:pr-[30px] flex-grow min-w-0 sm:w-auto">
        <div className="flex items-center min-w-0 gap-2">
          {onToggleFavorite && (
            <FavoriteButton
              id={`token_${token.getTokenSymbol()}_${token.getChainId()}_favorite`}
              isFavorite={isFavorite}
              itemName={token.getTokenSymbol()}
              onToggle={() => onToggleFavorite(token)}
            />
          )}
          <TokenIdentity
            token={token}
            onConvertToBtc={onConvertToBtc}
            onConvertToCkBtc={onConvertToCkBtc}
            onStakeClick={onStakeClick}
            onConvertToCkEth={onConvertToCkEth}
            onConvertToEth={onConvertToEth}
            withActions={!isViewOnlyMode && !isVault}
            onConvertToSepoliaEth={onConvertToSepoliaEth}
            onConvertToCkSepoliaEth={onConvertToCkSepoliaEth}
            onConvertToErc20={onConvertToErc20}
            onConvertToCkErc20={onConvertToCkErc20}
          />
        </div>
      </td>
      {!isVault ? (
        <>
          <td
            id={`token_${token
              .getTokenCategoryFormatted()
              .replace(/\s/g, "")}_${token.getChainId()}_category`}
            className="hidden md:table-cell pr-[10px] min-w-[120px] dark:text-white"
          >
            {token.getTokenCategoryFormatted()}
          </td>
          <td className="pr-[10px] hidden md:table-cell min-w-[120px] dark:text-white">
            {tokenPrice === undefined ? (
              <Skeleton className={clsx("max-w-full h-[10px] w-[100px]")} />
            ) : tokenPrice !== null ? (
              <div>
                <div
                  id={`token_${token.getTokenName().replace(/\s/g, "")}_${token.getChainId()}_price`}
                >
                  {tokenPrice}
                </div>
                {tokenRateDayChange && (
                  <ArrowPercentChange
                    value={tokenRateDayChange?.value || "0"}
                    positive={tokenRateDayChange?.positive}
                  />
                )}
              </div>
            ) : (
              "Not listed"
            )}
          </td>
        </>
      ) : (
        <td
          id={`token_${token
            .getTokenCategoryFormatted()
            .replace(/\s/g, "")}_${token.getChainId()}_network`}
          className="hidden md:table-cell pr-[10px] min-w-[120px] dark:text-white"
        >
          {CHAIN_NAME[token.getChainId()]}
        </td>
      )}
      <td
        id={`token_${token.getTokenName().replace(/\s/g, "")}_${token.getChainId()}_balance`}
        className="pr-[10px] text-right md:text-left pr-[10px] flex-grow min-w-0 sm:w-auto min-w-[120px] text-xs sm:text-sm"
      >
        {balance === undefined ? (
          <Skeleton className={clsx("max-w-full h-[10px] w-[100px]")} />
        ) : (
          <p className="flex items-center justify-end md:justify-start dark:text-white">
            <span
              className="overflow-hidden text-right text-ellipsis whitespace-nowrap"
              style={{
                maxWidth:
                  window.innerWidth < 430
                    ? "80px"
                    : window.innerWidth >= 768 && window.innerWidth < 1024
                      ? "120px"
                      : "none",
              }}
            >
              {token.getTokenBalanceFormatted() || "0"}
            </span>
            &nbsp;
            <span>{token.getTokenSymbol()}</span>
          </p>
        )}
        <p className="text-xs md:hidden text-secondary dark:text-white">
          &nbsp;
          {usdBalance === undefined ? (
            <Skeleton
              className={clsx("max-w-full h-[10px] w-[50px] ml-auto")}
            />
          ) : usdBalance === null ? (
            "Not listed"
          ) : (
            usdBalance
          )}
        </p>
      </td>
      <td
        id={`token_${token.getTokenName().replace(/\s/g, "")}_usd`}
        className="pr-[10px] hidden md:table-cell pr-[10px] dark:text-white"
      >
        {usdBalance === undefined ? (
          <Skeleton className={clsx("max-w-full h-[10px] w-[100px]")} />
        ) : usdBalance === null ? (
          "Not listed"
        ) : (
          usdBalance
        )}
      </td>
      <td
        className="w-[24px] min-w-[30px] lg:min-w-[50px] lg:ps-[25px]"
        id={`${token.getTokenName()}_options`}
      >
        {!isViewOnlyMode && !isPrivateAccount && (
          <AssetDropdown
            token={token}
            tokens={tokens}
            profileConstants={profileConstants}
            onSendClick={onSendClick}
            onSwapClick={onSwapClick}
            onConvertToBtc={onConvertToBtc}
            onConvertToCkBtc={onConvertToCkBtc}
            onConvertToEth={onConvertToEth}
            onConvertToCkEth={onConvertToCkEth}
            onConvertToSepoliaEth={onConvertToSepoliaEth}
            onConvertToCkSepoliaEth={onConvertToCkSepoliaEth}
            onConvertToErc20={onConvertToErc20}
            onConvertToCkErc20={onConvertToCkErc20}
            onStakeClick={onStakeClick}
            onBridgeClick={onBridgeClick}
            onEarnClick={onEarnClick}
            setToken={setToken}
            dropdownPosition={dropdownPosition}
            setIsTokenProcessed={setIsTokenProcessed}
            isTokenProcessed={isTokenProcessed || loadingToken === token}
            isEarnSupported={aaveTokens?.some(
              (t) =>
                t.getTokenAddress() === token.getTokenAddress() &&
                t.getChainId() === token.getChainId(),
            )}
            isVault={isVault}
            updateVault={updateVault}
          />
        )}
      </td>
    </tr>
  )
}
