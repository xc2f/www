'use client'

import { Button, useForm } from '@payloadcms/ui'
import type { FormState, UIFieldClientComponent } from 'payload'
import { useMemo, useState } from 'react'

import {
  parseBilingualMarkdown,
  type ParsedContentBlock,
} from '@/collections/Lib/markdownImporter'

const CONTENT_BLOCKS_PATH = 'contentBlocks'
const CONTENT_BLOCKS_SCHEMA_PATH = 'lib-entries.contentBlocks'

const toSubFieldState = (block: ParsedContentBlock): FormState => {
  const state: FormState = {}

  for (const [key, value] of Object.entries(block)) {
    if (key === 'blockType' || value === undefined) continue
    state[key] = {
      initialValue: value,
      valid: true,
      value,
    }
  }

  return state
}

const summarizeBlocks = (blocks: ParsedContentBlock[]) => {
  const counts = {
    biHeading: 0,
    biParagraph: 0,
    codeBlock: 0,
    mathBlock: 0,
    callout: 0,
  }

  for (const block of blocks) {
    counts[block.blockType] += 1
  }

  return counts
}

const LibMarkdownImporter = () => {
  const { addFieldRow, getDataByPath, removeFieldRow, setModified } = useForm()
  const [expanded, setExpanded] = useState(false)
  const [markdown, setMarkdown] = useState('')
  const [status, setStatus] = useState('')

  const parsedBlocks = useMemo(() => {
    if (!markdown.trim()) return []
    return parseBilingualMarkdown(markdown)
  }, [markdown])

  const counts = useMemo(() => summarizeBlocks(parsedBlocks), [parsedBlocks])

  const applyBlocks = (mode: 'replace' | 'append') => {
    if (parsedBlocks.length === 0) {
      setStatus('未解析到有效区块，请先粘贴 Markdown 内容。')
      return
    }

    const existingRows = (getDataByPath(CONTENT_BLOCKS_PATH) as unknown[] | undefined) ?? []

    if (mode === 'replace' && existingRows.length > 0) {
      if (
        !window.confirm(
          `当前正文已有 ${existingRows.length} 个区块，确定要清空并替换为新解析的 ${parsedBlocks.length} 个区块吗？`,
        )
      ) {
        return
      }
      for (let idx = existingRows.length - 1; idx >= 0; idx -= 1) {
        removeFieldRow({ path: CONTENT_BLOCKS_PATH, rowIndex: idx })
      }
    }

    const startIndex = mode === 'replace' ? 0 : existingRows.length

    parsedBlocks.forEach((block, offset) => {
      addFieldRow({
        blockType: block.blockType,
        path: CONTENT_BLOCKS_PATH,
        rowIndex: startIndex + offset,
        schemaPath: CONTENT_BLOCKS_SCHEMA_PATH,
        subFieldState: toSubFieldState(block),
      })
    })

    setModified(true)
    setStatus(
      mode === 'replace'
        ? `已替换并填充 ${parsedBlocks.length} 个双语区块，请检查后保存。`
        : `已追加 ${parsedBlocks.length} 个双语区块到正文末尾，请检查后保存。`,
    )
    setMarkdown('')
  }

  return (
    <div
      style={{
        marginBottom: 'var(--base)',
        border: '1px solid var(--theme-elevation-200)',
        borderRadius: 'var(--border-radius-m)',
        backgroundColor: 'var(--theme-elevation-50)',
        padding: 'calc(var(--base) * 0.75)',
      }}
    >
      <div
        style={{
          display: 'flex',
          alignItems: 'center',
          justifyContent: 'space-between',
          gap: 'var(--base)',
        }}
      >
        <div>
          <strong style={{ color: 'var(--theme-text)' }}>Markdown 双语快速导入器</strong>
          <p
            style={{
              margin: '4px 0 0',
              fontSize: '0.85rem',
              color: 'var(--theme-elevation-600)',
            }}
          >
            粘贴交替排列的中英文 Markdown（支持 ## 双语标题、```lang:file 代码块、$$ 公式块、&gt;
            [!NOTE] 提示框与“译者注：”），一键转换为标准 contentBlocks。
          </p>
        </div>
        <Button
          type="button"
          size="small"
          buttonStyle="secondary"
          onClick={() => setExpanded((prev) => !prev)}
        >
          {expanded ? '收起导入器' : '展开导入器'}
        </Button>
      </div>

      {expanded && (
        <div style={{ marginTop: 'calc(var(--base) * 0.75)' }}>
          <textarea
            value={markdown}
            onChange={(event) => {
              setMarkdown(event.target.value)
              if (status) setStatus('')
            }}
            rows={12}
            placeholder={`## 线性变换 | Linear Transformations\n\n矩阵本质上描述了空间的线性变换。\n\nA matrix fundamentally describes a linear transformation of space.\n\n译者注：此处默认采用列向量右乘约定。\n\n$$T(\\mathbf{v}) = A\\mathbf{v}$$\n\n\`\`\`ts:src/transform.ts\nexport const dot = (a: number[], b: number[]) => a.reduce((s, v, i) => s + v * b[i], 0)\n\`\`\``}
            style={{
              width: '100%',
              fontFamily: 'var(--font-mono)',
              fontSize: '0.875rem',
              lineHeight: 1.5,
              padding: '0.75rem',
              borderRadius: 'var(--border-radius-s)',
              border: '1px solid var(--theme-elevation-250)',
              backgroundColor: 'var(--theme-input-bg)',
              color: 'var(--theme-text)',
              resize: 'vertical',
            }}
          />

          <div
            style={{
              display: 'flex',
              flexWrap: 'wrap',
              alignItems: 'center',
              justifyContent: 'space-between',
              gap: '0.75rem',
              marginTop: '0.75rem',
            }}
          >
            <div style={{ fontSize: '0.85rem', color: 'var(--theme-elevation-700)' }}>
              {parsedBlocks.length > 0 ? (
                <span>
                  解析预览：共 <strong>{parsedBlocks.length}</strong> 个区块（
                  {counts.biHeading} 标题 · {counts.biParagraph} 段落 · {counts.codeBlock} 代码 ·{' '}
                  {counts.mathBlock} 公式 · {counts.callout} 提示框）
                </span>
              ) : (
                <span>粘贴双语 Markdown 后将实时显示解析统计。</span>
              )}
            </div>

            <div style={{ display: 'flex', gap: '0.5rem' }}>
              <Button
                type="button"
                size="small"
                buttonStyle="secondary"
                disabled={parsedBlocks.length === 0}
                onClick={() => applyBlocks('append')}
              >
                追加到正文
              </Button>
              <Button
                type="button"
                size="small"
                buttonStyle="primary"
                disabled={parsedBlocks.length === 0}
                onClick={() => applyBlocks('replace')}
              >
                解析并替换正文
              </Button>
            </div>
          </div>

          {status && (
            <p
              role="status"
              style={{
                margin: '0.5rem 0 0',
                fontSize: '0.85rem',
                color: 'var(--theme-success-500)',
              }}
            >
              {status}
            </p>
          )}
        </div>
      )}
    </div>
  )
}

export default LibMarkdownImporter satisfies UIFieldClientComponent
