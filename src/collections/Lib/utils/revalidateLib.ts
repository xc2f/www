import type { Payload } from 'payload'

export type LibRevalidatePayload = {
  collection: 'lib-entries' | 'lib-series' | 'lib-glossary'
  operation: 'create' | 'update' | 'delete'
  slug?: string
  paths: string[]
  tags: string[]
}

const dedupe = (items: string[]): string[] => Array.from(new Set(items.filter(Boolean)))

/**
 * Sends a cache revalidation webhook to the independent `lib` Next.js frontend.
 * Fails softly (logs warning) so a temporarily unavailable frontend never blocks CMS writes.
 */
export const notifyLibRevalidate = async (
  payload: Payload,
  body: LibRevalidatePayload,
): Promise<boolean> => {
  const webhookUrl = process.env.REVALIDATE_WEBHOOK_URL?.trim()
  if (!webhookUrl) {
    return false
  }

  const secret = process.env.REVALIDATE_WEBHOOK_SECRET?.trim()
  const normalized: LibRevalidatePayload = {
    ...body,
    paths: dedupe(body.paths),
    tags: dedupe(body.tags),
  }

  const headers: Record<string, string> = {
    'Content-Type': 'application/json',
  }
  if (secret) {
    headers['x-revalidate-secret'] = secret
    headers.Authorization = `Bearer ${secret}`
  }

  try {
    const response = await fetch(webhookUrl, {
      method: 'POST',
      headers,
      body: JSON.stringify(normalized),
      signal: AbortSignal.timeout(8_000),
    })

    if (!response.ok) {
      const responseText = await response.text().catch(() => '')
      payload.logger.warn(
        `Lib revalidate webhook returned ${response.status} for ${normalized.collection}: ${responseText}`,
      )
      return false
    }

    payload.logger.info(
      `Lib revalidate triggered (${normalized.collection}): paths=[${normalized.paths.join(', ')}]`,
    )
    return true
  } catch (error) {
    payload.logger.warn(
      `Lib revalidate webhook failed for ${normalized.collection}: ${
        error instanceof Error ? error.message : String(error)
      }`,
    )
    return false
  }
}
