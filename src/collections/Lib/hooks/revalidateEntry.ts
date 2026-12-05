import type {
  CollectionAfterChangeHook,
  CollectionAfterDeleteHook,
  PayloadRequest,
} from 'payload'

import { notifyLibRevalidate } from '../utils/revalidateLib'

type EntryDocLike = {
  slug?: string | null
  domain?: string | null
  entryType?: string | null
  series?: number | string | { id?: number | string; slug?: string | null } | null
  _status?: string | null
}

const resolveSeriesSlug = async (
  series: EntryDocLike['series'],
  req: PayloadRequest,
): Promise<string | null> => {
  if (!series) return null
  if (typeof series === 'object' && typeof series.slug === 'string' && series.slug) {
    return series.slug
  }

  const seriesId = typeof series === 'object' ? series.id : series
  if (seriesId === undefined || seriesId === null) return null

  try {
    const found = (await req.payload.findByID({
      collection: 'lib-series' as never,
      id: seriesId,
      depth: 0,
      req,
    })) as { slug?: string | null } | null
    return found?.slug ?? null
  } catch {
    return null
  }
}

const buildEntryTargets = async (doc: EntryDocLike | null | undefined, req: PayloadRequest) => {
  const paths: string[] = []
  const tags: string[] = ['lib-entries']

  if (!doc) return { paths, tags }

  paths.push('/', '/topics')
  if (doc.domain) {
    paths.push(`/topics/${doc.domain}`)
    tags.push(`lib-domain:${doc.domain}`)
  }

  if (doc.entryType === 'tutorial') {
    paths.push('/series')
    const seriesSlug = await resolveSeriesSlug(doc.series, req)
    if (seriesSlug) {
      paths.push(`/series/${seriesSlug}`)
      tags.push(`lib-series:${seriesSlug}`)
      if (doc.slug) {
        paths.push(`/series/${seriesSlug}/${doc.slug}`)
      }
    }
  } else {
    paths.push('/articles')
    if (doc.slug) {
      paths.push(`/articles/${doc.slug}`)
    }
  }

  if (doc.slug) {
    tags.push(`lib-entry:${doc.slug}`)
  }

  return { paths, tags }
}

export const revalidateLibEntry: CollectionAfterChangeHook = async ({
  doc,
  previousDoc,
  operation,
  req,
}) => {
  if (req.context?.disableRevalidate) return doc

  const current = doc as EntryDocLike
  const previous = previousDoc as EntryDocLike | undefined

  const isPublished = current._status === 'published'
  const wasPublished = previous?._status === 'published'

  if (!isPublished && !wasPublished) return doc

  const paths: string[] = []
  const tags: string[] = []

  if (isPublished) {
    const currentTargets = await buildEntryTargets(current, req)
    paths.push(...currentTargets.paths)
    tags.push(...currentTargets.tags)
  }

  if (wasPublished) {
    const previousTargets = await buildEntryTargets(previous, req)
    paths.push(...previousTargets.paths)
    tags.push(...previousTargets.tags)
  }

  await notifyLibRevalidate(req.payload, {
    collection: 'lib-entries',
    operation,
    slug: current.slug ?? previous?.slug ?? undefined,
    paths,
    tags,
  })

  return doc
}

export const revalidateLibEntryDelete: CollectionAfterDeleteHook = async ({ doc, req }) => {
  if (req.context?.disableRevalidate) return doc

  const deleted = doc as EntryDocLike
  if (deleted._status && deleted._status !== 'published') return doc

  const { paths, tags } = await buildEntryTargets(deleted, req)

  await notifyLibRevalidate(req.payload, {
    collection: 'lib-entries',
    operation: 'delete',
    slug: deleted.slug ?? undefined,
    paths,
    tags,
  })

  return doc
}
