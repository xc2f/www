import type { Endpoint } from 'payload'

import { isAdminOrEditorUser, type UserWithRoles } from '@/access/roles'
import { DOMAIN_OPTIONS, type LibDomain } from '@/collections/Lib/constants'
import { generateLibAiSummary, isLibAiConfigured } from '@/collections/Lib/utils/aiSummary'
import type { ContentBlockLike } from '@/collections/Lib/utils/anchor'

const VALID_DOMAINS = new Set<string>(DOMAIN_OPTIONS.map((d) => d.value))

const requireEditor = (user: unknown) => isAdminOrEditorUser(user as UserWithRoles | null | undefined)

const isGithubSourceUrl = (rawUrl: string): boolean => {
  try {
    const host = new URL(rawUrl).hostname.toLowerCase()
    return host === 'github.com' || host === 'www.github.com' || host === 'raw.githubusercontent.com'
  } catch {
    return false
  }
}

export const libImportEndpoints: Endpoint[] = [
  {
    path: '/lib/import',
    method: 'post',
    handler: async (req) => {
      if (!requireEditor(req.user)) {
        return Response.json({ message: 'Unauthorized' }, { status: 401 })
      }

      const body = (await req.json?.().catch(() => null)) as {
        mode?: string
        sourceUrl?: string
        domain?: string
        entryType?: string
        seriesId?: number | string | null
        sectionGroup?: string
        autoTranslate?: boolean
        maxFiles?: number
        stripTwoslash?: boolean
      } | null

      if (!body || typeof body.sourceUrl !== 'string' || !body.sourceUrl.trim()) {
        return Response.json({ message: '请提供有效的 sourceUrl' }, { status: 400 })
      }

      const sourceUrl = body.sourceUrl.trim()
      const mode =
        body.mode === 'github' || body.mode === 'url'
          ? body.mode
          : isGithubSourceUrl(sourceUrl)
            ? 'github'
            : 'url'
      const domain = (
        typeof body.domain === 'string' && VALID_DOMAINS.has(body.domain) ? body.domain : 'cs'
      ) as LibDomain
      const entryType = body.entryType === 'tutorial' ? 'tutorial' : 'article'
      const seriesId =
        body.seriesId !== undefined && body.seriesId !== null && String(body.seriesId).trim() !== ''
          ? Number(body.seriesId)
          : undefined
      const maxFiles =
        typeof body.maxFiles === 'number' && Number.isFinite(body.maxFiles)
          ? Math.max(1, Math.min(50, Math.floor(body.maxFiles)))
          : 20

      const job = await req.payload.jobs.queue({
        task: 'import-lib-source',
        input: {
          mode,
          sourceUrl,
          domain,
          entryType,
          ...(seriesId && Number.isFinite(seriesId) ? { seriesId } : {}),
          ...(seriesId && typeof body.sectionGroup === 'string' && body.sectionGroup.trim()
            ? { sectionGroup: body.sectionGroup.trim() }
            : {}),
          autoTranslate: body.autoTranslate !== false,
          maxFiles,
          stripTwoslash: body.stripTwoslash !== false,
        },
        req,
      })

      return Response.json(
        {
          jobId: job.id,
          status: 'queued',
        },
        { status: 202 },
      )
    },
  },
  {
    path: '/lib/import/jobs',
    method: 'get',
    handler: async (req) => {
      if (!requireEditor(req.user)) {
        return Response.json({ message: 'Unauthorized' }, { status: 401 })
      }

      const jobs = await req.payload.find({
        collection: 'payload-jobs',
        where: {
          taskSlug: {
            in: ['import-lib-source', 'translate-lib-entry'],
          },
        },
        sort: '-createdAt',
        limit: 25,
        depth: 0,
        req,
      })

      const docs = jobs.docs.map((job) => {
        const raw = job as unknown as Record<string, unknown>
        const log = Array.isArray(raw.log) ? (raw.log as Record<string, unknown>[]) : []
        const lastLog = log[log.length - 1]

        return {
          id: raw.id,
          taskSlug: raw.taskSlug,
          completedAt: raw.completedAt ?? null,
          processing: Boolean(raw.processing),
          hasError: Boolean(raw.hasError),
          totalTried: raw.totalTried ?? 0,
          input: raw.input ?? null,
          output: lastLog?.output ?? null,
          error: lastLog?.error ?? null,
          createdAt: raw.createdAt,
          updatedAt: raw.updatedAt,
        }
      })

      return Response.json({ docs }, { headers: { 'Cache-Control': 'no-store' } })
    },
  },
  {
    path: '/lib/import/run',
    method: 'post',
    handler: async (req) => {
      if (!requireEditor(req.user)) {
        return Response.json({ message: 'Unauthorized' }, { status: 401 })
      }

      // Pass 1: run queued source import jobs (which may enqueue translate-lib-entry jobs)
      const importResult = await req.payload.jobs.run({
        where: {
          taskSlug: {
            equals: 'import-lib-source',
          },
        },
        limit: 10,
      })

      // Pass 2: immediately run queued translation jobs (including ones just enqueued in Pass 1)
      const translateResult = await req.payload.jobs.run({
        where: {
          taskSlug: {
            equals: 'translate-lib-entry',
          },
        },
        limit: 10,
      })

      return Response.json({
        ran: true,
        importResult,
        translateResult,
      })
    },
  },
  {
    path: '/lib/import/retry',
    method: 'post',
    handler: async (req) => {
      if (!requireEditor(req.user)) {
        return Response.json({ message: 'Unauthorized' }, { status: 401 })
      }

      const body = (await req.json?.().catch(() => null)) as { jobId?: number | string } | null
      if (!body?.jobId) {
        return Response.json({ message: '请提供有效的 jobId' }, { status: 400 })
      }

      const original = (await req.payload.findByID({
        collection: 'payload-jobs',
        id: body.jobId,
        depth: 0,
        req,
      })) as unknown as {
        taskSlug?: string
        input?: Record<string, unknown>
      } | null

      if (
        !original ||
        (original.taskSlug !== 'import-lib-source' && original.taskSlug !== 'translate-lib-entry')
      ) {
        return Response.json({ message: '仅支持重试 Lib 导入或翻译任务' }, { status: 400 })
      }

      const newJob = await req.payload.jobs.queue({
        task: original.taskSlug as 'import-lib-source' | 'translate-lib-entry',
        input: (original.input ?? {}) as never,
        req,
      })

      return Response.json(
        {
          jobId: newJob.id,
          taskSlug: original.taskSlug,
          status: 'queued',
        },
        { status: 202 },
      )
    },
  },
  {
    path: '/lib/entries/generate-ai-summary',
    method: 'post',
    handler: async (req) => {
      if (!requireEditor(req.user)) {
        return Response.json({ message: 'Unauthorized' }, { status: 401 })
      }

      if (!isLibAiConfigured()) {
        return Response.json(
          { message: '未配置 LIB_AI_API_KEY 或 TRANSLATION_API_KEY，无法生成 AI 导读。' },
          { status: 400 },
        )
      }

      const body = (await req.json?.().catch(() => null)) as {
        title?: string
        domain?: string | null
        contentBlocks?: ContentBlockLike[] | null
      } | null

      const title = typeof body?.title === 'string' ? body.title.trim() : ''
      const domain = typeof body?.domain === 'string' ? body.domain : null
      const contentBlocks = Array.isArray(body?.contentBlocks) ? body.contentBlocks : []

      if (contentBlocks.length === 0) {
        return Response.json(
          { message: '请先填写正文内容区块，再生成 AI 导读。' },
          { status: 400 },
        )
      }

      try {
        const generated = await generateLibAiSummary({
          title,
          domain,
          contentBlocks,
        })

        if (!generated) {
          return Response.json(
            { message: '正文内容不足或 AI 未返回有效结果，请稍后重试。' },
            { status: 422 },
          )
        }

        return Response.json(generated)
      } catch (error) {
        return Response.json(
          {
            message: `生成失败：${error instanceof Error ? error.message : String(error)}`,
          },
          { status: 500 },
        )
      }
    },
  },
]
