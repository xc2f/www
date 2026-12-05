'use client'

import {
  Banner,
  Button,
  CheckboxInput,
  Link,
  Pill,
  SelectInput,
  SetStepNav,
  TextInput,
  useConfig,
} from '@payloadcms/ui'
import type { OptionObject } from 'payload'
import type React from 'react'
import { useCallback, useEffect, useMemo, useState } from 'react'

import {
  DOMAIN_OPTIONS,
  ENTRY_TYPE_OPTIONS,
  LIB_ADMIN_GROUP,
  type LibDomain,
} from '@/collections/Lib/constants'

import './index.scss'

type SeriesOption = {
  id: number
  title: string
  domain: string
  sectionGroups: string[]
}

type ImportJobItem = {
  id: number | string
  taskSlug: string
  completedAt: string | null
  processing: boolean
  hasError: boolean
  totalTried: number
  input: Record<string, unknown> | null
  output: Record<string, unknown> | null
  error: { message?: string } | string | null
  createdAt: string
}

const MODE_OPTIONS: OptionObject[] = [
  { label: 'GitHub Markdown / 目录批量导入', value: 'github' },
  { label: '单篇网页 URL 抓取', value: 'url' },
]

const baseClass = 'lib-import-view'

const extractSelectValue = (selected: unknown): string => {
  if (!selected) return ''
  if (Array.isArray(selected)) {
    const first = selected[0] as { value?: string } | undefined
    return first?.value ?? ''
  }
  return (selected as { value?: string }).value ?? ''
}

