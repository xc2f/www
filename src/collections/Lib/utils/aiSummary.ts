import type { ContentBlockLike } from './anchor'
import { parseLlmJson } from './parseLlmJson'

const DEFAULT_AI_BASE_URL = 'https://generativelanguage.googleapis.com/v1beta/openai'
const DEFAULT_AI_MODEL = 'gemini-2.5-flash'
const MAX_INPUT_CHARS = 16_000
const MAX_SAMPLED_BODY_CHARS = 1_200

type SummarySegment = {
  kind: 'heading' | 'body'
  text: string
  followsHeading: boolean
}

const buildSpreadOrder = (indices: number[]): number[] => {
  if (indices.length <= 2) return indices
  const ordered: number[] = []
  const queue: [number, number][] = [[0, indices.length - 1]]
  while (queue.length > 0) {
    const [lo, hi] = queue.shift()!
    if (lo > hi) continue
    const mid = Math.floor((lo + hi) / 2)
    ordered.push(indices[mid]!)
    if (lo <= mid - 1) queue.push([lo, mid - 1])
    if (mid + 1 <= hi) queue.push([mid + 1, hi])
  }
  return ordered
}

const sampleSegmentsWithinBudget = (
  header: string,
  segments: SummarySegment[],
  maxChars: number,
  maxBodyChars: number,
): string => {
  const ellipsisMarker = '\n\n[...]\n\n'
  const selected = new Set<number>()
  let usedChars = header.length

  const tryAdd = (index: number): boolean => {
    if (selected.has(index)) return true
    const seg = segments[index]!
    const text =
      seg.kind === 'body' && seg.text.length > maxBodyChars
        ? `${seg.text.slice(0, maxBodyChars - 1)}…`
        : seg.text
    // Reserve small slack for separator/ellipsis markers
    const addition = text.length + 10
    if (usedChars + addition > maxChars) return false
    selected.add(index)
    usedChars += addition
    return true
  }

  // Tier 0: keep all headings so the full article outline is preserved
  const headingIndices: number[] = []
  const leadBodyIndices: number[] = []
  const otherBodyIndices: number[] = []

  segments.forEach((seg, idx) => {
    if (seg.kind === 'heading') {
      headingIndices.push(idx)
    } else if (seg.followsHeading) {
      leadBodyIndices.push(idx)
    } else {
      otherBodyIndices.push(idx)
    }
  })

  for (const idx of headingIndices) {
    tryAdd(idx)
  }

  // Tier 1: opening & closing body segments, then first body block of each section
  const bodyIndices = segments
    .map((seg, idx) => (seg.kind === 'body' ? idx : -1))
    .filter((idx) => idx >= 0)
  if (bodyIndices.length > 0) {
    tryAdd(bodyIndices[0]!)
    tryAdd(bodyIndices[bodyIndices.length - 1]!)
  }
  for (const idx of leadBodyIndices) {
    tryAdd(idx)
  }

  // Tier 2: spread remaining budget evenly across the rest of the article
  for (const idx of buildSpreadOrder(otherBodyIndices)) {
    tryAdd(idx)
  }

  const orderedSelected = Array.from(selected).sort((a, b) => a - b)
  const out: string[] = header ? [header] : []
  let prevIdx = -1

  for (const idx of orderedSelected) {
    if (prevIdx >= 0 && idx > prevIdx + 1) {
      out.push('[...]')
    }
    const seg = segments[idx]!
    const text =
      seg.kind === 'body' && seg.text.length > maxBodyChars
        ? `${seg.text.slice(0, maxBodyChars - 1)}…`
        : seg.text
    out.push(text)
    prevIdx = idx
  }

  if (orderedSelected.length > 0 && orderedSelected[orderedSelected.length - 1]! < segments.length - 1) {
    out.push('[...]')
  }

  const result = out.join('\n\n').trim()
  if (result.length <= maxChars) return result
  return result.slice(0, maxChars - ellipsisMarker.length).trimEnd()
}

export type GeneratedAiDifficulty = 'beginner' | 'intermediate' | 'deep'

