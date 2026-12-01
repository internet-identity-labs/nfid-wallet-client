import { MetadataEntries } from "./canister-calls-helpers/interfaces"
import { GenericError } from "./exception-handler.service"

export const utilsService = {
  mapByKey<K, V>(getKey: (item: V) => K, items: V[]): Map<K, V> {
    return items.reduce((map, item) => {
      const keyValue = getKey(item)

      if (map.has(keyValue)) {
        throw new GenericError(`Duplicate entry for key ${keyValue}`)
      }

      map.set(keyValue, item)
      return map
    }, new Map<K, V>())
  },
}

export const getIcrc7TokenName = (
  tokenId: bigint,
  entries: MetadataEntries,
  collectionName: string,
): string => {
  const getText = (key: string) => {
    const entry = entries.find(([k]) => k === key)
    return entry && "Text" in entry[1] ? entry[1].Text : undefined
  }
  for (const key of ["icrc7:name", "name", "icrc97:name"]) {
    const v = getText(key)
    if (v) return v
  }
  return `${collectionName} #${tokenId}`
}

export const getIcrc7TokenImage = (
  entries: MetadataEntries,
): string | undefined => {
  const getText = (key: string) => {
    const entry = entries.find(([k]) => k === key)
    return entry && "Text" in entry[1] ? entry[1].Text : undefined
  }
  for (const key of ["icrc7:image", "image", "icrc7:thumbnail", "thumbnail"]) {
    const v = getText(key)
    if (v) return v
  }
  return undefined
}
