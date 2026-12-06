import type { ContentBlockLike } from './anchor'

const CJK_REGEX = /[\u4e00-\u9fff\u3400-\u4dbf\u3000-\u303f\uff00-\uffef]/
const PLACEHOLDER_START = '\uE000'
const PLACEHOLDER_END = '\uE001'
const ASCII_WORD_CHAR = /[A-Za-z0-9_]/

/**
 * Normalizes CommonMark underscore emphasis (`_..._`, `__...__`, `___...___`)
 * into asterisk emphasis (`*...*`, `**...**`, `***...***`).
 *
 * CommonMark disables intraword underscore emphasis, which breaks italic/bold
 * rendering inside CJK prose where there are no spaces around emphasized words
 * (e.g. `捕获_大量_合法错误` or `_还能_从一开始就防止`).
 *
 * Protected spans (fenced code, inline code, LaTeX math, HTML tags, bare URLs,
 * and Markdown link/image destinations) and ASCII snake_case identifiers
 * (e.g. `foo_bar_baz`, `node_modules`) are left untouched.
 */
export const normalizeMarkdownEmphasis = (input: string): string => {
  if (!input || !input.includes('_')) return input

  const protectedSpans: string[] = []
  const stash = (segment: string): string => {
    const idx = protectedSpans.length
    protectedSpans.push(segment)
    return `${PLACEHOLDER_START}${idx}${PLACEHOLDER_END}`
  }

  // 1. Protect spans where underscores are literal syntax, not Markdown emphasis.
  // Order matters: fenced code -> inline code -> display math -> inline math ->
  // link/image URL destinations -> bare URLs -> HTML tags.
  let text = input
    // Fenced code blocks
    .replace(/(^|\n)(`{3,}|~{3,})[^\n]*\n[\s\S]*?\n\2(?=\n|$)/g, (match) => stash(match))
    // Inline code spans (supports single or multi-backtick delimiters)
    .replace(/(`+)([\s\S]*?)\1/g, (match) => stash(match))
    // Display math $$...$$
    .replace(/\$\$[\s\S]*?\$\$/g, (match) => stash(match))
    // Inline math $...$ (avoid matching escaped \$ or currency like $100)
    .replace(/(?<!\\)\$(?!\s)(?:\\\$|[^$\n])+?(?<!\s|\\)\$/g, (match) => stash(match))
    // Markdown link/image destinations: keep [label] exposed for emphasis normalization, protect (dest)
    .replace(/(\]\()([^)\n]+)(\))/g, (_m, open: string, dest: string, close: string) => {
      return `${open}${stash(dest)}${close}`
    })
    // Bare URLs (http/https/mailto)
    .replace(/\b(?:https?:\/\/|mailto:)[^\s<>()]+/gi, (match) => stash(match))
    // HTML tags (attributes may contain underscores)
    .replace(/<\/?[a-zA-Z][^>\n]*>/g, (match) => stash(match))

  const replaceDelimiter = (source: string, delimiter: '___' | '__' | '_'): string => {
    const replacementMarker = '*'.repeat(delimiter.length)
    // An underscore delimiter directly flanked by ASCII word characters on BOTH sides
    // (like `foo_bar`) is an identifier separator, never an opening or closing emphasis mark.
    const openBoundary = `(?<!\\\\)(?<!_)(?:(?<![A-Za-z0-9])|(?=${delimiter}[^A-Za-z0-9_\\s]))`
    const closeBoundary = `(?:(?![A-Za-z0-9])|(?<=[^A-Za-z0-9_\\s]${delimiter}))(?!_)`
    const pattern = new RegExp(
      `${openBoundary}${delimiter}(?!\\s|_)` +
        `((?:[^_\\n]|\\n(?!\\n))+?)` +
        `(?<!\\s|_|\\\\)${delimiter}${closeBoundary}`,
      'g',
    )

    return source.replace(pattern, (full, inner: string, offset: number, str: string) => {
      const charBefore = offset > 0 ? str[offset - 1]! : ''
      const charAfter = offset + full.length < str.length ? str[offset + full.length]! : ''

      // If inner text is pure non-CJK (e.g. English or ASCII identifiers),
      // require non-ASCII-word boundaries so snake_case like `foo_bar_baz` is never touched.
      if (!CJK_REGEX.test(inner)) {
        if (
          (charBefore && ASCII_WORD_CHAR.test(charBefore)) ||
          (charAfter && ASCII_WORD_CHAR.test(charAfter))
        ) {
          return full
        }
      }

      if (!inner.trim()) return full

      return `${replacementMarker}${inner}${replacementMarker}`
    })
  }

  // Process longer delimiters first so ___ and __ are not partially matched as _
  text = replaceDelimiter(text, '___')
  text = replaceDelimiter(text, '__')
  text = replaceDelimiter(text, '_')

  // Restore protected spans (iterate in case of any nesting)
  if (protectedSpans.length > 0) {
    const restoreRegex = new RegExp(`${PLACEHOLDER_START}(\\d+)${PLACEHOLDER_END}`, 'g')
    text = text.replace(restoreRegex, (_m, idxStr: string) => {
      return protectedSpans[Number(idxStr)] ?? ''
    })
  }

  return text
}

/**
 * Applies `normalizeMarkdownEmphasis` to all prose fields of Lib content blocks
 * (`biHeading`, `biParagraph`, `callout`), leaving `codeBlock` and `mathBlock` untouched.
 */
export const normalizeBlocksEmphasis = <T extends ContentBlockLike>(blocks: T[]): T[] => {
  return blocks.map((block) => {
    if (!block || typeof block !== 'object') return block

    if (
      block.blockType === 'biParagraph' ||
      block.blockType === 'biHeading' ||
      block.blockType === 'callout'
    ) {
      let changed = false
      const next = { ...block }

      if (typeof block.zh === 'string') {
        const normalizedZh = normalizeMarkdownEmphasis(block.zh)
        if (normalizedZh !== block.zh) {
          next.zh = normalizedZh
          changed = true
        }
      }

      if (typeof block.en === 'string') {
        const normalizedEn = normalizeMarkdownEmphasis(block.en)
        if (normalizedEn !== block.en) {
          next.en = normalizedEn
          changed = true
        }
      }

      if (typeof block.translatorNote === 'string') {
        const normalizedNote = normalizeMarkdownEmphasis(block.translatorNote)
        if (normalizedNote !== block.translatorNote) {
          next.translatorNote = normalizedNote
          changed = true
        }
      }

      return changed ? next : block
    }

    return block
  })
}
