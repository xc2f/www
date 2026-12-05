import { getPayload, type Payload } from 'payload'
import { afterAll, afterEach, beforeAll, describe, expect, it, vi } from 'vitest'

import { GET as payloadRestGet } from '@/app/(payload)/api/[...slug]/route'
import { parseBilingualMarkdown } from '@/collections/Lib/markdownImporter'
import { calculateReadingTime } from '@/collections/Lib/utils/readingTime'
import config from '@/payload.config'

let payload: Payload

describe('Lib bilingual markdown importer & reading time', () => {
  it('parses bilingual headings, paragraphs, translator notes, code, math, and callouts', () => {
    const md = `
## 线性变换 | Linear Transformations

矩阵本质上描述了空间的线性变换，记作 $T(\\mathbf{v}) = A\\mathbf{v}$。

A matrix fundamentally describes a linear transformation of space, written as $T(\\mathbf{v}) = A\\mathbf{v}$.

译者注：本文默认采用列向量右乘约定。

$$
T(\\mathbf{v}) = A\\mathbf{v}
$$

\`\`\`ts:src/math/matrix.ts
export const dot = (a: number[], b: number[]) =>
  a.reduce((sum, val, i) => sum + val * b[i], 0)
\`\`\`

> [!WARNING]
> 在 WebGPU 中矩阵默认按列主序存储。
>
> In WebGPU, matrices are stored in column-major order by default.

### 小结
### Summary
`
    const blocks = parseBilingualMarkdown(md)

    expect(blocks).toHaveLength(6)

    expect(blocks[0]).toMatchObject({
      blockType: 'biHeading',
      level: 'h2',
      zh: '线性变换',
      en: 'Linear Transformations',
      anchor: 'linear-transformations',
    })

    expect(blocks[1]).toMatchObject({
      blockType: 'biParagraph',
      zh: expect.stringContaining('矩阵本质上描述了空间的线性变换'),
      en: expect.stringContaining('A matrix fundamentally describes'),
      translatorNote: '本文默认采用列向量右乘约定。',
    })

    expect(blocks[2]).toMatchObject({
      blockType: 'mathBlock',
      latex: 'T(\\mathbf{v}) = A\\mathbf{v}',
    })

    expect(blocks[3]).toMatchObject({
      blockType: 'codeBlock',
      language: 'ts',
      filename: 'src/math/matrix.ts',
      code: expect.stringContaining('export const dot'),
    })

    expect(blocks[4]).toMatchObject({
      blockType: 'callout',
      variant: 'warning',
      zh: expect.stringContaining('WebGPU'),
      en: expect.stringContaining('column-major'),
    })

    expect(blocks[5]).toMatchObject({
      blockType: 'biHeading',
      level: 'h3',
      zh: '小结',
      en: 'Summary',
      anchor: 'summary',
    })

    expect(calculateReadingTime(blocks)).toBeGreaterThanOrEqual(1)
  })

  it('returns 0 reading time for empty contentBlocks', () => {
    expect(calculateReadingTime([])).toBe(0)
    expect(calculateReadingTime(undefined)).toBe(0)
  })
})

