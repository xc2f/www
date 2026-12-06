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

const BATCH_SIZE = 20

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
}: {
  title: string
  domain: string
  blocks: ContentBlockLike[]
  glossary: GlossaryHint[]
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

  const translatedValues: string[] = []
  for (let start = 0; start < slots.length; start += BATCH_SIZE) {
    const chunk = slots.slice(start, start + BATCH_SIZE).map((s) => s.source)
    const translatedChunk = await translateBatch(chunk, domain, glossary)
    translatedValues.push(...translatedChunk)
  }

  let nextTitle = title
  const nextBlocks = blocks.map((b) => ({ ...b }))

  slots.forEach((slot, idx) => {
    const rawTranslated = translatedValues[idx]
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
  })

  return {
    title: nextTitle,
    blocks: nextBlocks,
    translatedSegments: slots.length,
  }
}
