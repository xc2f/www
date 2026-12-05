import type { ContentBlockLike } from './anchor'

const DEFAULT_AI_BASE_URL = 'https://generativelanguage.googleapis.com/v1beta/openai'
const DEFAULT_AI_MODEL = 'gemini-2.5-flash'
const MAX_INPUT_CHARS = 16_000

export type GeneratedAiSummary = {
  tldr: string
  prerequisites: { text: string }[]
  keyTakeaways: { heading: string; detail: string }[]
}

const stripJsonFence = (value: string): string => {
  const trimmed = value.trim()
  const match = trimmed.match(/^```(?:json)?\s*([\s\S]*?)\s*```$/)
  return match ? match[1].trim() : trimmed
}

export const getLibAiConfig = () => {
  const apiKey = process.env.LIB_AI_API_KEY || process.env.TRANSLATION_API_KEY
  const baseUrl = (
    process.env.LIB_AI_BASE_URL ||
    process.env.TRANSLATION_BASE_URL ||
    DEFAULT_AI_BASE_URL
  ).replace(/\/+$/, '')
  const model = process.env.LIB_AI_MODEL || process.env.TRANSLATION_MODEL || DEFAULT_AI_MODEL

  return { apiKey, baseUrl, model }
}

export const isLibAiConfigured = (): boolean => Boolean(getLibAiConfig().apiKey)

/**
 * Extracts a concise plain-text representation of an entry's contentBlocks for LLM summarization.
 */
export const extractEntryTextForSummary = (
  title: string,
  blocks: ContentBlockLike[] | null | undefined,
  domain?: string | null,
): string => {
  const parts: string[] = []
  if (title) parts.push(`标题：${title}`)
  if (domain) parts.push(`学科领域：${domain}`)

  if (Array.isArray(blocks)) {
    for (const block of blocks) {
      if (!block || typeof block !== 'object') continue

      switch (block.blockType) {
        case 'biHeading':
          if (typeof block.zh === 'string' && block.zh.trim()) {
            const en = typeof block.en === 'string' && block.en.trim() ? ` (${block.en.trim()})` : ''
            parts.push(`\n## ${block.zh.trim()}${en}`)
          }
          break
        case 'biParagraph':
          if (typeof block.zh === 'string' && block.zh.trim()) {
            parts.push(block.zh.trim())
          }
          break
        case 'callout':
          if (typeof block.zh === 'string' && block.zh.trim()) {
            parts.push(`[提示] ${block.zh.trim()}`)
          }
          break
        case 'codeBlock':
          if (typeof block.code === 'string' && block.code.trim()) {
            const lang = typeof block.language === 'string' ? block.language : ''
            const snippet = block.code.trim().slice(0, 600)
            parts.push(`\`\`\`${lang}\n${snippet}\n\`\`\``)
          }
          break
        case 'mathBlock':
          if (typeof block.latex === 'string' && block.latex.trim()) {
            parts.push(`$$${block.latex.trim()}$$`)
          }
          break
        default:
          break
      }
    }
  }

  const combined = parts.join('\n\n').trim()
  if (combined.length <= MAX_INPUT_CHARS) return combined
  return `${combined.slice(0, MAX_INPUT_CHARS)}\n\n[正文已截断]`
}

const SYSTEM_PROMPT = `你是一位严谨的跨学科技术编辑（涵盖计算机科学、AI Agent、数学、物理与计算机图形学）。
请根据提供的中文技术长文/教程内容，生成结构化的核心导读，帮助读者快速评估阅读价值与前置门槛。

输出要求（严格返回 JSON 对象，不要包含任何额外解释）：
{
  "tldr": "2~3 句简洁凝练的中文核心结论，直击本文解决的核心问题、关键方法与结论。",
  "prerequisites": ["前置知识标签1", "前置知识标签2"],
  "keyTakeaways": [
    { "heading": "关键要点短标题（8~18字）", "detail": "1~2 句精准说明，保留必要专业英文术语。" }
  ]
}

约束：
- prerequisites 返回 2~5 个简短标签（如“线性代数基础”、“熟悉 TypeScript 泛型”）。
- keyTakeaways 返回 3~5 条核心知识点拆解。
- 严格基于原文内容，不编造原文未提及的结论。`

export const generateLibAiSummary = async ({
  title,
  domain,
  contentBlocks,
}: {
  title: string
  domain?: string | null
  contentBlocks: ContentBlockLike[] | null | undefined
}): Promise<GeneratedAiSummary | null> => {
  const { apiKey, baseUrl, model } = getLibAiConfig()
  if (!apiKey) return null

  const sourceText = extractEntryTextForSummary(title, contentBlocks, domain)
  if (!sourceText || sourceText.length < 30) return null

  const response = await fetch(`${baseUrl}/chat/completions`, {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
      Authorization: `Bearer ${apiKey}`,
    },
    body: JSON.stringify({
      model,
      temperature: 0.2,
      response_format: { type: 'json_object' },
      messages: [
        { role: 'system', content: SYSTEM_PROMPT },
        { role: 'user', content: sourceText },
      ],
    }),
    signal: AbortSignal.timeout(25_000),
  })

  if (!response.ok) {
    throw new Error(`Lib AI summary failed (${response.status}): ${await response.text()}`)
  }

  const body = (await response.json()) as {
    choices?: { message?: { content?: string } }[]
  }
  const content = body.choices?.[0]?.message?.content
  if (!content) {
    throw new Error('Lib AI summary returned an empty response')
  }

  const parsed = JSON.parse(stripJsonFence(content)) as {
    tldr?: unknown
    prerequisites?: unknown
    keyTakeaways?: unknown
  }

  const tldr = typeof parsed.tldr === 'string' ? parsed.tldr.trim() : ''
  if (!tldr) {
    throw new Error('Lib AI summary returned an empty tldr')
  }

  const prerequisites = Array.isArray(parsed.prerequisites)
    ? parsed.prerequisites
        .filter((item): item is string => typeof item === 'string' && item.trim().length > 0)
        .slice(0, 8)
        .map((text) => ({ text: text.trim() }))
    : []

  const keyTakeaways = Array.isArray(parsed.keyTakeaways)
    ? parsed.keyTakeaways
        .filter(
          (item): item is { heading: string; detail: string } =>
            Boolean(item) &&
            typeof item === 'object' &&
            typeof (item as { heading?: unknown }).heading === 'string' &&
            typeof (item as { detail?: unknown }).detail === 'string' &&
            (item as { heading: string }).heading.trim().length > 0 &&
            (item as { detail: string }).detail.trim().length > 0,
        )
        .slice(0, 8)
        .map((item) => ({
          heading: item.heading.trim(),
          detail: item.detail.trim(),
        }))
    : []

  return {
    tldr,
    prerequisites,
    keyTakeaways,
  }
}
