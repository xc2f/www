export type ContentBlockLike = {
  blockType?: string | null
  anchor?: string | null
  en?: string | null
  zh?: string | null
  code?: string | null
  latex?: string | null
  translatorNote?: string | null
  caption?: string | null
  level?: string | null
  language?: string | null
  filename?: string | null
  variant?: string | null
  [key: string]: unknown
}

/**
 * Generates a URL-safe slug/anchor from an English or Chinese heading.
 * Prefers ASCII slugification; falls back to normalized CJK + alphanumeric.
 */
export const slugifyHeading = (text: string): string => {
  const trimmed = text.trim()
  if (!trimmed) return ''

  const ascii = trimmed
    .toLowerCase()
    .normalize('NFKD')
    .replace(/[\u0300-\u036f]/g, '')
    .replace(/[`*_~[\]()]/g, '')
    .replace(/[^a-z0-9\s-]/g, '')
    .trim()
    .replace(/[\s_-]+/g, '-')
    .replace(/^-+|-+$/g, '')

  if (ascii) return ascii

  // Fallback for pure CJK headings when no English heading is provided
  return trimmed
    .toLowerCase()
    .replace(/[^\u4e00-\u9fff\u3400-\u4dbfa-z0-9\s-]/g, '')
    .trim()
    .replace(/[\s_-]+/g, '-')
    .replace(/^-+|-+$/g, '')
}

/**
 * Ensures every `biHeading` block has a stable, unique `anchor`.
 * Respects manually set anchors; otherwise derives from `en`, then `zh`, then `section-N`.
 */
export const populateHeadingAnchors = <T extends ContentBlockLike>(blocks: T[]): T[] => {
  const used = new Map<string, number>()

  return blocks.map((block, index) => {
    if (block.blockType !== 'biHeading') return block

    const rawBase =
      (typeof block.anchor === 'string' && block.anchor.trim()) ||
      (typeof block.en === 'string' && slugifyHeading(block.en)) ||
      (typeof block.zh === 'string' && slugifyHeading(block.zh)) ||
      `section-${index + 1}`

    const base = slugifyHeading(rawBase) || `section-${index + 1}`
    const count = used.get(base) ?? 0
    used.set(base, count + 1)

    const uniqueAnchor = count === 0 ? base : `${base}-${count + 1}`

    if (block.anchor === uniqueAnchor) return block
    return {
      ...block,
      anchor: uniqueAnchor,
    }
  })
}
