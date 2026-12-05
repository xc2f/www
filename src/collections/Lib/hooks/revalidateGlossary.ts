import type { CollectionAfterChangeHook, CollectionAfterDeleteHook } from 'payload'

import { notifyLibRevalidate } from '../utils/revalidateLib'

type GlossaryDocLike = {
  domain?: string | null
  enTerm?: string | null
  _status?: string | null
}

const buildGlossaryTargets = (doc: GlossaryDocLike | null | undefined) => {
  const paths: string[] = ['/glossary']
  const tags: string[] = ['lib-glossary']

  if (doc?.domain) {
    paths.push(`/topics/${doc.domain}`)
    tags.push(`lib-domain:${doc.domain}`)
  }

  return { paths, tags }
}

export const revalidateLibGlossary: CollectionAfterChangeHook = async ({
  doc,
  previousDoc,
  operation,
  req,
}) => {
  if (req.context?.disableRevalidate) return doc

  const current = doc as GlossaryDocLike
  const previous = previousDoc as GlossaryDocLike | undefined

  const isPublished = current._status === 'published'
  const wasPublished = previous?._status === 'published'
  if (!isPublished && !wasPublished) return doc

  const currentTargets = isPublished ? buildGlossaryTargets(current) : { paths: [], tags: [] }
  const previousTargets = wasPublished ? buildGlossaryTargets(previous) : { paths: [], tags: [] }

  await notifyLibRevalidate(req.payload, {
    collection: 'lib-glossary',
    operation,
    slug: current.enTerm ?? undefined,
    paths: [...currentTargets.paths, ...previousTargets.paths],
    tags: [...currentTargets.tags, ...previousTargets.tags],
  })

  return doc
}

export const revalidateLibGlossaryDelete: CollectionAfterDeleteHook = async ({ doc, req }) => {
  if (req.context?.disableRevalidate) return doc

  const deleted = doc as GlossaryDocLike
  if (deleted._status && deleted._status !== 'published') return doc
  const { paths, tags } = buildGlossaryTargets(deleted)

  await notifyLibRevalidate(req.payload, {
    collection: 'lib-glossary',
    operation: 'delete',
    slug: deleted.enTerm ?? undefined,
    paths,
    tags,
  })

  return doc
}
