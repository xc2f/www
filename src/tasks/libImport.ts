import type { TaskConfig } from 'payload'

import type { LibDomain } from '@/collections/Lib/constants'
import { markdownToImportBlocks } from '@/collections/Lib/importer/englishBlocks'
import { fetchGitHubMarkdownSources } from '@/collections/Lib/importer/githubSource'
import { extractMarkdownFromHtml } from '@/collections/Lib/importer/htmlToMarkdown'
import { extractGlossaryCandidates } from '@/collections/Lib/importer/extractGlossary'
import { reviewAndRepairLibBlocks } from '@/collections/Lib/importer/reviewBlocks'
import { translateLibBlocks } from '@/collections/Lib/importer/translateBlocks'
import type { ContentBlockLike } from '@/collections/Lib/utils/anchor'
import { slugifyHeading } from '@/collections/Lib/utils/anchor'

type ImportCandidate = {
  title: string
  originalTitle: string
  slug: string
  sourceUrl: string
  author?: string
  publishedDate?: string
  markdown: string
}

const slugFromUrl = (url: string, title: string): string => {
  try {
    const parsed = new URL(url)
    const lastSeg = parsed.pathname.split('/').filter(Boolean).pop() ?? ''
    const cleaned = lastSeg
      .replace(/\.(html?|mdx?|php|aspx?)$/i, '')
      .toLowerCase()
      .replace(/[^a-z0-9]+/g, '-')
      .replace(/^-+|-+$/g, '')
    if (cleaned) return cleaned
  } catch {
    // ignore URL parse fallback
  }
  return slugifyHeading(title) || `entry-${Date.now().toString(36)}`
}

const fetchWebArticleCandidate = async (url: string): Promise<ImportCandidate> => {
  const response = await fetch(url, {
    headers: {
      'User-Agent': 'Mozilla/5.0 (compatible; xc2f-lib-importer/1.0)',
      Accept: 'text/html,application/xhtml+xml,text/markdown,text/plain',
    },
    signal: AbortSignal.timeout(25_000),
  })

  if (!response.ok) {
    throw new Error(`抓取网页失败 (${response.status}): ${url}`)
  }

  const contentType = response.headers.get('content-type') ?? ''
  const raw = await response.text()

  if (contentType.includes('text/markdown') || contentType.includes('text/plain')) {
    const title = slugFromUrl(url, 'Imported Article').replace(/-/g, ' ')
    return {
      title,
      originalTitle: title,
      slug: slugFromUrl(url, title),
      sourceUrl: url,
      markdown: raw,
    }
  }

  const extracted = extractMarkdownFromHtml(raw)
  return {
    title: extracted.title,
    originalTitle: extracted.title,
    slug: slugFromUrl(url, extracted.title),
    sourceUrl: url,
    author: extracted.author,
    publishedDate: extracted.publishedDate,
    markdown: extracted.markdown,
  }
}

