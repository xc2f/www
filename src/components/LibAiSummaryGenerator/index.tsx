'use client'

import { Banner, Button, useConfig, useForm, useFormFields } from '@payloadcms/ui'
import type { FormState, UIFieldClientComponent } from 'payload'
import { useState } from 'react'

type GeneratedSummaryResponse = {
  tldr?: string
  difficulty?: 'beginner' | 'intermediate' | 'deep'
  prerequisites?: { text: string }[]
  keyTakeaways?: { heading: string; detail: string }[]
  message?: string
}

const DIFFICULTY_LABELS: Record<'beginner' | 'intermediate' | 'deep', string> = {
  beginner: '初阶',
  intermediate: '中阶',
  deep: '高阶',
}

const PREREQUISITES_PATH = 'aiSummary.prerequisites'
const PREREQUISITES_SCHEMA_PATH = 'lib-entries.aiSummary.prerequisites'
const TAKEAWAYS_PATH = 'aiSummary.keyTakeaways'
const TAKEAWAYS_SCHEMA_PATH = 'lib-entries.aiSummary.keyTakeaways'

const toRowState = (record: Record<string, unknown>): FormState => {
  const state: FormState = {}
  for (const [key, value] of Object.entries(record)) {
    state[key] = {
      initialValue: value,
      valid: true,
      value,
    }
  }
  return state
}

const LibAiSummaryGenerator = () => {
  const {
    config: {
      routes: { api },
    },
  } = useConfig()
  const { addFieldRow, dispatchFields, getDataByPath, removeFieldRow, setModified } = useForm()
  const currentTldr = useFormFields(([fields]) => fields['aiSummary.tldr']?.value)

  const [loading, setLoading] = useState(false)
  const [status, setStatus] = useState<{ type: 'success' | 'error'; text: string } | null>(null)

  const hasExistingTldr = typeof currentTldr === 'string' && currentTldr.trim().length > 0

  const handleGenerate = async () => {
    if (loading) return

    const contentBlocks = (getDataByPath('contentBlocks') as unknown[] | undefined) ?? []
    if (contentBlocks.length === 0) {
      setStatus({ type: 'error', text: '请先在「正文」中填写内容区块，再生成 AI 导读。' })
      return
    }

    if (
      hasExistingTldr &&
      !window.confirm('当前已有 AI 导读内容，确定要重新生成并覆盖 TL;DR、前置知识与关键要点吗？')
    ) {
      return
    }

    setLoading(true)
    setStatus(null)
    try {
      const title = String(getDataByPath('title') ?? '')
      const domain = (getDataByPath('domain') as string | undefined) ?? null

      const res = await fetch(`${api}/lib/entries/generate-ai-summary`, {
        method: 'POST',
        credentials: 'same-origin',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          title,
          domain,
          contentBlocks,
        }),
      })

      const data = (await res.json().catch(() => ({}))) as GeneratedSummaryResponse
      if (!res.ok) {
        throw new Error(data.message ?? `生成失败 (${res.status})`)
      }

      if (typeof data.tldr === 'string') {
        dispatchFields({
          type: 'UPDATE',
          path: 'aiSummary.tldr',
          value: data.tldr,
        })
      }

      if (data.difficulty) {
        dispatchFields({
          type: 'UPDATE',
          path: 'difficulty',
          value: data.difficulty,
        })
      }

      const existingPrereqs = (getDataByPath(PREREQUISITES_PATH) as unknown[] | undefined) ?? []
      for (let idx = existingPrereqs.length - 1; idx >= 0; idx -= 1) {
        removeFieldRow({ path: PREREQUISITES_PATH, rowIndex: idx })
      }
      for (const [idx, item] of (data.prerequisites ?? []).entries()) {
        addFieldRow({
          path: PREREQUISITES_PATH,
          rowIndex: idx,
          schemaPath: PREREQUISITES_SCHEMA_PATH,
          subFieldState: toRowState({
            text: item.text,
            linkType: 'none',
            newTab: false,
          }),
        })
      }

      const existingTakeaways = (getDataByPath(TAKEAWAYS_PATH) as unknown[] | undefined) ?? []
      for (let idx = existingTakeaways.length - 1; idx >= 0; idx -= 1) {
        removeFieldRow({ path: TAKEAWAYS_PATH, rowIndex: idx })
      }
      for (const [idx, item] of (data.keyTakeaways ?? []).entries()) {
        addFieldRow({
          path: TAKEAWAYS_PATH,
          rowIndex: idx,
          schemaPath: TAKEAWAYS_SCHEMA_PATH,
          subFieldState: toRowState({
            heading: item.heading,
            detail: item.detail,
          }),
        })
      }

      setModified(true)
      const difficultyNote = data.difficulty
        ? `（阅读难度已自动评估为「${DIFFICULTY_LABELS[data.difficulty]}」）`
        : ''
      setStatus({
        type: 'success',
        text: `AI 导读已生成并填入下方字段${difficultyNote}，检查无误后保存即可。`,
      })
    } catch (error) {
      setStatus({
        type: 'error',
        text: error instanceof Error ? error.message : '生成失败，请稍后重试。',
      })
    } finally {
      setLoading(false)
    }
  }

  return (
    <div style={{ marginBottom: 'var(--base)' }}>
      <div
        style={{
          display: 'flex',
          flexWrap: 'wrap',
          alignItems: 'center',
          gap: '0.75rem',
        }}
      >
        <Button
          buttonStyle="secondary"
          disabled={loading}
          margin={false}
          onClick={() => void handleGenerate()}
          size="small"
          type="button"
        >
          {loading ? '正在生成 AI 导读…' : hasExistingTldr ? '重新生成 AI 导读' : 'AI 生成导读'}
        </Button>
        <span style={{ fontSize: '0.85rem', color: 'var(--theme-elevation-500)' }}>
          首次发布且 TL;DR 为空时也会自动生成；点击按钮可先预览并微调后再保存。
        </span>
      </div>

      {status && (
        <div style={{ marginTop: 'calc(var(--base) * 0.75)' }}>
          <Banner type={status.type}>{status.text}</Banner>
        </div>
      )}
    </div>
  )
}

export default LibAiSummaryGenerator satisfies UIFieldClientComponent
