import { populateHeadingAnchors } from './utils/anchor'

export type ParsedBiParagraphBlock = {
  blockType: 'biParagraph'
  zh: string
  en?: string
  translatorNote?: string
}

export type ParsedBiHeadingBlock = {
  blockType: 'biHeading'
  level: 'h2' | 'h3' | 'h4'
  zh: string
  en?: string
  anchor?: string
}

export type ParsedCodeBlock = {
  blockType: 'codeBlock'
  language: string
  filename?: string
  code: string
  caption?: string
}

export type ParsedMathBlock = {
  blockType: 'mathBlock'
  latex: string
  caption?: string
}

export type ParsedCalloutBlock = {
  blockType: 'callout'
  variant: 'note' | 'warning' | 'translator'
  zh: string
  en?: string
}

export type ParsedContentBlock =
  | ParsedBiParagraphBlock
  | ParsedBiHeadingBlock
  | ParsedCodeBlock
  | ParsedMathBlock
  | ParsedCalloutBlock

const CJK_TEST_REGEX = /[\u4e00-\u9fff\u3400-\u4dbf]/
const TRANSLATOR_NOTE_REGEX = /^(?:译者注|译注|注|translator\s*note)\s*[：:]\s*([\s\S]+)$/i

export const hasCjk = (text: string): boolean => CJK_TEST_REGEX.test(text)

const parseFenceHeader = (info: string): { language: string; filename?: string } => {
  const trimmed = info.trim()
  if (!trimmed) return { language: 'text' }

  // Support ```ts:src/app.ts
  const colonMatch = trimmed.match(/^([a-zA-Z0-9_+-]+):([^\s]+)$/)
  if (colonMatch) {
    return {
      language: colonMatch[1]!.toLowerCase(),
      filename: colonMatch[2]!.trim(),
    }
  }

  // Support ```ts filename="src/app.ts" or ```ts title="src/app.ts"
  const tokens = trimmed.split(/\s+/)
  const language = tokens[0]!.toLowerCase()
  const rest = trimmed.slice(tokens[0]!.length).trim()

  const attrMatch = rest.match(/(?:filename|title|file)=["']?([^"'\s]+)["']?/i)
  if (attrMatch) {
    return { language, filename: attrMatch[1]!.trim() }
  }

  return { language }
}

const mapCalloutVariant = (raw: string): 'note' | 'warning' | 'translator' => {
  const upper = raw.toUpperCase()
  if (upper === 'WARNING' || upper === 'CAUTION' || upper === 'IMPORTANT') return 'warning'
  if (upper === 'TRANSLATOR' || upper === 'TIP') return 'translator'
  return 'note'
}

const normalizeHeadingLevel = (hashes: string): 'h2' | 'h3' | 'h4' => {
  if (hashes.length <= 2) return 'h2'
  if (hashes.length === 3) return 'h3'
  return 'h4'
}

type RawToken =
  | { kind: 'heading'; level: 'h2' | 'h3' | 'h4'; text: string }
  | { kind: 'code'; language: string; filename?: string; code: string }
  | { kind: 'math'; latex: string }
  | { kind: 'callout'; variant: 'note' | 'warning' | 'translator'; body: string }
  | { kind: 'paragraph'; text: string }

