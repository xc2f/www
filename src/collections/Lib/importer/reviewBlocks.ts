import { hasCjk } from '../markdownImporter'
import { getLibAiConfig } from '../utils/aiSummary'
import type { ContentBlockLike } from '../utils/anchor'
import { normalizeBlocksEmphasis, normalizeMarkdownEmphasis } from '../utils/normalizeEmphasis'
import { parseLlmJson } from '../utils/parseLlmJson'
import type { GlossaryHint } from './translateBlocks'

export type ReviewIssueCode =
  | 'UNBALANCED_BACKTICKS'
  | 'UNBALANCED_MATH'
  | 'UNTRANSLATED'
  | 'LENGTH_RATIO'
  | 'GLOSSARY_MISMATCH'
  | 'SCRAPE_NOISE'

export type ReviewIssue = {
  target: 'title' | number
  code: ReviewIssueCode
  message: string
  en: string
  zh: string
}

const PURE_CODE_TOKEN_REGEX = /^`[^`]+`$/
const SCRAPE_NOISE_REGEX =
  /(?:\bEdit this page\b|\/\/\s*@errors:|\/\/\s*---cut---|\bTable of Contents\b)/i

/**
 * Checks whether inline code backtick spans are properly balanced according to
 * CommonMark rules (supporting multi-backtick delimiters like `` ` ``).
 */
export const hasUnbalancedBackticks = (text: string): boolean => {
  let i = 0
  while (i < text.length) {
    if (text[i] === '\\' && i + 1 < text.length && text[i + 1] === '`') {
      i += 2
      continue
    }
    if (text[i] !== '`') {
      i += 1
      continue
    }

    let openLen = 0
    while (i + openLen < text.length && text[i + openLen] === '`') {
      openLen += 1
    }

    let j = i + openLen
    let closed = false
    while (j < text.length) {
      if (text[j] === '`') {
        let runLen = 0
        while (j + runLen < text.length && text[j + runLen] === '`') {
          runLen += 1
        }
        if (runLen === openLen) {
          i = j + runLen
          closed = true
          break
        }
        j += runLen
      } else {
        j += 1
      }
    }

    if (!closed) {
      return true
    }
  }
  return false
}

const countInlineMathDollars = (text: string): number => {
  // Remove escaped \$ and display $$ before counting single $
  const cleaned = text.replace(/\\\$/g, '').replace(/\$\$/g, '')
  const matches = cleaned.match(/\$/g)
  return matches ? matches.length : 0
}

const isPureIdentifier = (text: string): boolean => {
  const trimmed = text.trim()
  if (PURE_CODE_TOKEN_REGEX.test(trimmed)) return true
  if (/\s/.test(trimmed)) return false
  // Pure numbers, all-caps acronyms (e.g. API, WebGPU -> camelCase), or code identifiers with _ / . : -
  if (/^[0-9.+-]+$/.test(trimmed)) return true
  if (/^[A-Z0-9]{2,6}$/.test(trimmed)) return true
  if (/[_./:]/.test(trimmed)) return true
  if (/[a-z][A-Z]/.test(trimmed)) return true
  return false
}

const escapeRegex = (value: string): string => value.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')

