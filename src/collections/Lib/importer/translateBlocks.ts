import { hasCjk } from '../markdownImporter'
import { getLibAiConfig } from '../utils/aiSummary'
import type { ContentBlockLike } from '../utils/anchor'
import { normalizeMarkdownEmphasis } from '../utils/normalizeEmphasis'
import { parseLlmJson } from '../utils/parseLlmJson'

export type GlossaryHint = {
  enTerm: string
  zhTerm: string
  keepOriginal?: boolean | null
}

export const MAX_BATCH_SIZE = 20
export const MAX_BATCH_CHARS = 5_000
export const TAIL_ITEM_OVERFLOW_RATIO = 0.15
export const TAIL_CHAR_OVERFLOW_RATIO = 0.2

export type TranslationBatchProgress = {
  title: string
  blocks: ContentBlockLike[]
  translatedSegments: number
  batchIndex: number
  totalBatches: number
}

/**
 * Splits translation slots into batches bounded by both item count and total source characters,
 * ensuring at least one item per batch even when a single paragraph exceeds `maxChars`.
 *
 * To avoid tiny trailing batches:
 * 1. Elastic tail merge: if merging the last batch into the previous batch stays within
 *    +15% items (e.g. 20 -> 23) and +20% chars (e.g. 5000 -> 6000), merge them into one request.
 * 2. Tail rebalance: otherwise, shift trailing items from the second-to-last batch to the last
 *    batch while keeping the last batch within strict limits to balance both batches.
 */
export const partitionTranslationSlots = <T extends { source: string }>(
  slots: T[],
  maxItems: number = MAX_BATCH_SIZE,
  maxChars: number = MAX_BATCH_CHARS,
): T[][] => {
  const safeMaxItems = Math.max(1, maxItems)
  const safeMaxChars = Math.max(1, maxChars)
  const batches: T[][] = []
  let current: T[] = []
  let currentChars = 0

  for (const slot of slots) {
    const len = slot.source.length
    if (current.length > 0 && (current.length >= safeMaxItems || currentChars + len > safeMaxChars)) {
      batches.push(current)
      current = []
      currentChars = 0
    }
    current.push(slot)
    currentChars += len
  }

  if (current.length > 0) {
    batches.push(current)
  }

  if (batches.length < 2) {
    return batches
  }

  const prev = batches[batches.length - 2]!
  const last = batches[batches.length - 1]!
  const sumChars = (items: T[]) => items.reduce((acc, item) => acc + item.source.length, 0)

  let prevChars = sumChars(prev)
  let lastChars = sumChars(last)

  // Strategy 3: elastic tail merge (save an extra LLM round-trip for tiny remainders)
  const elasticMaxItems = safeMaxItems + Math.floor(safeMaxItems * TAIL_ITEM_OVERFLOW_RATIO)
  const elasticMaxChars = safeMaxChars + Math.floor(safeMaxChars * TAIL_CHAR_OVERFLOW_RATIO)

  if (prev.length + last.length <= elasticMaxItems && prevChars + lastChars <= elasticMaxChars) {
    prev.push(...last)
    batches.pop()
    return batches
  }

  // Strategy 1: rebalance trailing two batches while keeping the last batch strictly within limits
  const batchLoad = (itemCount: number, charCount: number) =>
    Math.max(itemCount / safeMaxItems, charCount / safeMaxChars)

  while (prev.length > 1) {
    const candidate = prev[prev.length - 1]!
    const candidateLen = candidate.source.length
    if (last.length + 1 > safeMaxItems || lastChars + candidateLen > safeMaxChars) {
      break
    }

    const beforeGap = Math.abs(batchLoad(prev.length, prevChars) - batchLoad(last.length, lastChars))
    const afterGap = Math.abs(
      batchLoad(prev.length - 1, prevChars - candidateLen) -
        batchLoad(last.length + 1, lastChars + candidateLen),
    )

    if (afterGap >= beforeGap) {
      break
    }

    prev.pop()
    last.unshift(candidate)
    prevChars -= candidateLen
    lastChars += candidateLen
  }

  return batches
}

const buildPrompt = (domain: string, glossary: GlossaryHint[]): string => {
  const glossarySection =
    glossary.length > 0
      ? `\n## 学科术语对照表（domain: ${domain}，请严格遵守）\n${glossary
          .map((item) =>
            item.keepOriginal
              ? `- ${item.enTerm} -> 保留英文 "${item.enTerm}" 不翻（释义参考：${item.zhTerm}）`
              : `- ${item.enTerm} -> ${item.zhTerm}`,
          )
          .join('\n')}\n`
      : ''

  return `你是一位精通计算机科学、AI、数学、物理与图形学的专业技术译者。
请将输入的英文技术段落数组精准翻译为自然、专业、流畅的简体中文。
${glossarySection}
## 翻译规则
1. 忠实原意，行文自然，避免机械直译。
2. 所有英文标题与段落（包括单个英文词标题如 "Strictness"、"Downleveling"）都必须翻译为简体中文，严禁原样复制英文段落；仅保留反引号包裹的代码标识符（如 \`noImplicitAny\`）或术语表标明保留英文的词不翻。
3. 完整保留所有 Markdown 语法（加粗、斜体、链接、行内代码 \`code\`）和行内 KaTeX 公式 \`$...$\`，不要改动代码标识符与公式内容。斜体与加粗必须统一使用星号 \`*斜体*\`、\`**加粗**\`，不要使用下划线 \`_斜体_\` 或 \`__加粗__\`（中文无空格时下划线强调无法被 Markdown 渲染）。
4. 不要合并、拆分、重排或遗漏数组元素。
5. 仅返回合法 JSON 对象：{"texts": ["译文1", "译文2", ...]}，且数组长度必须与输入完全一致。`
}