const tokenizeMarkdown = (markdown: string): RawToken[] => {
  const lines = markdown.replace(/\r\n/g, '\n').split('\n')
  const tokens: RawToken[] = []
  let i = 0

  while (i < lines.length) {
    const line = lines[i]!
    const trimmed = line.trim()

    // Skip blank lines and horizontal dividers
    if (!trimmed || /^-{3,}$/.test(trimmed) || /^\*{3,}$/.test(trimmed)) {
      i += 1
      continue
    }

    // Skip single-line or multi-line standalone HTML comments (e.g. <!-- prettier-ignore -->)
    if (trimmed.startsWith('<!--')) {
      while (i < lines.length && !lines[i]!.includes('-->')) {
        i += 1
      }
      if (i < lines.length) i += 1
      continue
    }

    // 1. Fenced code block (``` or ~~~)
    const fenceMatch = trimmed.match(/^(`{3,}|~{3,})(.*)$/)
    if (fenceMatch) {
      const fence = fenceMatch[1]!
      const { language, filename } = parseFenceHeader(fenceMatch[2] ?? '')
      const codeLines: string[] = []
      i += 1
      while (i < lines.length && !lines[i]!.trim().startsWith(fence)) {
        codeLines.push(lines[i]!)
        i += 1
      }
      if (i < lines.length) i += 1 // skip closing fence
      tokens.push({
        kind: 'code',
        language,
        filename,
        code: codeLines.join('\n'),
      })
      continue
    }

    // 2. Display math block ($$ ... $$)
    if (trimmed.startsWith('$$')) {
      // Single-line $$...$$
      if (trimmed.length > 4 && trimmed.endsWith('$$')) {
        const latex = trimmed.slice(2, -2).trim()
        if (latex) tokens.push({ kind: 'math', latex })
        i += 1
        continue
      }

      // Multi-line $$ ... $$
      const mathLines: string[] = []
      const firstLineRest = trimmed.slice(2).trim()
      if (firstLineRest) mathLines.push(firstLineRest)
      i += 1
      while (i < lines.length) {
        const currentTrimmed = lines[i]!.trim()
        if (currentTrimmed.endsWith('$$')) {
          const beforeClose = currentTrimmed.slice(0, -2).trim()
          if (beforeClose) mathLines.push(beforeClose)
          i += 1
          break
        }
        mathLines.push(lines[i]!)
        i += 1
      }
      const latex = mathLines.join('\n').trim()
      if (latex) tokens.push({ kind: 'math', latex })
      continue
    }

    // 3. Heading (# .. ####)
    const headingMatch = trimmed.match(/^(#{1,6})\s+(.+)$/)
    if (headingMatch) {
      tokens.push({
        kind: 'heading',
        level: normalizeHeadingLevel(headingMatch[1]!),
        text: headingMatch[2]!.trim(),
      })
      i += 1
      continue
    }

    // 4. Callout or plain blockquote (> [!NOTE] / > [!WARNING] / > [!TRANSLATOR] or plain > ...)
    if (trimmed.startsWith('>')) {
      const calloutMatch = trimmed.match(
        /^>\s*\[!(NOTE|WARNING|CAUTION|IMPORTANT|TRANSLATOR|TIP)\]\s*(.*)$/i,
      )
      const variant = calloutMatch ? mapCalloutVariant(calloutMatch[1]!) : 'note'
      const bodyLines: string[] = []
      if (calloutMatch) {
        if (calloutMatch[2]?.trim()) bodyLines.push(calloutMatch[2].trim())
      } else {
        const firstBody = trimmed.replace(/^>\s?/, '')
        if (firstBody) bodyLines.push(firstBody)
      }
      i += 1
      while (i < lines.length && lines[i]!.trim().startsWith('>')) {
        bodyLines.push(lines[i]!.trim().replace(/^>\s?/, ''))
        i += 1
      }
      const body = bodyLines.join('\n').trim()
      if (body) {
        tokens.push({
          kind: 'callout',
          variant,
          body,
        })
      }
      continue
    }

    // 5. Regular paragraph (accumulate lines until blank line or block boundary)
    const paraLines: string[] = [line]
    i += 1
    while (i < lines.length) {
      const nextTrimmed = lines[i]!.trim()
      if (
        !nextTrimmed ||
        /^-{3,}$/.test(nextTrimmed) ||
        /^\*{3,}$/.test(nextTrimmed) ||
        /^(`{3,}|~{3,})/.test(nextTrimmed) ||
        nextTrimmed.startsWith('$$') ||
        /^#{1,6}\s+/.test(nextTrimmed) ||
        nextTrimmed.startsWith('>')
      ) {
        break
      }
      paraLines.push(lines[i]!)
      i += 1
    }

    const text = paraLines
      .join('\n')
      // Strip inline HTML comments outside inline code spans
      .replace(/(`+)[\s\S]*?\1|<!--[\s\S]*?-->/g, (match, codeFence) => (codeFence ? match : ''))
      .trim()
    if (text) {
      tokens.push({ kind: 'paragraph', text })
    }
  }

  return tokens
}

/**
 * Parses alternating Chinese/English Markdown (including fenced code blocks,
 * $$ math blocks, headings, callouts, and translator notes) into `lib-entries` `contentBlocks`.
 */
export const parseBilingualMarkdown = (markdown: string): ParsedContentBlock[] => {
  const tokens = tokenizeMarkdown(markdown)
  const blocks: ParsedContentBlock[] = []

  let i = 0
  while (i < tokens.length) {
    const token = tokens[i]!

    if (token.kind === 'code') {
      blocks.push({
        blockType: 'codeBlock',
        language: token.language,
        ...(token.filename ? { filename: token.filename } : {}),
        code: token.code,
      })
      i += 1
      continue
    }

    if (token.kind === 'math') {
      blocks.push({
        blockType: 'mathBlock',
        latex: token.latex,
      })
      i += 1
      continue
    }

    if (token.kind === 'callout') {
      const segments = token.body
        .split(/\n{2,}/)
        .map((s) => s.trim())
        .filter(Boolean)

      const zhParts: string[] = []
      const enParts: string[] = []
      for (const seg of segments) {
        if (hasCjk(seg)) zhParts.push(seg)
        else enParts.push(seg)
      }

      blocks.push({
        blockType: 'callout',
        variant: token.variant,
        zh: zhParts.join('\n\n') || enParts.join('\n\n') || '',
        ...(zhParts.length > 0 && enParts.length > 0 ? { en: enParts.join('\n\n') } : {}),
      })
      i += 1
      continue
    }

    if (token.kind === 'heading') {
      // Single-line bilingual heading: "中文标题 | English Title"
      if (token.text.includes(' | ')) {
        const [left, right] = token.text.split(' | ', 2).map((s) => s.trim())
        if (left && right) {
          const leftIsZh = hasCjk(left)
          blocks.push({
            blockType: 'biHeading',
            level: token.level,
            zh: leftIsZh ? left : right,
            en: leftIsZh ? right : left,
          })
          i += 1
          continue
        }
      }

      // Consecutive heading pair at the same level (ZH + EN or EN + ZH)
      const next = tokens[i + 1]
      if (
        next &&
        next.kind === 'heading' &&
        next.level === token.level &&
        hasCjk(token.text) !== hasCjk(next.text)
      ) {
        const firstIsZh = hasCjk(token.text)
        blocks.push({
          blockType: 'biHeading',
          level: token.level,
          zh: firstIsZh ? token.text : next.text,
          en: firstIsZh ? next.text : token.text,
        })
        i += 2
        continue
      }

      blocks.push({
        blockType: 'biHeading',
        level: token.level,
        zh: token.text,
        ...(hasCjk(token.text) ? {} : { en: token.text }),
      })
      i += 1
      continue
    }

    // Paragraph handling
    // Check if this paragraph is a translator note attaching to the previous biParagraph
    const noteMatch = token.text.match(TRANSLATOR_NOTE_REGEX)
    const lastBlock = blocks[blocks.length - 1]
    if (noteMatch && lastBlock && lastBlock.blockType === 'biParagraph' && !lastBlock.translatorNote) {
      lastBlock.translatorNote = noteMatch[1]!.trim()
      i += 1
      continue
    }

    const next = tokens[i + 1]
    const currentIsZh = hasCjk(token.text)

    if (
      next &&
      next.kind === 'paragraph' &&
      !TRANSLATOR_NOTE_REGEX.test(next.text) &&
      currentIsZh !== hasCjk(next.text)
    ) {
      blocks.push({
        blockType: 'biParagraph',
        zh: currentIsZh ? token.text : next.text,
        en: currentIsZh ? next.text : token.text,
      })
      i += 2
      continue
    }

    // Standalone paragraph
    if (currentIsZh) {
      blocks.push({
        blockType: 'biParagraph',
        zh: token.text,
      })
    } else {
      blocks.push({
        blockType: 'biParagraph',
        zh: token.text,
        en: token.text,
      })
    }
    i += 1
  }

  return populateHeadingAnchors(blocks)
}
