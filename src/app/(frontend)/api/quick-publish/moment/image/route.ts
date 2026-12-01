import { timingSafeEqual } from 'node:crypto'
import { getPayload } from 'payload'
import config from '@payload-config'

export const runtime = 'nodejs'
export const dynamic = 'force-dynamic'

const MAX_IMAGE_BYTES = 8 * 1024 * 1024
const MAX_IMAGES = 4
const allowedImageTypes = new Set(['image/jpeg', 'image/png', 'image/webp'])

function authorized(request: Request) {
  const expected = process.env.MOMENT_PUBLISH_TOKEN
  const authorization = request.headers.get('authorization')
  if (!expected || !authorization?.startsWith('Bearer ')) return false

  const provided = Buffer.from(authorization.slice(7))
  const secret = Buffer.from(expected)
  return provided.length === secret.length && timingSafeEqual(provided, secret)
}

export async function POST(request: Request) {
  if (!authorized(request)) {
    return Response.json({ error: 'Unauthorized' }, { status: 401 })
  }

  try {
    const form = await request.formData()
    const momentID = Number(form.get('momentId'))
    const image = form.get('image')

    if (!Number.isSafeInteger(momentID) || momentID <= 0) {
      return Response.json({ error: 'A valid momentId is required' }, { status: 400 })
    }
    if (!(image instanceof File) || image.size === 0) {
      return Response.json({ error: 'An image file is required' }, { status: 400 })
    }
    if (image.size > MAX_IMAGE_BYTES) {
      return Response.json({ error: 'Image must be 8 MB or smaller' }, { status: 413 })
    }
    if (!allowedImageTypes.has(image.type)) {
      return Response.json(
        { error: 'Unsupported image format. Convert the photo to JPEG, PNG, or WebP first.' },
        { status: 415 },
      )
    }

    const payload = await getPayload({ config })
    const moment = await payload.findByID({
      collection: 'moments',
      id: momentID,
      depth: 0,
      overrideAccess: true,
    })
    const imageIDs = (moment.images ?? []).flatMap(({ image: relation }) => {
      if (typeof relation === 'number') return [relation]
      if (relation && typeof relation === 'object' && typeof relation.id === 'number') return [relation.id]
      return []
    })
    if (imageIDs.length >= MAX_IMAGES) {
      return Response.json({ error: `A moment can have up to ${MAX_IMAGES} images` }, { status: 413 })
    }

    const media = await payload.create({
      collection: 'media',
      locale: 'zh',
      overrideAccess: true,
      data: { alt: (moment.title || 'Moment').slice(0, 160) },
      file: {
        data: Buffer.from(await image.arrayBuffer()),
        mimetype: image.type,
        name: image.name || `moment-${Date.now()}`,
        size: image.size,
      },
    })

    await payload.update({
      collection: 'moments',
      id: momentID,
      overrideAccess: true,
      data: { images: [...imageIDs, media.id].map((id) => ({ image: id })) },
    })

    return Response.json({ momentId: momentID, imageId: media.id }, { status: 201 })
  } catch (error) {
    console.error('[quick-publish:moment:image] Failed to append image', error)
    return Response.json({ error: 'Could not attach image to moment' }, { status: 500 })
  }
}
