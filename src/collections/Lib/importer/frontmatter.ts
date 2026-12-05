export type ParsedFrontmatter = {
  title?: string
  description?: string
  author?: string
  publishedDate?: string
  permalink?: string
  slug?: string
}

/**
 * Lightweight YAML frontmatter parser for Markdown/MDX documents.
 * Extracts common documentation metadata without external YAML dependencies.
 */
export const parseFrontmatter = (
  raw: string,
): { meta: ParsedFrontmatter; body: string } => {
  const normalized = raw.replace(/\r\n/g, '\n')
  if (!normalized.startsWith('---\n')) {
    return { meta: {}, body: normalized }
  }

  const endIndex = normalized.indexOf('\n---', 4)
  if (endIndex === -1) {
    return { meta: {}, body: normalized }
  }

  const header = normalized.slice(4, endIndex)
  const body = normalized.slice(endIndex + 4).replace(/^\s*\n/, '')
  const meta: ParsedFrontmatter = {}

  for (const line of header.split('\n')) {
    const match = line.match(/^([a-zA-Z0-9_-]+)\s*:\s*(.+)$/)
    if (!match) continue
    const key = match[1]!.trim().toLowerCase()
    const value = match[2]!.trim().replace(/^['"]|['"]$/g, '')
    if (!value) continue

    if (key === 'title') meta.title = value
    else if (key === 'description' || key === 'oneline' || key === 'summary') {
      meta.description = meta.description ?? value
    } else if (key === 'author') meta.author = value
    else if (key === 'date' || key === 'publisheddate' || key === 'published_at') {
      meta.publishedDate = value
    } else if (key === 'permalink') meta.permalink = value
    else if (key === 'slug') meta.slug = value
  }

  return { meta, body }
}

/**
 * Strips TypeScript Twoslash compiler directives (e.g., `// @errors: 2322`, `// ---cut---`)
 * from fenced code blocks when importing docs like TypeScript Handbook.
 */
export const stripTwoslashDirectives = (code: string): string => {
  const lines = code.replace(/\r\n/g, '\n').split('\n')
  const cutIndex = lines.findIndex((line) => /^\s*\/\/\s*---cut---\s*$/.test(line))
  const afterCut = cutIndex >= 0 ? lines.slice(cutIndex + 1) : lines

  return afterCut
    .filter((line) => !/^\s*\/\/\s*@[a-zA-Z]+(?::|\s|$)/.test(line))
    .join('\n')
    .trim()
}