export const importLibSourceTask: TaskConfig<'import-lib-source'> = {
  slug: 'import-lib-source',
  retries: 2,
  inputSchema: [
    { name: 'mode', type: 'text', required: true },
    { name: 'sourceUrl', type: 'text', required: true },
    { name: 'domain', type: 'text', required: true },
    { name: 'entryType', type: 'text', required: true },
    { name: 'seriesId', type: 'number' },
    { name: 'sectionGroup', type: 'text' },
    { name: 'autoTranslate', type: 'checkbox' },
    { name: 'maxFiles', type: 'number' },
    { name: 'stripTwoslash', type: 'checkbox' },
  ],
  outputSchema: [
    { name: 'createdCount', type: 'number', required: true },
    { name: 'skippedCount', type: 'number', required: true },
    { name: 'queuedTranslations', type: 'number', required: true },
    { name: 'entryIds', type: 'json' },
  ],
  handler: async ({ input, req }) => {
    const mode = input.mode === 'github' ? 'github' : 'url'
    const sourceUrl = String(input.sourceUrl ?? '').trim()
    const domain = String(input.domain ?? 'cs') as LibDomain
    const entryType = input.entryType === 'tutorial' ? 'tutorial' : 'article'
    const seriesId = typeof input.seriesId === 'number' ? input.seriesId : undefined
    const sectionGroup = typeof input.sectionGroup === 'string' ? input.sectionGroup.trim() : undefined
    const autoTranslate = Boolean(input.autoTranslate)
    const maxFiles = typeof input.maxFiles === 'number' ? input.maxFiles : 20
    const stripTwoslash = Boolean(input.stripTwoslash)

    if (!sourceUrl) {
      throw new Error('sourceUrl is required')
    }

    let candidates: ImportCandidate[] = []
    if (mode === 'github') {
      const files = await fetchGitHubMarkdownSources(sourceUrl, maxFiles)
      candidates = files.map((file) => ({
        title: file.title,
        originalTitle: file.title,
        slug: file.slug,
        sourceUrl: file.sourceUrl,
        author: file.author,
        publishedDate: file.publishedDate,
        markdown: file.markdown,
      }))
    } else {
      candidates = [await fetchWebArticleCandidate(sourceUrl)]
    }

    const entryIds: number[] = []
    let skippedCount = 0
    let queuedTranslations = 0

    for (let idx = 0; idx < candidates.length; idx += 1) {
      const candidate = candidates[idx]!

      // Idempotency: skip if an entry with the same slug or sourceUrl already exists
      const existing = await req.payload.find({
        collection: 'lib-entries',
        draft: true,
        limit: 1,
        depth: 0,
        where: {
          or: [
            { slug: { equals: candidate.slug } },
            { 'sourceMeta.sourceUrl': { equals: candidate.sourceUrl } },
          ],
        },
        req,
      })

      if (existing.docs.length > 0) {
        skippedCount += 1
        continue
      }

      const contentBlocks = markdownToImportBlocks(candidate.markdown, {
        stripTwoslash,
        sourceUrl: candidate.sourceUrl,
      })
      if (contentBlocks.length === 0) {
        skippedCount += 1
        continue
      }

      const created = await req.payload.create({
        collection: 'lib-entries',
        draft: true,
        data: {
          title: candidate.title,
          slug: candidate.slug,
          domain,
          entryType,
          ...(entryType === 'tutorial' && seriesId ? { series: seriesId } : {}),
          ...(entryType === 'tutorial' && sectionGroup ? { sectionGroup } : {}),
          ...(entryType === 'tutorial' ? { chapterOrder: (idx + 1) * 10 } : {}),
          contentBlocks: contentBlocks as never,
          sourceMeta: {
            originalTitle: candidate.originalTitle,
            sourceUrl: candidate.sourceUrl,
            ...(candidate.author ? { author: candidate.author } : {}),
            ...(candidate.publishedDate ? { publishedDate: candidate.publishedDate } : {}),
          },
        },
        context: {
          skipAiSummary: true,
          disableRevalidate: true,
        },
        req,
      })

      entryIds.push(created.id)

      if (autoTranslate) {
        await req.payload.jobs.queue({
          task: 'translate-lib-entry' as never,
          input: { entryId: created.id } as never,
          req,
        })
        queuedTranslations += 1
      }
    }

    return {
      output: {
        createdCount: entryIds.length,
        skippedCount,
        queuedTranslations,
        entryIds,
      },
    }
  },
}

