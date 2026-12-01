import { timingSafeEqual } from 'node:crypto'
import { getPayload } from 'payload'
import config from '@payload-config'

export const runtime = 'nodejs'
export const dynamic = 'force-dynamic'

const MAX_IMAGE_BYTES = 8 * 1024 * 1024
const MAX_IMAGES = 4
const allowedImageTypes = new Set(['image/jpeg', 'image/png', 'image/webp'])
const moods = ['happy', 'calm', 'thoughtful', 'tired', 'sad', 'energized', 'content', 'neutral'] as const

function authorized(request: Request) {
  const expected = process.env.MOMENT_PUBLISH_TOKEN
  const authorization = request.headers.get('authorization')
  if (!expected || !authorization?.startsWith('Bearer ')) return false

  const provided = Buffer.from(authorization.slice(7))
  const secret = Buffer.from(expected)
  return provided.length === secret.length && timingSafeEqual(provided, secret)
}

function lexicalText(text: string) {
  return {
    root: {
      type: 'root',
      version: 1,
      direction: null,
      format: '',
      indent: 0,
      children: text.split(/\r?\n/).filter(Boolean).map((line) => ({
        type: 'paragraph',
        version: 1,
        direction: null,
        format: '',
        indent: 0,
        children: [{ type: 'text', version: 1, text: line, format: 0, detail: 0, mode: 'normal', style: '' }],
      })),
    },
  } as const
}

export async function POST(request: Request) {
  if (!authorized(request)) {
    return Response.json({ error: 'Unauthorized' }, { status: 401 })
  }

  try {
    const form = await request.formData()
    const content = String(form.get('content') ?? '').trim()
    const title = String(form.get('title') ?? '').trim()
    const mood = String(form.get('mood') ?? 'neutral')

    if (!content) return Response.json({ error: 'content is required' }, { status: 400 })
    if (content.length > 10_000 || title.length > 200) {
      return Response.json({ error: 'Content or title is too long' }, { status: 413 })
    }
    if (!(moods as readonly string[]).includes(mood)) {
      return Response.json({ error: 'Invalid mood' }, { status: 400 })
    }

    const payload = await getPayload({ config })
    const images = form.getAll('image').filter((value): value is File => value instanceof File && value.size > 0)
    if (images.length > MAX_IMAGES) {
      return Response.json({ error: `You can attach up to ${MAX_IMAGES} images` }, { status: 413 })
    }

    const imageIDs: number[] = []
    for (const image of images) {
      if (image.size > MAX_IMAGE_BYTES) {
        return Response.json({ error: 'Image must be 8 MB or smaller' }, { status: 413 })
      }
      if (!allowedImageTypes.has(image.type)) {
        return Response.json(
          { error: 'Unsupported image format. Convert the photo to JPEG, PNG, or WebP first.' },
          { status: 415 },
        )
      }

      const media = await payload.create({
        collection: 'media',
        locale: 'zh',
        overrideAccess: true,
        data: { alt: title || content.slice(0, 160) },
        file: {
          data: Buffer.from(await image.arrayBuffer()),
          mimetype: image.type,
          name: image.name || `moment-${Date.now()}`,
          size: image.size,
        },
      })
      imageIDs.push(media.id)
    }

    const moment = await payload.create({
      collection: 'moments',
      locale: 'zh',
      overrideAccess: true,
      draft: false,
      data: {
        title: title || undefined,
        slug: '',
        content: lexicalText(content),
        mood: mood as (typeof moods)[number],
        publishedAt: new Date().toISOString(),
        _status: 'published',
        ...(imageIDs.length ? { images: imageIDs.map((image) => ({ image })) } : {}),
      },
    })

    return Response.json({ id: moment.id, slug: moment.slug, publishedAt: moment.publishedAt }, { status: 201 })
  } catch (error) {
    console.error('[quick-publish:moment] Failed to publish moment', error)
    return Response.json({ error: 'Could not publish moment' }, { status: 500 })
  }
}
