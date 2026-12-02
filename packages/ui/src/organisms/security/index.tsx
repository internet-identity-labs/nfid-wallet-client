import clsx from "clsx"
import ProfileContainer from "packages/ui/src/atoms/profile-container/Container"
import { FC, JSX } from "react"

import { IconCmpWarning, Table } from "@nfid-frontend/ui"

import { A } from "../../atoms/custom-link"

export interface SecurityProps {
  primarySignInElement: JSX.Element
  toggleElement: JSX.Element
  addPasskeyElement: JSX.Element
  renderPasskeys: () => JSX.Element
  renderRecoveryOptions: () => JSX.Element
  renderRemoveAccount: () => JSX.Element
  showCreatePasskeyOnCanister?: string
}

export const Security: FC<SecurityProps> = ({
  primarySignInElement,
  toggleElement,
  addPasskeyElement,
  renderPasskeys,
  renderRecoveryOptions,
  renderRemoveAccount,
  showCreatePasskeyOnCanister,
}) => {
  return (
    <>
      <ProfileContainer
        title="Login info"
        subTitle="Primary method of signing in"
        className="my-[20px] sm:my-[30px] p-[20px] sm:p-[30px] dark:text-white"
        innerClassName="!px-0"
        titleClassName="!px-0"
      >
        {primarySignInElement}
      </ProfileContainer>
      <ProfileContainer
        className="p-[20px] sm:p-[30px] dark:text-white"
        innerClassName="!px-0"
        titleClassName="!px-0"
        title={
          <>
            <span>Self-sovereign mode</span>
            {toggleElement}
          </>
        }
        subTitle={
          <span>
            Use biometric authentication or external USB keys to make NFID
            Wallet access impossible without a Passkey.
            <br />
            <br />
            Passkeys and email authentication can both be used when
            self-sovereign mode is disabled.
          </span>
        }
      >
        <Table
          className="w-full !min-w-full"
          theadClassName="h-[40px]"
          tableHeader={
            <tr className="text-sm text-gray-400 dark:text-zinc-500 text-bold">
              <th>Passkeys</th>
              <th className="hidden sm:table-cell">Created</th>
              <th className="hidden sm:table-cell">Last activity</th>
              <th className="w-[18px]"></th>
              <th className="w-6"></th>
            </tr>
          }
        >
          {renderPasskeys()}
        </Table>
        {showCreatePasskeyOnCanister && (
          <div
            className={clsx(
              "px-4 sm:px-[30px] h-[64px] bg-warningBgColor dark:bg-[#F973161A] rounded-[12px]",
              "flex items-center my-[20px]",
            )}
          >
            <IconCmpWarning className="text-orange-900 dark:text-amber-600 w-[24px] h-[24px] mr-[10px]" />
            <p className="text-sm text-orange-900 dark:text-amber-600">
              Please create a passkey on{" "}
              {showCreatePasskeyOnCanister && (
                <A href={showCreatePasskeyOnCanister} target="_blank">
                  {showCreatePasskeyOnCanister}
                </A>
              )}{" "}
              for additional security and URL access redundancy.
            </p>
          </div>
        )}
        {addPasskeyElement}
      </ProfileContainer>
      <ProfileContainer
        className="mt-[20px] mb-[120px] sm:my-[30px] p-[20px] sm:p-[30px] dark:text-white"
        innerClassName="!px-0"
        titleClassName="!px-0"
        title="Recovery options"
        subTitle="Access your account even if you lose access to all other authentication factors."
      >
        {renderRecoveryOptions()}
      </ProfileContainer>
      <ProfileContainer
        className="mt-[20px] mb-[120px] sm:my-[30px] p-[20px] sm:p-[30px] dark:text-white !border-red-200"
        innerClassName="!px-0"
        titleClassName="!px-0 text-red-600"
        subtitleClassName="!text-red-500"
        title="Remove account"
        subTitle="You will permanently lose access to this account, all crypto assets stored inside it, and any active funds connected to external dApps."
      >
        {renderRemoveAccount()}
      </ProfileContainer>
    </>
  )
}
