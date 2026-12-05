import type { CollectionAfterChangeHook, CollectionAfterDeleteHook } from 'payload'

import { notifyLibRevalidate } from '../utils/revalidateLib'

type SeriesDocLike = {
  slug?: string | null
  domain?: string | null
}

const buildSeriesTargets = (doc: SeriesDocLike | null | undefined) => {
  const paths: string[] = ['/', '/series', '/topics']
  const tags: string[] = ['lib-series']

  if (doc?.domain) {
    paths.push(`/topics/${doc.domain}`)
    tags.push(`lib-domain:${doc.domain}`)
  }
  if (doc?.slug) {
    paths.push(`/series/${doc.slug}`)
    tags.push(`lib-series:${doc.slug}`)
  }

  return { paths, tags }
}

export const revalidateLibSeries: CollectionAfterChangeHook = async ({
  doc,
  previousDoc,
  operation,
  req,
}) => {
  if (req.context?.disableRevalidate) return doc

  const current = doc as SeriesDocLike
  const previous = previousDoc as SeriesDocLike | undefined

  const currentTargets = buildSeriesTargets(current)
  const previousTargets = previous ? buildSeriesTargets(previous) : { paths: [], tags: [] }

  await notifyLibRevalidate(req.payload, {
    collection: 'lib-series',
    operation,
    slug: current.slug ?? undefined,
    paths: [...currentTargets.paths, ...previousTargets.paths],
    tags: [...currentTargets.tags, ...previousTargets.tags],
  })

  return doc
}

export const revalidateLibSeriesDelete: CollectionAfterDeleteHook = async ({ doc, req }) => {
  if (req.context?.disableRevalidate) return doc

  const deleted = doc as SeriesDocLike
  const { paths, tags } = buildSeriesTargets(deleted)

  await notifyLibRevalidate(req.payload, {
    collection: 'lib-series',
    operation: 'delete',
    slug: deleted.slug ?? undefined,
    paths,
    tags,
  })

  return doc
}
