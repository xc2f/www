import type { ContentBlockLike } from './anchor'

const CJK_REGEX = /[\u4e00-\u9fff\u3400-\u4dbf\uf900-\ufaff]/g
const LATIN_WORD_REGEX = /[a-zA-Z0-9_]+/g
const INLINE_MATH_REGEX = /(?<!\$)\$(?!\$)(?:\\.|[^$\\])+\$(?!\$)/g

const CJK_CHARS_PER_MIN = 320
const LATIN_WORDS_PER_MIN = 180
const CODE_LINES_PER_MIN = 20
const MINUTES_PER_DISPLAY_MATH = 0.5
const MINUTES_PER_INLINE_MATH = 0.08
const MINUTES_PER_FIGURE = 0.25

const stripMarkdownSyntax = (text: string): string =>
  text
    // Replace markdown links [label](url) with just label
    .replace(/\[([^\]]+)\]\([^)]+\)/g, '$1')
    // Remove inline code backticks but keep inner words
    .replace(/`([^`]+)`/g, '$1')
    // Remove formatting markers
    .replace(/[*_~>#]/g, ' ')

export type ReadingTimeBreakdown = {
  minutes: number
  cjkChars: number
  latinWords: number
  codeLines: number
  mathBlocks: number
  inlineMathCount: number
  figureCount: number
}

/**
 * Calculates estimated reading time (in minutes) from `contentBlocks`.
 * Counts Chinese text (`zh` + `translatorNote`), code lines, inline & block math, and figures.
 */
export const calculateReadingTimeBreakdown = (
  blocks: ContentBlockLike[] | null | undefined,
): ReadingTimeBreakdown => {
  if (!Array.isArray(blocks) || blocks.length === 0) {
    return {
      minutes: 0,
      cjkChars: 0,
      latinWords: 0,
      codeLines: 0,
      mathBlocks: 0,
      inlineMathCount: 0,
      figureCount: 0,
    }
  }

  let cjkChars = 0
  let latinWords = 0
  let codeLines = 0
  let mathBlocks = 0
  let inlineMathCount = 0
  let figureCount = 0

  const countText = (raw: unknown) => {
    if (typeof raw !== 'string' || !raw.trim()) return

    const inlineMatches = raw.match(INLINE_MATH_REGEX)
    if (inlineMatches) {
      inlineMathCount += inlineMatches.length
    }

    const withoutMath = raw.replace(INLINE_MATH_REGEX, ' ')
    const cleaned = stripMarkdownSyntax(withoutMath)

    const cjkMatches = cleaned.match(CJK_REGEX)
    if (cjkMatches) cjkChars += cjkMatches.length

    const withoutCjk = cleaned.replace(CJK_REGEX, ' ')
    const latinMatches = withoutCjk.match(LATIN_WORD_REGEX)
    if (latinMatches) latinWords += latinMatches.length
  }

  for (const block of blocks) {
    if (!block || typeof block !== 'object') continue

    switch (block.blockType) {
      case 'biParagraph':
        countText(block.zh)
        countText(block.translatorNote)
        break
      case 'biHeading':
        countText(block.zh)
        break
      case 'callout':
        countText(block.zh)
        break
      case 'codeBlock':
        if (typeof block.code === 'string') {
          codeLines += block.code
            .split(/\r?\n/)
            .filter((line) => line.trim().length > 0).length
        }
        countText(block.caption)
        break
      case 'mathBlock':
        if (typeof block.latex === 'string' && block.latex.trim().length > 0) {
          mathBlocks += 1
        }
        countText(block.caption)
        break
      case 'figureBlock':
        figureCount += 1
        countText(block.caption)
        break
      default:
        break
    }
  }

  const totalUnits =
    cjkChars + latinWords + codeLines + mathBlocks + inlineMathCount + figureCount
  if (totalUnits === 0) {
    return {
      minutes: 0,
      cjkChars,
      latinWords,
      codeLines,
      mathBlocks,
      inlineMathCount,
      figureCount,
    }
  }

  const rawMinutes =
    cjkChars / CJK_CHARS_PER_MIN +
    latinWords / LATIN_WORDS_PER_MIN +
    codeLines / CODE_LINES_PER_MIN +
    mathBlocks * MINUTES_PER_DISPLAY_MATH +
    inlineMathCount * MINUTES_PER_INLINE_MATH +
    figureCount * MINUTES_PER_FIGURE

  return {
    minutes: Math.max(1, Math.ceil(rawMinutes)),
    cjkChars,
    latinWords,
    codeLines,
    mathBlocks,
    inlineMathCount,
    figureCount,
  }
}

export const calculateReadingTime = (
  blocks: ContentBlockLike[] | null | undefined,
): number => calculateReadingTimeBreakdown(blocks).minutes
