import { FC, useCallback, useContext } from "react"
import { useParams } from "react-router-dom"

import { ProfileTemplate } from "@nfid-frontend/ui"
import { VaultPortfolio } from "packages/ui/src/organisms/vaults/portfolio"

import { NFIDTheme } from "frontend/App"
import { useIdentity } from "frontend/hooks/identity"
import { DelegationIdentity } from "@dfinity/identity"
import { fetchVaultDetails, fetchVaultInitedTokens } from "../utils"
import { useSWR } from "@nfid/swr"
import { ProfileConstants } from "frontend/apps/identity-manager/profile/routes"
import { portfolioService } from "frontend/integration/portfolio-balance/portfolio-service"
import {
  ModalType,
  SelectedToken,
} from "frontend/features/transfer-modal/types"
import { ProfileContext } from "frontend/provider"
import { storageWithTtl } from "@nfid/client-db"
import { authState } from "@nfid/integration"
import { Icrc1Pair } from "@nfid/integration/token/icrc1/icrc1-pair/impl/Icrc1-pair"
import { ICRC1_ORACLE_CACHE_NAME } from "@nfid/integration/token/icrc1/service/icrc1-oracle-service"

export type VaultPortfolioProps = {
  walletTheme: NFIDTheme
  setWalletTheme: (theme: NFIDTheme) => void
}

const VaultPortfolioPage: FC<VaultPortfolioProps> = ({
  walletTheme,
  setWalletTheme,
}) => {
  const { vaultId } = useParams<{ vaultId: string }>()
  const { identity } = useIdentity()
  const globalServices = useContext(ProfileContext)

  const {
    data: vault,
    isLoading,
    mutate: updateVault,
  } = useSWR(
    vaultId && identity ? `vault-details-${vaultId}` : null,
    () => fetchVaultDetails(vaultId!, identity! as DelegationIdentity),
    { revalidateOnFocus: false },
  )

  const {
    data: vaultTokens,
    isLoading: isTokensLoading,
    mutate,
  } = useSWR(
    vaultId && identity ? ["vaultInitedTokens", vaultId] : null,
    () => fetchVaultInitedTokens(vaultId!, identity! as DelegationIdentity),
    { revalidateOnFocus: false },
  )

  const initedTokens = vaultTokens?.initedTokens ?? []
  const allTokens = vaultTokens?.allTokens ?? []

  const { data: usdBalance, isLoading: isUsdLoading } = useSWR(
    initedTokens.length ? ["vaultUsdBalance", vaultId] : null,
    () => portfolioService.getVaultPortfolioUSDBalance(initedTokens),
    { revalidateOnFocus: false },
  )

  const updateTokens = useCallback(async () => {
    await updateVault()
    mutate()
  }, [updateVault, mutate])

  const onFetch = async (ledgerID: string, indexID: string) => {
    const userRootPrincipalId = authState.getUserIdData().userId
    const icrc1Pair = new Icrc1Pair(ledgerID, indexID)
    return await Promise.all([
      icrc1Pair.validateIfExists(userRootPrincipalId),
      icrc1Pair.validateStandard(),
      icrc1Pair.validateIndexCanister(),
    ]).then(() => icrc1Pair.getMetadata())
  }

  const onSubmitIcrc1Pair = async (ledgerID: string, indexID: string) => {
    const icrc1Pair = new Icrc1Pair(
      ledgerID,
      indexID !== "" ? indexID : undefined,
    )
    await icrc1Pair.storeSelf()
    await storageWithTtl.remove(ICRC1_ORACLE_CACHE_NAME)
    await updateTokens()
  }

  const onSendClick = (selectedToken: SelectedToken) => {
    globalServices.transferService.send({
      type: "ASSIGN_VAULTS_CANISTER",
      data: vaultId || "",
    })
    globalServices.transferService.send({
      type: "ASSIGN_SOURCE_WALLET",
      data: "",
    })
    globalServices.transferService.send({
      type: "ASSIGN_SELECTED_FT",
      data: selectedToken,
    })
    globalServices.transferService.send({
      type: "CHANGE_TOKEN_TYPE",
      data: "ft",
    })
    globalServices.transferService.send({
      type: "CHANGE_DIRECTION",
      data: ModalType.SEND,
    })
    globalServices.transferService.send({ type: "SHOW" })
  }

  return (
    <ProfileTemplate
      pageTitle="Portfolio"
      showBackButton
      backButtonPathname={`${ProfileConstants.vaults}/${vaultId}`}
      walletTheme={walletTheme}
      setWalletTheme={setWalletTheme}
      className="w-full z-[1] mb-[22px]"
    >
      <VaultPortfolio
        isLoading={isLoading || !identity}
        isTokensLoading={isTokensLoading}
        isUsdLoading={isUsdLoading || isTokensLoading}
        usdBalance={usdBalance}
        tokens={initedTokens}
        allTokens={allTokens}
        vault={vault?.state}
        updateVault={updateTokens}
        onSendClick={onSendClick}
        onFetch={onFetch}
        onSubmitIcrc1Pair={onSubmitIcrc1Pair}
      />
    </ProfileTemplate>
  )
}

export default VaultPortfolioPage