export const translateLibEntryTask: TaskConfig<'translate-lib-entry'> = {
  slug: 'translate-lib-entry',
  retries: 3,
  inputSchema: [{ name: 'entryId', type: 'number', required: true }],
  outputSchema: [
    { name: 'entryId', type: 'number', required: true },
    { name: 'translatedSegments', type: 'number', required: true },
    { name: 'extractedGlossaryCount', type: 'number', required: true },
    { name: 'reviewFixedCount', type: 'number', required: true },
    { name: 'reviewRemainingIssues', type: 'json' },
  ],
  handler: async ({ input, req }) => {
    const entryId = Number(input.entryId)
    if (!Number.isFinite(entryId)) {
      throw new Error('Invalid entryId')
    }

    const doc = await req.payload.findByID({
      collection: 'lib-entries',
      id: entryId,
      draft: true,
      depth: 0,
      req,
    })

    if (!doc) {
      throw new Error(`lib-entries #${entryId} not found`)
    }

    // Only use human-approved (published) glossary terms to guide translation
    const publishedGlossary = await req.payload.find({
      collection: 'lib-glossary',
      where: {
        and: [{ domain: { equals: doc.domain } }, { _status: { equals: 'published' } }],
      },
      limit: 200,
      depth: 0,
      req,
    })

    const glossaryHints = publishedGlossary.docs.map((item) => ({
      enTerm: item.enTerm,
      zhTerm: item.zhTerm,
      keepOriginal: item.keepOriginal,
    }))

    const blocks = (doc.contentBlocks ?? []) as ContentBlockLike[]
    const isDraft = doc._status !== 'published'
    const result = await translateLibBlocks({
      title: doc.title,
      domain: doc.domain,
      blocks,
      glossary: glossaryHints,
      onBatchComplete: async ({ title: partialTitle, blocks: partialBlocks, batchIndex, totalBatches }) => {
        // Persist intermediate checkpoints so long articles resume seamlessly if a later batch fails
        const isLastBatch = batchIndex >= totalBatches - 1
        if (isLastBatch) return
        const shouldCheckpoint = totalBatches <= 4 || (batchIndex + 1) % 2 === 0
        if (!shouldCheckpoint) return

        await req.payload.update({
          collection: 'lib-entries',
          id: entryId,
          draft: isDraft,
          data: {
            title: partialTitle,
            contentBlocks: partialBlocks as never,
          },
          context: {
            skipAiSummary: true,
            disableRevalidate: true,
          },
          req,
        })
      },
    })

    // Two-layer automated review: deterministic linter + targeted LLM repair (soft-fail)
    let finalTitle = result.title
    let finalBlocks = result.blocks
    let reviewFixedCount = 0
    let reviewRemainingIssues: string[] = []

    try {
      const review = await reviewAndRepairLibBlocks({
        title: finalTitle,
        originalTitle: doc.sourceMeta?.originalTitle ?? null,
        domain: doc.domain,
        blocks: finalBlocks,
        glossary: glossaryHints,
      })
      finalTitle = review.title
      finalBlocks = review.blocks
      reviewFixedCount = review.fixedCount
      reviewRemainingIssues = review.remainingIssues.slice(0, 10).map((issue) => {
        const loc = issue.target === 'title' ? '标题' : `区块 #${issue.target + 1}`
        return `[${loc}] ${issue.message}`
      })
    } catch (error) {
      req.payload.logger.warn(
        `Automated review skipped for entry #${entryId}: ${
          error instanceof Error ? error.message : String(error)
        }`,
      )
    }

    if (result.translatedSegments > 0 || reviewFixedCount > 0) {
      await req.payload.update({
        collection: 'lib-entries',
        id: entryId,
        draft: doc._status !== 'published',
        data: {
          title: finalTitle,
          contentBlocks: finalBlocks as never,
        },
        context: {
          skipAiSummary: true,
          disableRevalidate: true,
        },
        req,
      })
    }

    // Extract candidate glossary terms as drafts for human review (soft-fail)
    let extractedGlossaryCount = 0
    if (result.translatedSegments > 0) {
      try {
        const allDomainGlossary = await req.payload.find({
          collection: 'lib-glossary',
          draft: true,
          where: { domain: { equals: doc.domain } },
          limit: 500,
          depth: 0,
          req,
        })
        const existingTerms = allDomainGlossary.docs.map((item) => item.enTerm)
        const existingKeySet = new Set(
          allDomainGlossary.docs.map(
            (item) => item.termKey ?? `${doc.domain}:${item.enTerm.trim().toLowerCase()}`,
          ),
        )

        const candidates = await extractGlossaryCandidates({
          title: finalTitle,
          domain: doc.domain,
          blocks: finalBlocks,
          existingTerms,
        })

        for (const candidate of candidates) {
          const termKey = `${doc.domain}:${candidate.enTerm.trim().toLowerCase()}`
          if (existingKeySet.has(termKey)) continue

          await req.payload.create({
            collection: 'lib-glossary',
            draft: true,
            data: {
              domain: doc.domain,
              enTerm: candidate.enTerm,
              zhTerm: candidate.zhTerm,
              shortDefinition: candidate.shortDefinition,
              keepOriginal: candidate.keepOriginal,
              sourceEntry: entryId,
            },
            context: { disableRevalidate: true },
            req,
          })
          existingKeySet.add(termKey)
          extractedGlossaryCount += 1
        }
      } catch (error) {
        req.payload.logger.warn(
          `Glossary candidate extraction skipped for entry #${entryId}: ${
            error instanceof Error ? error.message : String(error)
          }`,
        )
      }
    }

    return {
      output: {
        entryId,
        translatedSegments: result.translatedSegments,
        extractedGlossaryCount,
        reviewFixedCount,
        reviewRemainingIssues,
      },
    }
  },
}
