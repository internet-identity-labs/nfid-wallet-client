import React, { useState } from "react"

import { Button, IconCmpTrash, ModalComponent } from "@nfid-frontend/ui"
import { Spinner } from "packages/ui/src/atoms/spinner"

interface RemoveEmailDeviceProps {
  onRemoveEmail: () => Promise<void>
  email: string
}

export const RemoveEmailDevice: React.FC<RemoveEmailDeviceProps> = ({
  onRemoveEmail,
  email,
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
        <p className="text-2xl font-bold leading-[26px]">
          Remove email address
        </p>
        <p className="my-5 text-sm">
          Are you sure you want to remove {email} as one of your sign-in
          methods?
        </p>
        <div className="flex items-center gap-2.5">
          <Button
            type="stroke"
            onClick={() => setIsModalVisible(false)}
            className="flex-[1_1_0%] sm:flex-1 min-w-0"
          >
            Cancel
          </Button>
          <Button
            className="flex-[2_1_0%] sm:flex-1 min-w-0"
            type="red"
            onClick={handleConfirm}
            disabled={isLoading}
            iconEnd={isLoading ? <Spinner /> : null}
          >
            Remove email address
          </Button>
        </div>
      </ModalComponent>
    </div>
  )
}
