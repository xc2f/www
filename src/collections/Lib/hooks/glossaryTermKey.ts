import type { CollectionBeforeValidateHook } from 'payload'

/**
 * Normalizes `enTerm` / `zhTerm` and computes composite uniqueness key `termKey` (`${domain}:${enTerm.toLowerCase()}`),
 * ensuring the same English term can exist across different domains while remaining unique within each domain.
 */
export const populateGlossaryTermKey: CollectionBeforeValidateHook = ({ data, originalDoc }) => {
  if (!data) return data

  if (typeof data.enTerm === 'string') {
    data.enTerm = data.enTerm.trim()
  }
  if (typeof data.zhTerm === 'string') {
    data.zhTerm = data.zhTerm.trim()
  }

  const domain = typeof data.domain === 'string' ? data.domain : originalDoc?.domain
  const enTerm = typeof data.enTerm === 'string' ? data.enTerm : originalDoc?.enTerm

  if (domain && enTerm) {
    data.termKey = `${domain}:${String(enTerm).trim().toLowerCase()}`
  }

  return data
}
