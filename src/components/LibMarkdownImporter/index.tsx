'use client'

import { Banner, Button, Collapsible, Pill, TextareaInput, useForm } from '@payloadcms/ui'
import type { FormState, UIFieldClientComponent } from 'payload'
import { useMemo, useState } from 'react'

import {
  parseBilingualMarkdown,
  type ParsedContentBlock,
} from '@/collections/Lib/markdownImporter'

const CONTENT_BLOCKS_PATH = 'contentBlocks'
const CONTENT_BLOCKS_SCHEMA_PATH = 'lib-entries.contentBlocks'

const PLACEHOLDER = `## 线性变换 | Linear Transformations

矩阵本质上描述了空间的线性变换。

A matrix fundamentally describes a linear transformation of space.

译者注：此处默认采用列向量右乘约定。

$$T(\\mathbf{v}) = A\\mathbf{v}$$

\`\`\`ts:src/transform.ts
export const dot = (a: number[], b: number[]) => a.reduce((s, v, i) => s + v * b[i], 0)
\`\`\``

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
  const [markdown, setMarkdown] = useState('')
  const [status, setStatus] = useState<{ type: 'success' | 'error'; text: string } | null>(null)

  const parsedBlocks = useMemo(() => {
    if (!markdown.trim()) return []
    return parseBilingualMarkdown(markdown)
  }, [markdown])

  const counts = useMemo(() => summarizeBlocks(parsedBlocks), [parsedBlocks])

  const applyBlocks = (mode: 'replace' | 'append') => {
    if (parsedBlocks.length === 0) {
      setStatus({ type: 'error', text: '未解析到有效区块，请先粘贴 Markdown 内容。' })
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
    setStatus({
      type: 'success',
      text:
        mode === 'replace'
          ? `已替换并填充 ${parsedBlocks.length} 个双语区块，请检查后保存。`
          : `已追加 ${parsedBlocks.length} 个双语区块到正文末尾，请检查后保存。`,
    })
    setMarkdown('')
  }

  return (
    <div style={{ marginBottom: 'var(--base)' }}>
      <Collapsible header="Markdown 双语快速导入器" initCollapsed>
        <TextareaInput
          description="粘贴交替排列的中英文 Markdown（支持 ## 双语标题、```lang:file 代码块、$$ 公式块、> [!NOTE] 提示框与“译者注：”），一键转换为标准双语内容区块。"
          label="双语 Markdown 源码"
          onChange={(event) => {
            setMarkdown(event.target.value)
            if (status) setStatus(null)
          }}
          path="markdownImporterInput"
          placeholder={PLACEHOLDER}
          rows={12}
          value={markdown}
        />

        {parsedBlocks.length > 0 && (
          <div
            style={{
              display: 'flex',
              flexWrap: 'wrap',
              alignItems: 'center',
              gap: '0.4rem',
              marginTop: 'calc(var(--base) * 0.5)',
            }}
          >
            <Pill pillStyle="light" size="small">
              共 {parsedBlocks.length} 个区块
            </Pill>
            {counts.biHeading > 0 && <Pill size="small">{counts.biHeading} 标题</Pill>}
            {counts.biParagraph > 0 && <Pill size="small">{counts.biParagraph} 段落</Pill>}
            {counts.codeBlock > 0 && <Pill size="small">{counts.codeBlock} 代码</Pill>}
            {counts.mathBlock > 0 && <Pill size="small">{counts.mathBlock} 公式</Pill>}
            {counts.callout > 0 && <Pill size="small">{counts.callout} 提示框</Pill>}
          </div>
        )}

        {parsedBlocks.length >= 150 && (
          <div style={{ marginTop: 'calc(var(--base) * 0.5)' }}>
            <Banner type="info">
              当前区块数较多（{parsedBlocks.length} 个），建议拆分为「专题」下的多个章节条目，以获得更流畅的编辑与阅读体验。
            </Banner>
          </div>
        )}

        <div
          style={{
            display: 'flex',
            flexWrap: 'wrap',
            gap: '0.5rem',
            marginTop: 'calc(var(--base) * 0.75)',
          }}
        >
          <Button
            buttonStyle="primary"
            disabled={parsedBlocks.length === 0}
            margin={false}
            onClick={() => applyBlocks('replace')}
            size="small"
            type="button"
          >
            解析并替换正文
          </Button>
          <Button
            buttonStyle="secondary"
            disabled={parsedBlocks.length === 0}
            margin={false}
            onClick={() => applyBlocks('append')}
            size="small"
            type="button"
          >
            追加到正文
          </Button>
        </div>

        {status && (
          <div style={{ marginTop: 'calc(var(--base) * 0.75)' }}>
            <Banner type={status.type}>{status.text}</Banner>
          </div>
        )}
      </Collapsible>
    </div>
  )
}

export default LibMarkdownImporter satisfies UIFieldClientComponent
