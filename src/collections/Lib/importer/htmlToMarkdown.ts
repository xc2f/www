import TurndownService from 'turndown'
import { tables } from 'turndown-plugin-gfm'

export type ExtractedWebArticle = {
  title: string
  author?: string
  publishedDate?: string
  markdown: string
}

const decodeHtmlEntities = (value: string): string =>
  value
    .replace(/&amp;/g, '&')
    .replace(/&lt;/g, '<')
    .replace(/&gt;/g, '>')
    .replace(/&quot;/g, '"')
    .replace(/&#39;/g, "'")
    .replace(/&nbsp;/g, ' ')

const extractMetaTag = (html: string, names: string[]): string | undefined => {
  for (const name of names) {
    const escaped = name.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')
    const patterns = [
      new RegExp(
        `<meta[^>]+(?:name|property)=["']${escaped}["'][^>]+content=["']([^"']+)["'][^>]*>`,
        'i',
      ),
      new RegExp(
        `<meta[^>]+content=["']([^"']+)["'][^>]+(?:name|property)=["']${escaped}["'][^>]*>`,
        'i',
      ),
    ]
    for (const pattern of patterns) {
      const match = html.match(pattern)
      if (match?.[1]?.trim()) {
        return decodeHtmlEntities(match[1].trim())
      }
    }
  }
  return undefined
}

const extractTitle = (html: string): string => {
  const ogTitle = extractMetaTag(html, ['og:title', 'twitter:title'])
  if (ogTitle) return ogTitle

  const h1Match = html.match(/<h1[^>]*>([\s\S]*?)<\/h1>/i)
  if (h1Match?.[1]) {
    const cleaned = decodeHtmlEntities(h1Match[1].replace(/<[^>]+>/g, '').trim())
    if (cleaned) return cleaned
  }

  const titleMatch = html.match(/<title[^>]*>([\s\S]*?)<\/title>/i)
  if (titleMatch?.[1]) {
    return decodeHtmlEntities(titleMatch[1].replace(/\s*[|\-–—]\s*[^|\-–—]+$/, '').trim())
  }

  return 'Untitled Article'
}

/**
 * Restores KaTeX / MathJax `<annotation encoding="application/x-tex">` elements
 * back into `$...$` / `$$...$$` before HTML-to-Markdown conversion.
 */
const restoreMathAnnotations = (html: string): string => {
  // Display math blocks
  let result = html.replace(
    /<(?:span|div)[^>]*class=["'][^"']*katex-display[^"']*["'][^>]*>[\s\S]*?<annotation[^>]*encoding=["']application\/x-tex["'][^>]*>([\s\S]*?)<\/annotation>[\s\S]*?<\/(?:span|div)>/gi,
    (_, tex: string) => `<lib-math-display>${tex.trim()}</lib-math-display>`,
  )

  // Inline KaTeX math
  result = result.replace(
    /<span[^>]*class=["'][^"']*katex[^"']*["'][^>]*>[\s\S]*?<annotation[^>]*encoding=["']application\/x-tex["'][^>]*>([\s\S]*?)<\/annotation>[\s\S]*?<\/span>/gi,
    (_, tex: string) => `<lib-math-inline>${tex.trim()}</lib-math-inline>`,
  )

  return result
}

const pickMainContainer = (html: string): string => {
  const selectors = [
    /<article\b[^>]*>([\s\S]*?)<\/article>/i,
    /<main\b[^>]*>([\s\S]*?)<\/main>/i,
    /<div[^>]+role=["']main["'][^>]*>([\s\S]*?)<\/div>/i,
    /<body\b[^>]*>([\s\S]*?)<\/body>/i,
  ]

  for (const regex of selectors) {
    const match = html.match(regex)
    if (match?.[1] && match[1].trim().length > 200) {
      return match[1]
    }
  }

  return html
}

const stripNoiseElements = (html: string): string =>
  html
    .replace(/<!--[\s\S]*?-->/g, '')
    .replace(/<(script|style|noscript|nav|header|footer|aside|form|button|svg)\b[^>]*>[\s\S]*?<\/\1>/gi, '')

/**
 * Extracts main article metadata and clean Markdown from raw HTML
 * using deterministic DOM-level cleanup + Turndown GFM (zero LLM tokens).
 */
export const extractMarkdownFromHtml = (html: string): ExtractedWebArticle => {
  const title = extractTitle(html)
  const author = extractMetaTag(html, ['author', 'article:author', 'twitter:creator'])
  const publishedDate = extractMetaTag(html, [
    'article:published_time',
    'pubdate',
    'publish_date',
    'date',
  ])

  const mainHtml = stripNoiseElements(restoreMathAnnotations(pickMainContainer(html)))

  const turndown = new TurndownService({
    headingStyle: 'atx',
    codeBlockStyle: 'fenced',
    bulletListMarker: '-',
    emDelimiter: '*',
    strongDelimiter: '**',
  })
  turndown.use(tables)

  // Preserve raw unescaped LaTeX math extracted from KaTeX/MathJax annotations
  turndown.addRule('libMathDisplay', {
    filter: (node) => node.nodeName === 'LIB-MATH-DISPLAY',
    replacement: (_content, node) => `\n\n$$\n${(node.textContent ?? '').trim()}\n$$\n\n`,
  })
  turndown.addRule('libMathInline', {
    filter: (node) => node.nodeName === 'LIB-MATH-INLINE',
    replacement: (_content, node) => `$${(node.textContent ?? '').trim()}$`,
  })

  // Preserve language class on fenced code blocks
  turndown.addRule('fencedCodeWithLang', {
    filter: (node) =>
      node.nodeName === 'PRE' &&
      Boolean(node.firstChild && node.firstChild.nodeName === 'CODE'),
    replacement: (_content, node) => {
      const codeEl = node.firstChild as HTMLElement
      const className = codeEl.getAttribute?.('class') ?? ''
      const langMatch = className.match(/(?:language-|lang-)([a-zA-Z0-9_+-]+)/)
      const lang = langMatch?.[1] ?? ''
      const text = (codeEl.textContent ?? '').replace(/\n$/, '')
      return `\n\n\`\`\`${lang}\n${text}\n\`\`\`\n\n`
    },
  })

  const markdown = turndown
    .turndown(mainHtml)
    .replace(/\n{3,}/g, '\n\n')
    .trim()

  return {
    title,
    author,
    publishedDate,
    markdown,
  }
}
