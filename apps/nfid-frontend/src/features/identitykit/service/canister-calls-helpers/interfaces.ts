export interface DefaultMetadata {
  balance: number
  address: string
}

export interface ICRC2Metadata {
  symbol: string
  decimals: number
  fee: string
  amount: string
  balance: string
  address: string
}

export interface TransferMetadata {
  toAddress: string
  memo?: string
  amount: string
  balance: string
  isInsufficientBalance: boolean
  usdRate?: string
  address: string
  symbol: string
  decimals: number
  fee: string
  total: string
}

export type MetadataEntries = Array<
  [string, { Text?: string } & Record<string, unknown>]
>

export interface ICRC7TransferMetadata {
  collectionName: string
  collectionLogo?: string
  tokenId: string
  tokenName: string
  tokenImage?: string
  toAddress: string
  sender: string
  tokens?: Array<{ tokenId: string; tokenName: string; tokenImage?: string }>
}
