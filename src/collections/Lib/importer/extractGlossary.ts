import { getLibAiConfig } from '../utils/aiSummary'
import type { ContentBlockLike } from '../utils/anchor'

export type GlossaryCandidate = {
  enTerm: string
  zhTerm: string
  shortDefinition: string
  keepOriginal: boolean
}

const MAX_EXCERPT_CHARS = 10_000

const stripJsonFence = (value: string): string => {
  const trimmed = value.trim()
  const match = trimmed.match(/^```(?:json)?\s*([\s\S]*?)\s*```$/)
  return match ? match[1]!.trim() : trimmed
}

const buildBilingualExcerpt = (title: string, blocks: ContentBlockLike[]): string => {
  const lines: string[] = []
  if (title) lines.push(`标题：${title}`)

  for (const block of blocks) {
    if (
      block.blockType !== 'biHeading' &&
      block.blockType !== 'biParagraph' &&
      block.blockType !== 'callout'
    ) {
      continue
    }
    const zh = typeof block.zh === 'string' ? block.zh.trim() : ''
    const en = typeof block.en === 'string' ? block.en.trim() : ''
    if (zh && en && zh !== en) {
      lines.push(`ZH: ${zh}\nEN: ${en}`)
    } else if (zh) {
      lines.push(zh)
    }
  }

  const joined = lines.join('\n\n')
  return joined.length > MAX_EXCERPT_CHARS ? joined.slice(0, MAX_EXCERPT_CHARS) : joined
}

const buildPrompt = (domain: string, existingTerms: string[]): string => {
  const ignoreSection =
    existingTerms.length > 0
      ? `\n以下术语已存在于本学科术语库中，请勿重复提取：${existingTerms.slice(0, 120).join(', ')}\n`
      : ''

  return `你是一位严谨的跨学科双语技术编辑（当前学科 domain: ${domain}）。
请从提供的中英对照技术文章中，挑选 3~8 个最值得沉淀到本学科双语术语库的核心专业术语（排除过于基础的通用词如 Function、Variable、Array、Class、File 等）。
${ignoreSection}
输出要求（严格返回 JSON 对象，不要包含额外解释）：
{
  "terms": [
    {
      "enTerm": "英文标准术语（保留常见大小写，如 Type Narrowing / Normal / Attention）",
      "zhTerm": "本文采用的标准中文译名",
      "shortDefinition": "1 句简短白话释义（20~50字，结合本学科语境）",
      "keepOriginal": false
    }
  ]
}

约束：
- 仅提取文中实际出现、且具有明确学科专业含义或易译混的术语。
- 若工程/学术习惯通常保留英文不翻（如 Token、Prompt、Shader），将 keepOriginal 设为 true。
- 如果文章太短或无值得收录的新术语，返回 {"terms": []}。`
}

/**
 * Extracts candidate bilingual glossary terms from a translated entry using the configured LLM.
 * Returns an empty array if LLM is not configured or extraction fails softly.
 */
export const extractGlossaryCandidates = async ({
  title,
  domain,
  blocks,
  existingTerms,
}: {
  title: string
  domain: string
  blocks: ContentBlockLike[]
  existingTerms: string[]
}): Promise<GlossaryCandidate[]> => {
  const { apiKey, baseUrl, model } = getLibAiConfig()
  if (!apiKey) return []

  const excerpt = buildBilingualExcerpt(title, blocks)
  if (excerpt.length < 40) return []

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
        { role: 'system', content: buildPrompt(domain, existingTerms) },
        { role: 'user', content: excerpt },
      ],
    }),
    signal: AbortSignal.timeout(45_000),
  })

  if (!response.ok) {
    throw new Error(`Glossary extraction failed (${response.status}): ${await response.text()}`)
  }

  const body = (await response.json()) as {
    choices?: { message?: { content?: string } }[]
  }
  const content = body.choices?.[0]?.message?.content
  if (!content) return []

  const parsed = JSON.parse(stripJsonFence(content)) as { terms?: unknown }
  if (!Array.isArray(parsed.terms)) return []

  const existingSet = new Set(existingTerms.map((t) => t.trim().toLowerCase()))
  const seen = new Set<string>()
  const candidates: GlossaryCandidate[] = []

  for (const item of parsed.terms) {
    if (!item || typeof item !== 'object') continue
    const raw = item as Record<string, unknown>
    const enTerm = typeof raw.enTerm === 'string' ? raw.enTerm.trim() : ''
    const zhTerm = typeof raw.zhTerm === 'string' ? raw.zhTerm.trim() : ''
    const shortDefinition =
      typeof raw.shortDefinition === 'string' ? raw.shortDefinition.trim() : ''
    const keepOriginal = Boolean(raw.keepOriginal)

    if (!enTerm || !zhTerm) continue
    const normalized = enTerm.toLowerCase()
    if (existingSet.has(normalized) || seen.has(normalized)) continue

    seen.add(normalized)
    candidates.push({ enTerm, zhTerm, shortDefinition, keepOriginal })
    if (candidates.length >= 8) break
  }

  return candidates
}
