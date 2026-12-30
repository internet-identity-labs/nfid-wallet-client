import { memo, FC, useCallback, useState, useMemo } from "react"
import { NFIDTheme } from "frontend/App"
import { ProfileTemplate } from "@nfid-frontend/ui"
import { Vaults } from "packages/ui/src/organisms/vaults"
import { IconCmpRefresh } from "@nfid-frontend/ui"
import { useSWR, useSWRWithTimestamp } from "@nfid/swr"
import { ProfileConstants } from "frontend/apps/identity-manager/profile/routes"
import { nfidVaultsService } from "@nfid/integration"
import { ICP_CANISTER_ID } from "@nfid/integration/token/constants"
import { AccountIdentifier } from "@icp-sdk/canisters/ledger/icp"
import { fetchTokens } from "frontend/features/fungible-token/utils"
import { useIdentity } from "frontend/hooks/identity"
import { fetchVaults } from "./utils"
import { useNavigate } from "react-router-dom"
import { useTokensInit } from "packages/ui/src/organisms/send-receive/hooks/token-init"
import { FT } from "frontend/integration/ft/ft"

type VaultsPageProps = {
  walletTheme: NFIDTheme
  setWalletTheme: (theme: NFIDTheme) => void
}

const VaultsPage: FC<VaultsPageProps> = memo(
  ({ walletTheme, setWalletTheme }) => {
    const navigate = useNavigate()
    const { identity } = useIdentity()
    const [isRefreshing, setIsRefreshing] = useState(false)
    const principal = identity?.getPrincipal()

    const {
      data: vaults,
      isLoading,
      isValidating,
      mutate,
    } = useSWR(
      principal ? ["vaults", principal.toText()] : null,
      () => fetchVaults(principal!),
      { revalidateOnFocus: false },
    )

    const getPrice = useCallback(async () => {
      if (!identity) return
      return nfidVaultsService.getPrice(identity)
    }, [identity])

    const { data: tokens = [] } = useSWRWithTimestamp("tokens", fetchTokens, {
      revalidateOnFocus: false,
      revalidateOnMount: false,
    })

    const { initedTokens } = useTokensInit(tokens)

    const icpToken = useMemo(() => {
      if (!initedTokens) return undefined
      return initedTokens.find(
        (token: FT) => token.getTokenAddress() === ICP_CANISTER_ID,
      )
    }, [initedTokens])

    const handleRefresh = useCallback(async () => {
      if (!principal) return
      const address = AccountIdentifier.fromPrincipal({ principal }).toHex()
      setIsRefreshing(true)
      try {
        await nfidVaultsService.updateVaultsCache(address)
        await mutate()
      } finally {
        setIsRefreshing(false)
      }
    }, [principal, mutate])

    const createVault = useCallback(
      async (name: string) => {
        if (!identity) return
        const canisterId = await nfidVaultsService.createVault(name, identity)
        if (principal) {
          const address = AccountIdentifier.fromPrincipal({ principal }).toHex()
          await nfidVaultsService.updateVaultsCache(address)
        }
        mutate()
        navigate(`${ProfileConstants.vaults}/${canisterId.toText()}`)
      },
      [identity, navigate],
    )

    return (
      <ProfileTemplate
        showBackButton
        pageTitle="Vaults"
        className="dark:text-white font-inter"
        walletTheme={walletTheme}
        setWalletTheme={setWalletTheme}
        icon={IconCmpRefresh}
        onIconClick={handleRefresh}
      >
        <p className="text-sm text-gray-800 dark:text-zinc-200">
          Designed to give your blockchain assets the strongest protection
          against loss, theft, and seizure.
        </p>
        <Vaults
          vaults={vaults}
          isLoading={isLoading || isValidating || isRefreshing}
          createVault={createVault}
          getPrice={getPrice}
          icpToken={icpToken}
          links={ProfileConstants}
        />
      </ProfileTemplate>
    )
  },
)

export default VaultsPage
