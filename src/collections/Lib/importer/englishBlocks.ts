import { parseBilingualMarkdown, type ParsedContentBlock } from '../markdownImporter'
import { normalizeMarkdownEmphasis } from '../utils/normalizeEmphasis'
import { stripTwoslashDirectives } from './frontmatter'

const KNOWN_REPO_SITE_BASES: { pattern: RegExp; baseUrl: string }[] = [
  {
    pattern: /^https?:\/\/(?:github\.com|raw\.githubusercontent\.com)\/microsoft\/TypeScript-Website\//i,
    baseUrl: 'https://www.typescriptlang.org/',
  },
]

export const resolveBaseUrlForSource = (sourceUrl?: string | null): string | null => {
  if (!sourceUrl?.trim()) return null
  const trimmed = sourceUrl.trim()

  for (const entry of KNOWN_REPO_SITE_BASES) {
    if (entry.pattern.test(trimmed)) {
      return entry.baseUrl
    }
  }

  try {
    return new URL(trimmed).toString()
  } catch {
    return null
  }
}

/**
 * Rewrites relative Markdown links (e.g. `[target](/tsconfig#target)`) into absolute URLs
 * based on the source site's base URL so they never 404 on the `lib` sub-site.
 */
export const resolveRelativeMarkdownLinks = (text: string, baseUrl: string): string => {
  return text.replace(/(!?\[[^\]]+\]\()([^)\s]+)([^)]*\))/g, (full, prefix, href: string, suffix) => {
    const trimmedHref = href.trim()
    if (
      !trimmedHref ||
      trimmedHref.startsWith('#') ||
      /^(?:https?:|mailto:|tel:|data:)/i.test(trimmedHref)
    ) {
      return full
    }

    try {
      const resolved = new URL(trimmedHref, baseUrl).toString()
      return `${prefix}${resolved}${suffix}`
    } catch {
      return full
    }
  })
}

/**
 * Converts a raw English (or already bilingual) Markdown document into `contentBlocks`.
 * Optionally strips Twoslash compiler directives from TypeScript code fences
 * and resolves relative Markdown links against `sourceUrl`.
 */
export const markdownToImportBlocks = (
  markdown: string,
  options: { stripTwoslash?: boolean; sourceUrl?: string | null } = {},
): ParsedContentBlock[] => {
  const blocks = parseBilingualMarkdown(markdown)
  const baseUrl = resolveBaseUrlForSource(options.sourceUrl)

  return blocks.map((block) => {
    if (block.blockType === 'codeBlock' && options.stripTwoslash) {
      const lang = block.language.toLowerCase()
      if (lang === 'ts' || lang === 'tsx' || lang === 'typescript' || lang === 'js' || lang === 'jsx') {
        return {
          ...block,
          code: stripTwoslashDirectives(block.code),
        }
      }
      return block
    }

    if (block.blockType === 'biParagraph' || block.blockType === 'callout') {
      const zh = baseUrl ? resolveRelativeMarkdownLinks(block.zh, baseUrl) : block.zh
      const en =
        block.en !== undefined
          ? baseUrl
            ? resolveRelativeMarkdownLinks(block.en, baseUrl)
            : block.en
          : undefined
      return {
        ...block,
        zh: normalizeMarkdownEmphasis(zh),
        ...(en !== undefined ? { en: normalizeMarkdownEmphasis(en) } : {}),
      }
    }

    if (block.blockType === 'biHeading') {
      return {
        ...block,
        zh: normalizeMarkdownEmphasis(block.zh),
        ...(block.en !== undefined ? { en: normalizeMarkdownEmphasis(block.en) } : {}),
      }
    }

    return block
  })
}