const translateBatch = async (
  texts: string[],
  domain: string,
  glossary: GlossaryHint[],
): Promise<string[]> => {
  const { apiKey, baseUrl, model } = getLibAiConfig()
  if (!apiKey) {
    throw new Error('未配置 LIB_AI_API_KEY 或 TRANSLATION_API_KEY，无法执行自动翻译。')
  }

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
        { role: 'system', content: buildPrompt(domain, glossary) },
        { role: 'user', content: JSON.stringify({ texts }) },
      ],
    }),
    signal: AbortSignal.timeout(90_000),
  })

  if (!response.ok) {
    throw new Error(`Lib translation failed (${response.status}): ${await response.text()}`)
  }

  const body = (await response.json()) as {
    choices?: { message?: { content?: string } }[]
  }
  const content = body.choices?.[0]?.message?.content
  if (!content) {
    throw new Error('Lib translation returned an empty response')
  }

  const parsed = parseLlmJson<{ texts?: unknown }>(content)
  if (
    !Array.isArray(parsed.texts) ||
    parsed.texts.length !== texts.length ||
    parsed.texts.some((item) => typeof item !== 'string')
  ) {
    throw new Error('Lib translation returned an unexpected JSON shape')
  }

  return parsed.texts as string[]
}

/**
 * Translates English `title` and text blocks (`biHeading`, `biParagraph`, `callout`)
 * into Simplified Chinese while leaving `codeBlock`, `mathBlock`, and `figureBlock` untouched.
 */
export const translateLibBlocks = async ({
  title,
  domain,
  blocks,
  glossary,
  maxBatchSize = MAX_BATCH_SIZE,
  maxBatchChars = MAX_BATCH_CHARS,
  onBatchComplete,
}: {
  title: string
  domain: string
  blocks: ContentBlockLike[]
  glossary: GlossaryHint[]
  maxBatchSize?: number
  maxBatchChars?: number
  onBatchComplete?: (progress: TranslationBatchProgress) => Promise<void> | void
}): Promise<{ title: string; blocks: ContentBlockLike[]; translatedSegments: number }> => {
  type Slot =
    | { kind: 'title'; source: string }
    | { kind: 'block'; index: number; source: string }

  const slots: Slot[] = []

  if (title.trim() && !hasCjk(title)) {
    slots.push({ kind: 'title', source: title.trim() })
  }

  blocks.forEach((block, index) => {
    if (
      block.blockType !== 'biHeading' &&
      block.blockType !== 'biParagraph' &&
      block.blockType !== 'callout'
    ) {
      return
    }

    const en = typeof block.en === 'string' ? block.en.trim() : ''
    const zh = typeof block.zh === 'string' ? block.zh.trim() : ''
    const source = en || (!hasCjk(zh) ? zh : '')

    // Skip already-translated Chinese blocks
    if (!source || (zh && hasCjk(zh) && zh !== en)) return

    slots.push({ kind: 'block', index, source })
  })

  if (slots.length === 0) {
    return { title, blocks, translatedSegments: 0 }
  }

  const batches = partitionTranslationSlots(slots, maxBatchSize, maxBatchChars)
  let nextTitle = title
  const nextBlocks = blocks.map((b) => ({ ...b }))
  let translatedSegments = 0

  for (let batchIndex = 0; batchIndex < batches.length; batchIndex += 1) {
    const batchSlots = batches[batchIndex]!
    const translatedChunk = await translateBatch(
      batchSlots.map((s) => s.source),
      domain,
      glossary,
    )

    batchSlots.forEach((slot, idx) => {
      const rawTranslated = translatedChunk[idx]
      if (!rawTranslated) return
      const translated = normalizeMarkdownEmphasis(rawTranslated)

      if (slot.kind === 'title') {
        nextTitle = translated
      } else {
        const target = nextBlocks[slot.index]
        if (target) {
          target.zh = translated
          if (!target.en) {
            target.en = slot.source
          }
        }
      }
      translatedSegments += 1
    })

    if (onBatchComplete) {
      await onBatchComplete({
        title: nextTitle,
        blocks: nextBlocks,
        translatedSegments,
        batchIndex,
        totalBatches: batches.length,
      })
    }
  }

  return {
    title: nextTitle,
    blocks: nextBlocks,
    translatedSegments,
  }
}