const LibImportClient = ({ seriesOptions }: { seriesOptions: SeriesOption[] }) => {
  const {
    config: {
      routes: { admin, api },
    },
  } = useConfig()

  const [mode, setMode] = useState<'github' | 'url'>('github')
  const [sourceUrl, setSourceUrl] = useState('')
  const [domain, setDomain] = useState<LibDomain>('cs')
  const [entryType, setEntryType] = useState<'article' | 'tutorial'>('tutorial')
  const [seriesId, setSeriesId] = useState<string>('')
  const [sectionGroup, setSectionGroup] = useState('')
  const [maxFiles, setMaxFiles] = useState('10')
  const [autoTranslate, setAutoTranslate] = useState(true)
  const [stripTwoslash, setStripTwoslash] = useState(true)

  const [submitting, setSubmitting] = useState(false)
  const [runningQueue, setRunningQueue] = useState(false)
  const [refreshing, setRefreshing] = useState(false)
  const [retryingJobId, setRetryingJobId] = useState<string | null>(null)
  const [lastRefreshedAt, setLastRefreshedAt] = useState<string>('')
  const [message, setMessage] = useState('')
  const [error, setError] = useState('')
  const [jobs, setJobs] = useState<ImportJobItem[]>([])

  const domainSelectOptions = useMemo<OptionObject[]>(
    () => DOMAIN_OPTIONS.map((opt) => ({ label: opt.label, value: opt.value })),
    [],
  )

  const entryTypeSelectOptions = useMemo<OptionObject[]>(
    () => ENTRY_TYPE_OPTIONS.map((opt) => ({ label: opt.label, value: opt.value })),
    [],
  )

  const seriesSelectOptions = useMemo<OptionObject[]>(
    () =>
      seriesOptions.map((s) => ({
        label: `${s.title} (${s.domain})`,
        value: String(s.id),
      })),
    [seriesOptions],
  )

  const selectedSeries = seriesOptions.find((s) => String(s.id) === seriesId)

  const sectionGroupOptions = useMemo<OptionObject[]>(
    () => (selectedSeries?.sectionGroups ?? []).map((g) => ({ label: g, value: g })),
    [selectedSeries],
  )

  const loadJobs = useCallback(async () => {
    try {
      const res = await fetch(`${api}/lib/import/jobs`, { credentials: 'same-origin' })
      if (!res.ok) return
      const data = (await res.json()) as { docs?: ImportJobItem[] }
      setJobs(data.docs ?? [])
      setLastRefreshedAt(new Date().toLocaleTimeString())
    } catch {
      // ignore transient poll errors
    }
  }, [api])

  const handleManualRefresh = async (event: React.MouseEvent<HTMLButtonElement>) => {
    event.currentTarget.blur()
    if (refreshing) return
    setRefreshing(true)
    try {
      await Promise.all([
        loadJobs(),
        new Promise((resolve) => window.setTimeout(resolve, 250)),
      ])
    } finally {
      setRefreshing(false)
    }
  }

  useEffect(() => {
    void loadJobs()
    const timer = window.setInterval(() => {
      void loadJobs()
    }, 5000)
    return () => window.clearInterval(timer)
  }, [loadJobs])

  const submitImport = async (event: React.FormEvent) => {
    event.preventDefault()
    if (!sourceUrl.trim()) {
      setError('请先填写 GitHub 链接或网页 URL。')
      return
    }

    setSubmitting(true)
    setError('')
    setMessage('')
    try {
      const parsedMaxFiles = Math.max(1, Math.min(50, Number(maxFiles) || 10))
      const res = await fetch(`${api}/lib/import`, {
        method: 'POST',
        credentials: 'same-origin',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          mode,
          sourceUrl: sourceUrl.trim(),
          domain,
          entryType,
          seriesId: entryType === 'tutorial' && seriesId ? Number(seriesId) : undefined,
          sectionGroup: entryType === 'tutorial' ? sectionGroup.trim() : undefined,
          maxFiles: parsedMaxFiles,
          autoTranslate,
          stripTwoslash,
        }),
      })

      const data = (await res.json().catch(() => ({}))) as { jobId?: number; message?: string }
      if (!res.ok) {
        throw new Error(data.message ?? `提交失败 (${res.status})`)
      }

      setMessage(`已入队导入任务 #${data.jobId}，后台将自动抓取并存为草稿。`)
      await loadJobs()
    } catch (err) {
      setError(err instanceof Error ? err.message : '提交失败，请重试。')
    } finally {
      setSubmitting(false)
    }
  }

  const runQueuedNow = async () => {
    setRunningQueue(true)
    setError('')
    try {
      const res = await fetch(`${api}/lib/import/run`, {
        method: 'POST',
        credentials: 'same-origin',
      })
      if (!res.ok) throw new Error(`触发执行失败 (${res.status})`)
      setMessage('已触发执行当前队列中的导入/翻译任务。')
      await loadJobs()
    } catch (err) {
      setError(err instanceof Error ? err.message : '触发失败')
    } finally {
      setRunningQueue(false)
    }
  }

  const retryFailedJob = async (jobId: number | string) => {
    const key = String(jobId)
    setRetryingJobId(key)
    setError('')
    setMessage('')
    try {
      const res = await fetch(`${api}/lib/import/retry`, {
        method: 'POST',
        credentials: 'same-origin',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ jobId }),
      })
      const data = (await res.json().catch(() => ({}))) as { jobId?: number; message?: string }
      if (!res.ok) {
        throw new Error(data.message ?? `重试失败 (${res.status})`)
      }
      setMessage(`已重新入队重试任务 #${data.jobId}，可等待定时执行或点击「立即执行队列任务」。`)
      await loadJobs()
    } catch (err) {
      setError(err instanceof Error ? err.message : '重试失败')
    } finally {
      setRetryingJobId(null)
    }
  }

  const fillTsPreset = () => {
    setMode('github')
    setSourceUrl(
      'https://github.com/microsoft/TypeScript-Website/tree/v2/packages/documentation/copy/en/handbook-v2',
    )
    setDomain('cs')
    setEntryType('tutorial')
    setStripTwoslash(true)
    setMaxFiles('5')
  }

  const renderStatusPill = (job: ImportJobItem) => {
    if (job.hasError) {
      return (
        <Pill pillStyle="error" size="small">
          失败
        </Pill>
      )
    }
    if (job.completedAt) {
      return (
        <Pill pillStyle="success" size="small">
          已完成
        </Pill>
      )
    }
    if (job.processing) {
      return (
        <Pill pillStyle="warning" size="small">
          执行中
        </Pill>
      )
    }
    return (
      <Pill pillStyle="light-gray" size="small">
        排队中
      </Pill>
    )
  }

  return (
    <div className={baseClass}>
      <SetStepNav
        nav={[
          { label: LIB_ADMIN_GROUP },
          { label: '自动化导入', url: `${admin}/lib-import` },
        ]}
      />

      <div className={`${baseClass}__header`}>
        <div>
          <h1>自动化导入</h1>
          <p className={`${baseClass}__subtitle`}>
            从 GitHub 开源教程目录或网页 URL 自动提取正文、切分双语区块、按学科术语表调用 AI
            翻译，并保存为 <code>lib-entries</code> 草稿待审核。
          </p>
        </div>
        <Button buttonStyle="secondary" onClick={fillTsPreset} size="small" type="button">
          填入 TS 手册示例
        </Button>
      </div>

      <form className={`${baseClass}__card`} onSubmit={(e) => void submitImport(e)}>
        <div className={`${baseClass}__grid`}>
          <SelectInput
            isClearable={false}
            label="导入模式"
            name="mode"
            onChange={(opt) => setMode(extractSelectValue(opt) === 'url' ? 'url' : 'github')}
            options={MODE_OPTIONS}
            path="mode"
            value={mode}
          />
          <SelectInput
            isClearable={false}
            label="所属学科"
            name="domain"
            onChange={(opt) => setDomain((extractSelectValue(opt) || 'cs') as LibDomain)}
            options={domainSelectOptions}
            path="domain"
            value={domain}
          />
          <SelectInput
            isClearable={false}
            label="内容形态"
            name="entryType"
            onChange={(opt) =>
              setEntryType(extractSelectValue(opt) === 'article' ? 'article' : 'tutorial')
            }
            options={entryTypeSelectOptions}
            path="entryType"
            value={entryType}
          />
        </div>

        <div className={`${baseClass}__field`}>
          <TextInput
            description={
              mode === 'github'
                ? '支持 github.com/<owner>/<repo>/tree/<branch>/<dir>、blob 文件链接或 raw.githubusercontent.com 链接'
                : '输入英文技术长文或教程网页链接'
            }
            label={mode === 'github' ? 'GitHub 目录 / 文件链接' : '英文原文网页 URL'}
            onChange={(e: React.ChangeEvent<HTMLInputElement>) => setSourceUrl(e.target.value)}
            path="sourceUrl"
            placeholder={
              mode === 'github'
                ? 'https://github.com/microsoft/TypeScript-Website/tree/v2/packages/documentation/copy/en/handbook-v2'
                : 'https://webgpufundamentals.org/webgpu/lessons/webgpu-fundamentals.html'
            }
            required
            value={sourceUrl}
          />
        </div>

        <div className={`${baseClass}__grid`}>
          {entryType === 'tutorial' && (
            <SelectInput
              isClearable
              label="关联专题系列 (可选)"
              name="seriesId"
              onChange={(opt) => setSeriesId(extractSelectValue(opt))}
              options={seriesSelectOptions}
              path="seriesId"
              value={seriesId}
            />
          )}

          {entryType === 'tutorial' &&
            (sectionGroupOptions.length > 0 ? (
              <SelectInput
                isClearable
                label="目录分组名 (可选)"
                name="sectionGroup"
                onChange={(opt) => setSectionGroup(extractSelectValue(opt))}
                options={sectionGroupOptions}
                path="sectionGroup"
                value={sectionGroup}
              />
            ) : (
              <TextInput
                label="目录分组名 (可选)"
                onChange={(e: React.ChangeEvent<HTMLInputElement>) => setSectionGroup(e.target.value)}
                path="sectionGroup"
                placeholder="如：基础篇"
                value={sectionGroup}
              />
            ))}

          {mode === 'github' && (
            <TextInput
              description="范围 1–50，按文件名自然排序截取"
              label="单次最多导入文件数"
              onChange={(e: React.ChangeEvent<HTMLInputElement>) => setMaxFiles(e.target.value)}
              path="maxFiles"
              value={maxFiles}
            />
          )}
        </div>

        <div className={`${baseClass}__checkboxes`}>
          <CheckboxInput
            checked={autoTranslate}
            id="lib-import-auto-translate"
            label="抓取后自动排队 AI 翻译（结合同域术语表，跳过代码块与公式）"
            name="autoTranslate"
            onToggle={() => setAutoTranslate((prev) => !prev)}
          />
          <CheckboxInput
            checked={stripTwoslash}
            id="lib-import-strip-twoslash"
            label="清理 TS 文档中的 Twoslash 指令注释（// @errors:、// ---cut---）"
            name="stripTwoslash"
            onToggle={() => setStripTwoslash((prev) => !prev)}
          />
        </div>

        <div className={`${baseClass}__actions`}>
          <Button disabled={submitting} type="submit">
            {submitting ? '正在提交…' : '加入后台导入队列'}
          </Button>
          <Button
            buttonStyle="secondary"
            disabled={runningQueue}
            onClick={() => void runQueuedNow()}
            type="button"
          >
            {runningQueue ? '执行中…' : '立即执行队列任务'}
          </Button>
        </div>

        {message && (
          <div style={{ marginTop: 'var(--base)' }}>
            <Banner type="success">{message}</Banner>
          </div>
        )}
        {error && (
          <div style={{ marginTop: 'var(--base)' }}>
            <Banner type="error">{error}</Banner>
          </div>
        )}
      </form>

      <div>
        <div className={`${baseClass}__jobs-header`}>
          <h2>最近导入与翻译任务</h2>
          <div style={{ display: 'flex', alignItems: 'center', gap: '0.75rem' }}>
            {lastRefreshedAt && (
              <span style={{ fontSize: '0.8rem', color: 'var(--theme-elevation-500)' }}>
                上次刷新：{lastRefreshedAt}
              </span>
            )}
            <Button
              buttonStyle="secondary"
              disabled={refreshing}
              onClick={(e) => void handleManualRefresh(e as React.MouseEvent<HTMLButtonElement>)}
              size="small"
              type="button"
            >
              {refreshing ? '刷新中…' : '刷新状态'}
            </Button>
          </div>
        </div>

        {jobs.length === 0 ? (
          <Banner type="default">暂无导入任务记录。</Banner>
        ) : (
          <div className="table">
            <table cellPadding="0" cellSpacing="0">
              <thead>
                <tr>
                  <th>任务</th>
                  <th>状态</th>
                  <th>目标 / 来源</th>
                  <th>结果</th>
                  <th>创建时间</th>
                </tr>
              </thead>
              <tbody>
                {jobs.map((job) => {
                  const entryIds = Array.isArray(job.output?.entryIds)
                    ? (job.output.entryIds as number[])
                    : []
                  const errorMsg =
                    typeof job.error === 'string'
                      ? job.error
                      : job.error && typeof job.error === 'object'
                        ? job.error.message
                        : ''

                  return (
                    <tr key={String(job.id)}>
                      <td>
                        <Link href={`${admin}/collections/payload-jobs/${job.id}`}>
                          #{String(job.id)} {job.taskSlug}
                        </Link>
                      </td>
                      <td>{renderStatusPill(job)}</td>
                      <td className={`${baseClass}__source-cell`}>
                        {job.taskSlug === 'import-lib-source' ? (
                          <span>{String(job.input?.sourceUrl ?? '')}</span>
                        ) : (
                          <Link href={`${admin}/collections/lib-entries/${job.input?.entryId}`}>
                            lib-entries #{String(job.input?.entryId ?? '')}
                          </Link>
                        )}
                      </td>
                      <td>
                        {errorMsg || job.hasError ? (
                          <div className={`${baseClass}__pills`}>
                            {errorMsg && (
                              <Pill pillStyle="error" size="small">
                                {errorMsg}
                              </Pill>
                            )}
                            <Button
                              buttonStyle="secondary"
                              disabled={retryingJobId === String(job.id)}
                              onClick={() => void retryFailedJob(job.id)}
                              size="small"
                              type="button"
                            >
                              {retryingJobId === String(job.id) ? '重试中…' : '重试'}
                            </Button>
                          </div>
                        ) : job.taskSlug === 'import-lib-source' && job.output ? (
                          <div>
                            新建 {String(job.output.createdCount ?? 0)} 篇 · 跳过{' '}
                            {String(job.output.skippedCount ?? 0)} 篇
                            {entryIds.length > 0 && (
                              <div className={`${baseClass}__pills`}>
                                {entryIds.map((eid) => (
                                  <Pill
                                    key={eid}
                                    pillStyle="light"
                                    size="small"
                                    to={`${admin}/collections/lib-entries/${eid}`}
                                  >
                                    草稿 #{eid}
                                  </Pill>
                                ))}
                              </div>
                            )}
                          </div>
                        ) : job.taskSlug === 'translate-lib-entry' && job.output ? (
                          <div>
                            <span>
                              已翻译 {String(job.output.translatedSegments ?? 0)} 段
                              {Number(job.output.reviewFixedCount ?? 0) > 0 &&
                                ` · 自动修复 ${String(job.output.reviewFixedCount)} 处`}
                              {Number(job.output.extractedGlossaryCount ?? 0) > 0 && (
                                <>
                                  {' · '}
                                  <Link href={`${admin}/collections/lib-glossary`}>
                                    新增 {String(job.output.extractedGlossaryCount)} 条待审术语
                                  </Link>
                                </>
                              )}
                            </span>
                            <div className={`${baseClass}__pills`}>
                              {Array.isArray(job.output.reviewRemainingIssues) &&
                              job.output.reviewRemainingIssues.length > 0 ? (
                                (job.output.reviewRemainingIssues as string[]).map((issue, idx) => (
                                  <Pill key={idx} pillStyle="warning" size="small">
                                    {issue}
                                  </Pill>
                                ))
                              ) : (
                                <Pill pillStyle="success" size="small">
                                  自动质检通过
                                </Pill>
                              )}
                            </div>
                          </div>
                        ) : (
                          <span>—</span>
                        )}
                      </td>
                      <td>{new Date(job.createdAt).toLocaleString()}</td>
                    </tr>
                  )
                })}
              </tbody>
            </table>
          </div>
        )}
      </div>
    </div>
  )
}

export default LibImportClient
