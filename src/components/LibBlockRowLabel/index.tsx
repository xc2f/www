'use client'

import { Pill, useRowLabel } from '@payloadcms/ui'

type LibBlockData = {
  blockType?: string
  blockName?: string | null
  level?: string | null
  zh?: string | null
  en?: string | null
  language?: string | null
  filename?: string | null
  code?: string | null
  caption?: string | null
  latex?: string | null
  variant?: string | null
  alt?: string | null
}

const BLOCK_TYPE_LABELS: Record<string, string> = {
  biHeading: '双语标题',
  biParagraph: '双语段落',
  codeBlock: '代码块',
  mathBlock: '独立公式块',
  callout: '提示框 / 译者按',
  figureBlock: '图表 / 架构图',
}

const CALLOUT_VARIANT_LABELS: Record<string, string> = {
  note: '原著提示',
  warning: '警告',
  translator: '译者补充',
}

const truncate = (raw: string, maxLen = 48): string => {
  const cleaned = raw
    .replace(/\s+/g, ' ')
    .replace(/[*_`~#>\[\]]/g, '')
    .trim()
  if (!cleaned) return ''
  return cleaned.length > maxLen ? `${cleaned.slice(0, maxLen)}…` : cleaned
}

const getPreviewText = (data: LibBlockData): string => {
  if (data.blockName?.trim()) {
    return truncate(data.blockName, 48)
  }

  switch (data.blockType) {
    case 'biHeading': {
      const level = data.level ? data.level.toUpperCase() : ''
      const title = truncate(data.zh || data.en || '', 48)
      if (!title) return ''
      return level ? `${level} · ${title}` : title
    }
    case 'biParagraph':
      return truncate(data.zh || data.en || '', 52)
    case 'codeBlock': {
      const lang = data.language?.trim() || ''
      const file = data.filename?.trim() || ''
      const firstLine = (data.code || '')
        .split('\n')
        .map((line) => line.trim())
        .find(Boolean)
      const detail = file || truncate(data.caption || firstLine || '', 40)
      if (lang && detail) return `${lang} · ${detail}`
      return lang || detail
    }
    case 'mathBlock':
      return truncate(data.caption || data.latex || '', 48)
    case 'callout': {
      const variantLabel = data.variant ? CALLOUT_VARIANT_LABELS[data.variant] : ''
      const body = truncate(data.zh || data.en || '', 44)
      if (variantLabel && body) return `${variantLabel} · ${body}`
      return variantLabel || body
    }
    case 'figureBlock':
      return truncate(data.caption || data.alt || '', 48)
    default:
      return truncate(data.zh || data.en || '', 48)
  }
}

export const LibBlockRowLabel = () => {
  const { data, rowNumber } = useRowLabel<LibBlockData>()
  const blockType = data?.blockType ?? ''
  const typeLabel = BLOCK_TYPE_LABELS[blockType] ?? '区块'
  const preview = data ? getPreviewText(data) : ''

  return (
    <span
      style={{
        display: 'inline-flex',
        alignItems: 'center',
        gap: '0.6rem',
        minWidth: 0,
        maxWidth: '100%',
      }}
    >
      <span className="blocks-field__block-number">
        {String((rowNumber ?? 0) + 1).padStart(2, '0')}
      </span>
      <Pill
        className={`blocks-field__block-pill blocks-field__block-pill-${blockType}`}
        pillStyle="white"
        size="small"
      >
        {typeLabel}
      </Pill>
      <span
        style={{
          color: preview ? 'var(--theme-text)' : 'var(--theme-elevation-450)',
          fontWeight: blockType === 'biHeading' && preview ? 600 : 400,
          overflow: 'hidden',
          textOverflow: 'ellipsis',
          whiteSpace: 'nowrap',
        }}
      >
        {preview || '未填写内容'}
      </span>
    </span>
  )
}

export default LibBlockRowLabel