export type GeneratedAiSummary = {
  tldr: string
  difficulty?: GeneratedAiDifficulty
  prerequisites: { text: string }[]
  keyTakeaways: { heading: string; detail: string }[]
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
 * For long articles exceeding MAX_INPUT_CHARS, preserves all headings and samples body segments
 * across the beginning, middle, and end instead of hard-truncating the tail.
 */
export const extractEntryTextForSummary = (
  title: string,
  blocks: ContentBlockLike[] | null | undefined,
  domain?: string | null,
  maxChars: number = MAX_INPUT_CHARS,
): string => {
  const headerParts: string[] = []
  if (title) headerParts.push(`标题：${title}`)
  if (domain) headerParts.push(`学科领域：${domain}`)
  const header = headerParts.join('\n\n')

  const segments: SummarySegment[] = []
  let justSawHeading = false

  if (Array.isArray(blocks)) {
    for (const block of blocks) {
      if (!block || typeof block !== 'object') continue

      switch (block.blockType) {
        case 'biHeading':
          if (typeof block.zh === 'string' && block.zh.trim()) {
            const en = typeof block.en === 'string' && block.en.trim() ? ` (${block.en.trim()})` : ''
            segments.push({
              kind: 'heading',
              text: `## ${block.zh.trim()}${en}`,
              followsHeading: false,
            })
            justSawHeading = true
          }
          break
        case 'biParagraph':
          if (typeof block.zh === 'string' && block.zh.trim()) {
            segments.push({
              kind: 'body',
              text: block.zh.trim(),
              followsHeading: justSawHeading,
            })
            justSawHeading = false
          }
          break
        case 'callout':
          if (typeof block.zh === 'string' && block.zh.trim()) {
            segments.push({
              kind: 'body',
              text: `[提示] ${block.zh.trim()}`,
              followsHeading: justSawHeading,
            })
            justSawHeading = false
          }
          break
        case 'codeBlock':
          if (typeof block.code === 'string' && block.code.trim()) {
            const lang = typeof block.language === 'string' ? block.language : ''
            const snippet = block.code.trim().slice(0, 600)
            segments.push({
              kind: 'body',
              text: `\`\`\`${lang}\n${snippet}\n\`\`\``,
              followsHeading: false,
            })
          }
          break
        case 'mathBlock':
          if (typeof block.latex === 'string' && block.latex.trim()) {
            segments.push({
              kind: 'body',
              text: `$$${block.latex.trim()}$$`,
              followsHeading: false,
            })
          }
          break
        default:
          break
      }
    }
  }

  const fullParts = header ? [header, ...segments.map((s) => s.text)] : segments.map((s) => s.text)
  const combined = fullParts.join('\n\n').trim()
  if (combined.length <= maxChars) return combined

  return sampleSegmentsWithinBudget(header, segments, maxChars, MAX_SAMPLED_BODY_CHARS)
}

const SYSTEM_PROMPT = `你是一位严谨的跨学科技术编辑（涵盖计算机科学、AI Agent、数学、物理与计算机图形学）。
请根据提供的中文技术长文/教程内容，生成结构化的核心导读，帮助读者快速评估阅读价值与前置门槛。

输出要求（严格返回 JSON 对象，不要包含任何额外解释）：
{
  "tldr": "2~3 句简洁凝练的中文核心结论，直击本文解决的核心问题、关键方法与结论。",
  "difficulty": "beginner | intermediate | deep",
  "prerequisites": ["前置知识标签1", "前置知识标签2"],
  "keyTakeaways": [
    { "heading": "关键要点短标题（8~18字）", "detail": "1~2 句精准说明，保留必要专业英文术语。" }
  ]
}

约束：
- difficulty 只能是 "beginner"（初阶：基础概念/语法入门）、"intermediate"（中阶：工程实践/中级原理，需一定基础）或 "deep"（高阶：底层实现/源码剖析/复杂数学推导/论文级深度）之一。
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

  const parsed = parseLlmJson<{
    tldr?: unknown
    difficulty?: unknown
    prerequisites?: unknown
    keyTakeaways?: unknown
  }>(content)

  const tldr = typeof parsed.tldr === 'string' ? parsed.tldr.trim() : ''
  if (!tldr) {
    throw new Error('Lib AI summary returned an empty tldr')
  }

  const rawDifficulty = typeof parsed.difficulty === 'string' ? parsed.difficulty.trim() : ''
  const difficulty: GeneratedAiDifficulty | undefined =
    rawDifficulty === 'beginner' || rawDifficulty === 'intermediate' || rawDifficulty === 'deep'
      ? rawDifficulty
      : undefined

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
    ...(difficulty ? { difficulty } : {}),
    prerequisites,
    keyTakeaways,
  }
}
