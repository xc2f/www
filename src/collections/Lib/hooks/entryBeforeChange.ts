import type { CollectionBeforeChangeHook } from 'payload'

import { populateHeadingAnchors, type ContentBlockLike } from '../utils/anchor'
import { generateLibAiSummary, isLibAiConfigured } from '../utils/aiSummary'
import { normalizeBlocksEmphasis, normalizeMarkdownEmphasis } from '../utils/normalizeEmphasis'
import { calculateReadingTime } from '../utils/readingTime'

export const libEntryBeforeChange: CollectionBeforeChangeHook = async ({
  data,
  originalDoc,
  req,
}) => {
  if (!data) return data

  // 1. Normalize emphasis, heading anchors & calculate reading time
  if (typeof data.title === 'string') {
    data.title = normalizeMarkdownEmphasis(data.title)
  }

  const rawBlocks = (data.contentBlocks ?? originalDoc?.contentBlocks) as
    | ContentBlockLike[]
    | undefined

  if (Array.isArray(data.contentBlocks)) {
    data.contentBlocks = populateHeadingAnchors(
      normalizeBlocksEmphasis(data.contentBlocks as ContentBlockLike[]),
    )
  }

  const effectiveBlocks = (data.contentBlocks ?? rawBlocks) as ContentBlockLike[] | undefined
  data.readingTime = calculateReadingTime(effectiveBlocks)

  // 2. Auto-populate publishedAt on first publish
  if (data._status === 'published' && !data.publishedAt && !originalDoc?.publishedAt) {
    data.publishedAt = new Date().toISOString()
  }

  // 3. AI Summary pre-generation
  const currentAiSummary = (data.aiSummary ?? {}) as {
    regenerateFlag?: boolean | null
    tldr?: string | null
    prerequisites?: { text: string }[] | null
    keyTakeaways?: { heading: string; detail: string }[] | null
  }
  const previousAiSummary = (originalDoc?.aiSummary ?? {}) as typeof currentAiSummary

  const effectiveTldr =
    currentAiSummary.tldr !== undefined ? currentAiSummary.tldr : previousAiSummary.tldr
  const hasTldr = typeof effectiveTldr === 'string' && effectiveTldr.trim().length > 0
  const wantsRegenerate = Boolean(currentAiSummary.regenerateFlag)
  const isPublishingWithoutTldr = data._status === 'published' && !hasTldr

  const shouldGenerate =
    !req.context?.skipAiSummary && (wantsRegenerate || isPublishingWithoutTldr)

  if (shouldGenerate) {
    if (!isLibAiConfigured()) {
      req.payload.logger.warn(
        'Lib AI summary skipped: neither LIB_AI_API_KEY nor TRANSLATION_API_KEY is configured.',
      )
      if (wantsRegenerate) {
        data.aiSummary = {
          ...previousAiSummary,
          ...currentAiSummary,
          regenerateFlag: false,
        }
      }
      return data
    }

    try {
      const title = String(data.title ?? originalDoc?.title ?? '')
      const domain = (data.domain ?? originalDoc?.domain ?? null) as string | null
      const generated = await generateLibAiSummary({
        title,
        domain,
        contentBlocks: effectiveBlocks,
      })

      if (generated) {
        data.aiSummary = {
          ...previousAiSummary,
          ...currentAiSummary,
          tldr: generated.tldr,
          prerequisites: generated.prerequisites,
          keyTakeaways: generated.keyTakeaways,
          regenerateFlag: false,
        }
        if (generated.difficulty) {
          const effectiveDifficulty = data.difficulty ?? originalDoc?.difficulty
          if (wantsRegenerate || !effectiveDifficulty || effectiveDifficulty === 'intermediate') {
            data.difficulty = generated.difficulty
          }
        }
      } else if (wantsRegenerate) {
        data.aiSummary = {
          ...previousAiSummary,
          ...currentAiSummary,
          regenerateFlag: false,
        }
      }
    } catch (error) {
      req.payload.logger.error(
        `Lib AI summary generation failed: ${error instanceof Error ? error.message : String(error)}`,
      )
      if (wantsRegenerate) {
        data.aiSummary = {
          ...previousAiSummary,
          ...currentAiSummary,
          regenerateFlag: false,
        }
      }
    }
  } else if (wantsRegenerate && req.context?.skipAiSummary) {
    data.aiSummary = {
      ...previousAiSummary,
      ...currentAiSummary,
      regenerateFlag: false,
    }
  }

  return data
}