describe('Lib CMS collections, hooks, and REST API', () => {
  const createdSeriesIds: (number | string)[] = []
  const createdEntryIds: (number | string)[] = []
  const createdGlossaryIds: (number | string)[] = []

  const savedEnv = {
    LIB_AI_API_KEY: process.env.LIB_AI_API_KEY,
    LIB_AI_BASE_URL: process.env.LIB_AI_BASE_URL,
    LIB_AI_MODEL: process.env.LIB_AI_MODEL,
    REVALIDATE_WEBHOOK_URL: process.env.REVALIDATE_WEBHOOK_URL,
    REVALIDATE_WEBHOOK_SECRET: process.env.REVALIDATE_WEBHOOK_SECRET,
  }

  beforeAll(async () => {
    const payloadConfig = await config
    payload = await getPayload({ config: payloadConfig })
  })

  afterEach(() => {
    vi.restoreAllMocks()
    process.env.LIB_AI_API_KEY = savedEnv.LIB_AI_API_KEY
    process.env.LIB_AI_BASE_URL = savedEnv.LIB_AI_BASE_URL
    process.env.LIB_AI_MODEL = savedEnv.LIB_AI_MODEL
    process.env.REVALIDATE_WEBHOOK_URL = savedEnv.REVALIDATE_WEBHOOK_URL
    process.env.REVALIDATE_WEBHOOK_SECRET = savedEnv.REVALIDATE_WEBHOOK_SECRET
  })

  afterAll(async () => {
    for (const id of createdEntryIds) {
      await payload
        .delete({ collection: 'lib-entries', id, context: { disableRevalidate: true } })
        .catch(() => {})
    }
    for (const id of createdSeriesIds) {
      await payload
        .delete({ collection: 'lib-series', id, context: { disableRevalidate: true } })
        .catch(() => {})
    }
    for (const id of createdGlossaryIds) {
      await payload
        .delete({ collection: 'lib-glossary', id, context: { disableRevalidate: true } })
        .catch(() => {})
    }
  })

  it('supports cross-domain identical English terms in lib-glossary while blocking same-domain duplicates', async () => {
    const suffix = Date.now().toString(36)
    const term = `Normal-${suffix}`

    const graphicsTerm = await payload.create({
      collection: 'lib-glossary',
      data: {
        enTerm: term,
        domain: 'graphics',
        zhTerm: '法线',
        shortDefinition: '垂直于表面的单位向量',
        keepOriginal: false,
      },
      context: { disableRevalidate: true },
    })
    createdGlossaryIds.push(graphicsTerm.id)

    const mathTerm = await payload.create({
      collection: 'lib-glossary',
      data: {
        enTerm: term,
        domain: 'math',
        zhTerm: '正态',
        shortDefinition: '高斯分布相关的统计性质',
        keepOriginal: false,
      },
      context: { disableRevalidate: true },
    })
    createdGlossaryIds.push(mathTerm.id)

    expect(graphicsTerm.termKey).toBe(`graphics:${term.toLowerCase()}`)
    expect(mathTerm.termKey).toBe(`math:${term.toLowerCase()}`)

    // Same domain + case-insensitive duplicate must fail
    await expect(
      payload.create({
        collection: 'lib-glossary',
        data: {
          enTerm: term.toLowerCase(),
          domain: 'graphics',
          zhTerm: '重复法线',
        },
        context: { disableRevalidate: true },
      }),
    ).rejects.toThrow()
  })

  it('auto-calculates readingTime, heading anchors, AI summary, and fires revalidate webhook on publish', async () => {
    const suffix = Date.now().toString(36)
    const webhookCalls: { url: string; headers: Record<string, string>; body: unknown }[] = []

    process.env.LIB_AI_API_KEY = 'test-ai-key'
    process.env.LIB_AI_BASE_URL = 'https://mock-llm.local/v1'
    process.env.LIB_AI_MODEL = 'mock-model'
    process.env.REVALIDATE_WEBHOOK_URL = 'https://lib.xc2f.com/api/revalidate'
    process.env.REVALIDATE_WEBHOOK_SECRET = 'top-secret'

    vi.spyOn(globalThis, 'fetch').mockImplementation(async (input, init) => {
      const url = typeof input === 'string' ? input : input.toString()

      if (url.includes('mock-llm.local')) {
        return new Response(
          JSON.stringify({
            choices: [
              {
                message: {
                  content: JSON.stringify({
                    tldr: '本文系统讲解了 WebGPU 渲染管线中的矩阵变换与法线空间转换。',
                    prerequisites: ['线性代数基础', '了解 GPU 着色器'],
                    keyTakeaways: [
                      {
                        heading: '法线矩阵需使用逆转置',
                        detail: '非均匀缩放下直接使用模型矩阵会破坏法线与表面的正交性。',
                      },
                    ],
                  }),
                },
              },
            ],
          }),
          { status: 200, headers: { 'Content-Type': 'application/json' } },
        )
      }

      if (url.includes('lib.xc2f.com/api/revalidate')) {
        webhookCalls.push({
          url,
          headers: (init?.headers ?? {}) as Record<string, string>,
          body: JSON.parse(String(init?.body ?? '{}')),
        })
        return new Response(JSON.stringify({ revalidated: true }), {
          status: 200,
          headers: { 'Content-Type': 'application/json' },
        })
      }

      throw new Error(`Unexpected fetch to ${url}`)
    })

    const series = await payload.create({
      collection: 'lib-series',
      data: {
        title: `WebGPU 实战 ${suffix}`,
        slug: `webgpu-guide-${suffix}`,
        domain: 'graphics',
        seriesType: 'tutorial',
        status: 'ongoing',
        description: '从零理解现代图形管线',
        sectionGroups: [{ title: '基础篇' }],
      },
      context: { disableRevalidate: true },
    })
    createdSeriesIds.push(series.id)

    // 1. Create draft entry first -> should NOT trigger AI summary or revalidate webhook
    const draft = await payload.create({
      collection: 'lib-entries',
      draft: true,
      data: {
        title: `法线变换原理 ${suffix}`,
        slug: `normal-transform-${suffix}`,
        domain: 'graphics',
        entryType: 'tutorial',
        series: series.id,
        sectionGroup: '基础篇',
        chapterOrder: 10,
        difficulty: 'deep',
        tags: ['WebGPU', 'Linear Algebra'],
        contentBlocks: [
          {
            blockType: 'biHeading',
            level: 'h2',
            zh: '为什么需要逆转置矩阵',
            en: 'Why Inverse Transpose Matrix',
          },
          {
            blockType: 'biParagraph',
            zh: '当模型经历非均匀缩放时，直接用模型矩阵变换法线会导致法线不再垂直于切平面。',
            en: 'Under non-uniform scaling, transforming normals directly with the model matrix breaks orthogonality.',
          },
          {
            blockType: 'mathBlock',
            latex: '\\mathbf{n}^{\\prime} = (M^{-1})^T \\mathbf{n}',
          },
        ],
      },
    })
    createdEntryIds.push(draft.id)

    expect(draft._status).toBe('draft')
    expect(draft.readingTime).toBeGreaterThanOrEqual(1)
    expect(draft.contentBlocks?.[0]?.blockType).toBe('biHeading')
    if (draft.contentBlocks?.[0]?.blockType === 'biHeading') {
      expect(draft.contentBlocks[0].anchor).toBe('why-inverse-transpose-matrix')
    }
    expect(draft.aiSummary?.tldr).toBeFalsy()
    expect(webhookCalls).toHaveLength(0)

    // Public read must NOT return draft
    const publicBeforePublish = await payload.find({
      collection: 'lib-entries',
      where: { slug: { equals: `normal-transform-${suffix}` } },
      overrideAccess: false,
    })
    expect(publicBeforePublish.docs).toHaveLength(0)

    // 2. Publish entry -> triggers AI summary + revalidate webhook
    const published = await payload.update({
      collection: 'lib-entries',
      id: draft.id,
      data: {
        _status: 'published',
      },
    })

    expect(published._status).toBe('published')
    expect(published.publishedAt).toBeTruthy()
    expect(published.aiSummary?.tldr).toContain('WebGPU')
    expect(published.aiSummary?.prerequisites).toHaveLength(2)
    expect(published.aiSummary?.keyTakeaways).toHaveLength(1)
    expect(published.aiSummary?.regenerateFlag).toBe(false)

    expect(webhookCalls).toHaveLength(1)
    expect(webhookCalls[0]?.headers['x-revalidate-secret']).toBe('top-secret')
    expect(webhookCalls[0]?.body).toMatchObject({
      collection: 'lib-entries',
      paths: expect.arrayContaining([
        '/',
        '/topics',
        '/topics/graphics',
        '/series',
        `/series/webgpu-guide-${suffix}`,
        `/series/webgpu-guide-${suffix}/normal-transform-${suffix}`,
      ]),
    })

    // 3. Verify REST API output for lib-series, lib-entries, lib-glossary
    const entriesRes = await payloadRestGet(
      new Request(
        `http://localhost:3000/api/lib-entries?where[slug][equals]=normal-transform-${suffix}&depth=1`,
      ),
      { params: Promise.resolve({ slug: ['lib-entries'] }) },
    )
    expect(entriesRes.status).toBe(200)
    const entriesJson = (await entriesRes.json()) as {
      docs: { slug: string; readingTime: number; aiSummary?: { tldr?: string } }[]
    }
    expect(entriesJson.docs).toHaveLength(1)
    expect(entriesJson.docs[0]?.slug).toBe(`normal-transform-${suffix}`)
    expect(entriesJson.docs[0]?.readingTime).toBeGreaterThanOrEqual(1)
    expect(entriesJson.docs[0]?.aiSummary?.tldr).toContain('WebGPU')

    const seriesRes = await payloadRestGet(
      new Request(`http://localhost:3000/api/lib-series?where[slug][equals]=webgpu-guide-${suffix}`),
      { params: Promise.resolve({ slug: ['lib-series'] }) },
    )
    expect(seriesRes.status).toBe(200)
    const seriesJson = (await seriesRes.json()) as { docs: { slug: string; domain: string }[] }
    expect(seriesJson.docs).toHaveLength(1)
    expect(seriesJson.docs[0]?.domain).toBe('graphics')

    const glossaryRes = await payloadRestGet(
      new Request('http://localhost:3000/api/lib-glossary?limit=5'),
      { params: Promise.resolve({ slug: ['lib-glossary'] }) },
    )
    expect(glossaryRes.status).toBe(200)
  })
})
