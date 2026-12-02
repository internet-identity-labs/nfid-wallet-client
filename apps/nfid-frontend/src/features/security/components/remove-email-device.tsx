import React, { useState } from "react"

import { Button, IconCmpTrash, ModalComponent } from "@nfid-frontend/ui"
import { Spinner } from "packages/ui/src/atoms/spinner"

interface RemoveEmailDeviceProps {
  onRemoveEmail: () => Promise<void>
}

export const RemoveEmailDevice: React.FC<RemoveEmailDeviceProps> = ({
  onRemoveEmail,
}) => {
  const [isModalVisible, setIsModalVisible] = useState(false)
  const [isLoading, setIsLoading] = useState(false)

  const handleConfirm = async () => {
    setIsLoading(true)
    try {
      await onRemoveEmail()
      setIsModalVisible(false)
    } finally {
      setIsLoading(false)
    }
  }

  return (
    <div>
      <IconCmpTrash
        onClick={() => setIsModalVisible(true)}
        className="w-6 text-gray-400 cursor-pointer dark:text-zinc-500 hover:opacity-50"
      />
      <ModalComponent
        isVisible={isModalVisible}
        onClose={() => setIsModalVisible(false)}
        className="p-5 w-[95%] md:w-[450px] z-[100] lg:rounded-xl"
      >
        <p className="text-2xl font-bold">Remove email sign in</p>
        <p className="pr-1 mt-3 text-sm">
          You will no longer be able to sign in with your email address. Make
          sure you have a passkey and recovery phrase to access your account.
        </p>
        <p className="mt-3 text-sm">
          Are you sure you want to remove your email sign-in method?
        </p>
        <div className="flex items-center justify-end space-x-2.5 mt-5">
          <Button
            type="stroke"
            onClick={() => setIsModalVisible(false)}
            className="min-w-[100px]"
          >
            Cancel
          </Button>
          <Button
            className="min-w-[100px]"
            type="red"
            onClick={handleConfirm}
            disabled={isLoading}
            iconEnd={isLoading ? <Spinner /> : null}
          >
            Remove
          </Button>
        </div>
      </ModalComponent>
    </div>
  )
}