const checkTextPair = ({
  target,
  en,
  zh,
  isHeading,
  glossary,
}: {
  target: 'title' | number
  en: string
  zh: string
  isHeading: boolean
  glossary: GlossaryHint[]
}): ReviewIssue[] => {
  const issues: ReviewIssue[] = []
  const trimmedEn = en.trim()
  const trimmedZh = zh.trim()

  if (!trimmedEn || !trimmedZh) return issues

  // 1. Unbalanced backticks or stray leading punctuation before backtick (e.g. `,`tsc`)
  if (hasUnbalancedBackticks(trimmedZh) || /^[,.;:，。；：]\s*`/.test(trimmedZh)) {
    issues.push({
      target,
      code: 'UNBALANCED_BACKTICKS',
      message: '反引号不成对或开头存在多余标点噪声',
      en: trimmedEn,
      zh: trimmedZh,
    })
  }

  // 2. Unbalanced inline KaTeX $ delimiters
  if (countInlineMathDollars(trimmedZh) % 2 !== 0) {
    issues.push({
      target,
      code: 'UNBALANCED_MATH',
      message: '行内公式 $ 符号不成对',
      en: trimmedEn,
      zh: trimmedZh,
    })
  }

  // 3. Untranslated English heading/paragraph
  if (
    !hasCjk(trimmedZh) &&
    /[A-Za-z]{2,}/.test(trimmedEn) &&
    !isPureIdentifier(trimmedEn)
  ) {
    issues.push({
      target,
      code: 'UNTRANSLATED',
      message: isHeading ? '标题未翻译为中文' : '段落疑似漏翻（不含中文）',
      en: trimmedEn,
      zh: trimmedZh,
    })
  }

  // 4. Severe length ratio anomaly for longer paragraphs
  if (!isHeading && trimmedEn.length >= 80 && hasCjk(trimmedZh)) {
    const ratio = trimmedZh.length / trimmedEn.length
    if (ratio < 0.12) {
      issues.push({
        target,
        code: 'LENGTH_RATIO',
        message: '译文过短，疑似严重漏译',
        en: trimmedEn,
        zh: trimmedZh,
      })
    } else if (ratio > 1.8) {
      issues.push({
        target,
        code: 'LENGTH_RATIO',
        message: '译文异常偏长，疑似包含冗余内容',
        en: trimmedEn,
        zh: trimmedZh,
      })
    }
  }

  // 5. Scrape noise residue
  if (SCRAPE_NOISE_REGEX.test(trimmedZh)) {
    issues.push({
      target,
      code: 'SCRAPE_NOISE',
      message: '包含疑似网页/文档抓取残留文本',
      en: trimmedEn,
      zh: trimmedZh,
    })
  }

  // 6. Published glossary term consistency
  for (const term of glossary) {
    if (!term.enTerm.trim()) continue
    const termRegex = new RegExp(`\\b${escapeRegex(term.enTerm.trim())}\\b`, 'i')
    if (!termRegex.test(trimmedEn)) continue

    if (term.keepOriginal) {
      if (!new RegExp(escapeRegex(term.enTerm.trim()), 'i').test(trimmedZh)) {
        issues.push({
          target,
          code: 'GLOSSARY_MISMATCH',
          message: `术语 "${term.enTerm}" 建议保留英文原文`,
          en: trimmedEn,
          zh: trimmedZh,
        })
      }
    } else if (term.zhTerm.trim() && !trimmedZh.includes(term.zhTerm.trim())) {
      issues.push({
        target,
        code: 'GLOSSARY_MISMATCH',
        message: `术语 "${term.enTerm}" 未采用标准译名「${term.zhTerm}」`,
        en: trimmedEn,
        zh: trimmedZh,
      })
    }
  }

  return issues
}

/**
 * Layer 1 deterministic review: scans translated title and contentBlocks for formatting bugs,
 * untranslated segments, length anomalies, scrape noise, and glossary mismatches (0 LLM tokens).
 */
export const reviewLibBlocks = ({
  title,
  originalTitle,
  blocks,
  glossary,
}: {
  title: string
  originalTitle?: string | null
  blocks: ContentBlockLike[]
  glossary: GlossaryHint[]
}): ReviewIssue[] => {
  const issues: ReviewIssue[] = []

  if (originalTitle && originalTitle.trim()) {
    issues.push(
      ...checkTextPair({
        target: 'title',
        en: originalTitle,
        zh: title,
        isHeading: true,
        glossary,
      }),
    )
  }

  blocks.forEach((block, index) => {
    if (!block || typeof block !== 'object') return

    if (
      block.blockType === 'biHeading' ||
      block.blockType === 'biParagraph' ||
      block.blockType === 'callout'
    ) {
      const en = typeof block.en === 'string' ? block.en : ''
      const zh = typeof block.zh === 'string' ? block.zh : ''
      issues.push(
        ...checkTextPair({
          target: index,
          en,
          zh,
          isHeading: block.blockType === 'biHeading',
          glossary,
        }),
      )
    }
  })

  return issues
}

const REPAIR_BATCH_SIZE = 15

const ISSUE_PRIORITY: Record<ReviewIssueCode, number> = {
  UNTRANSLATED: 1,
  UNBALANCED_BACKTICKS: 2,
  UNBALANCED_MATH: 3,
  SCRAPE_NOISE: 4,
  LENGTH_RATIO: 5,
  GLOSSARY_MISMATCH: 6,
}

/**
 * Layer 2 targeted LLM repair: sends ONLY the flagged blocks along with exact linter reasons
 * to the LLM in batches for surgical repair, then re-runs Layer 1 review to verify what remains.
 */
export const reviewAndRepairLibBlocks = async ({
  title,
  originalTitle,
  domain,
  blocks,
  glossary,
}: {
  title: string
  originalTitle?: string | null
  domain: string
  blocks: ContentBlockLike[]
  glossary: GlossaryHint[]
}): Promise<{
  title: string
  blocks: ContentBlockLike[]
  initialIssueCount: number
  fixedCount: number
  remainingIssues: ReviewIssue[]
}> => {
  const normalizedTitle = normalizeMarkdownEmphasis(title)
  const normalizedBlocks = normalizeBlocksEmphasis(blocks)
  const deterministicFixes =
    (normalizedTitle !== title ? 1 : 0) +
    normalizedBlocks.reduce((count, block, idx) => (block !== blocks[idx] ? count + 1 : count), 0)

  const initialIssues = reviewLibBlocks({
    title: normalizedTitle,
    originalTitle,
    blocks: normalizedBlocks,
    glossary,
  })
  if (initialIssues.length === 0) {
    return {
      title: normalizedTitle,
      blocks: normalizedBlocks,
      initialIssueCount: deterministicFixes,
      fixedCount: deterministicFixes,
      remainingIssues: [],
    }
  }

  const { apiKey, baseUrl, model } = getLibAiConfig()
  if (!apiKey) {
    return {
      title: normalizedTitle,
      blocks: normalizedBlocks,
      initialIssueCount: initialIssues.length + deterministicFixes,
      fixedCount: deterministicFixes,
      remainingIssues: initialIssues,
    }
  }

  // Group issues by unique target (title or block index) and prioritize severe defects first
  const grouped = new Map<
    'title' | number,
    { target: 'title' | number; en: string; currentZh: string; reasons: string[]; priority: number }
  >()
  for (const issue of initialIssues) {
    const priority = ISSUE_PRIORITY[issue.code] ?? 9
    const existing = grouped.get(issue.target)
    if (existing) {
      existing.priority = Math.min(existing.priority, priority)
      if (!existing.reasons.includes(issue.message)) {
        existing.reasons.push(issue.message)
      }
    } else {
      grouped.set(issue.target, {
        target: issue.target,
        en: issue.en,
        currentZh: issue.zh,
        reasons: [issue.message],
        priority,
      })
    }
  }

  const allRepairItems = Array.from(grouped.values()).sort((a, b) => a.priority - b.priority)

  const systemPrompt = `你是一位严谨的双语技术审校编辑（学科 domain: ${domain}）。
系统质检发现了若干翻译或格式缺陷，请针对每条待修复项，结合英文原文与问题原因给出修正后的简体中文译文。

要求：
1. 严格修复指出的格式错误（确保反引号 \`、行内公式 $ 成对，去除多余孤立标点）、漏翻问题（包括单个英文词标题如 "Strictness"、"Downleveling"）或术语不统一问题。
2. 保持 Markdown 语法与行内代码/公式完整，斜体/加粗统一使用星号 *斜体* / **加粗** 而非下划线，语言自然准确。
3. 严格返回 JSON 对象：{"repairs": ["修正后的第1条", "修正后的第2条", ...]}，数组长度与顺序必须与输入 items 完全一致。`

  let nextTitle = normalizedTitle
  const nextBlocks = normalizedBlocks.map((b) => ({ ...b }))

  for (let start = 0; start < allRepairItems.length; start += REPAIR_BATCH_SIZE) {
    const batch = allRepairItems.slice(start, start + REPAIR_BATCH_SIZE)

    const response = await fetch(`${baseUrl}/chat/completions`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        Authorization: `Bearer ${apiKey}`,
      },
      body: JSON.stringify({
        model,
        temperature: 0.1,
        response_format: { type: 'json_object' },
        messages: [
          { role: 'system', content: systemPrompt },
          {
            role: 'user',
            content: JSON.stringify({
              items: batch.map((item) => ({
                en: item.en,
                currentZh: item.currentZh,
                issues: item.reasons,
              })),
            }),
          },
        ],
      }),
      signal: AbortSignal.timeout(60_000),
    })

    if (!response.ok) {
      throw new Error(`Lib review repair failed (${response.status}): ${await response.text()}`)
    }

    const body = (await response.json()) as {
      choices?: { message?: { content?: string } }[]
    }
    const content = body.choices?.[0]?.message?.content
    if (!content) continue

    const parsed = parseLlmJson<{ repairs?: unknown }>(content)
    if (
      !Array.isArray(parsed.repairs) ||
      parsed.repairs.length !== batch.length ||
      parsed.repairs.some((r) => typeof r !== 'string')
    ) {
      continue
    }

    batch.forEach((item, idx) => {
      const rawRepaired = (parsed.repairs as string[])[idx]?.trim()
      if (!rawRepaired) return
      const repaired = normalizeMarkdownEmphasis(rawRepaired)

      if (item.target === 'title') {
        nextTitle = repaired
      } else {
        const targetBlock = nextBlocks[item.target]
        if (targetBlock) {
          targetBlock.zh = repaired
        }
      }
    })
  }

  const remainingIssues = reviewLibBlocks({
    title: nextTitle,
    originalTitle,
    blocks: nextBlocks,
    glossary,
  })

  return {
    title: nextTitle,
    blocks: nextBlocks,
    initialIssueCount: initialIssues.length + deterministicFixes,
    fixedCount: Math.max(0, initialIssues.length - remainingIssues.length) + deterministicFixes,
    remainingIssues,
  }
}
