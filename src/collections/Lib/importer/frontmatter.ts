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
 * Strips TypeScript Twoslash compiler directives (e.g. `// @errors: 2322`,
 * `// ---cut---`, `// ---cut-after---`, `// ---cut-start---`..`// ---cut-end---`,
 * and `// ^?` quickinfo queries) from fenced code blocks when importing docs
 * like the TypeScript Handbook.
 */
export const stripTwoslashDirectives = (code: string): string => {
  const lines = code.replace(/\r\n/g, '\n').split('\n')

  // Drop everything up to and including `// ---cut---` / `// ---cut-before---`
  const cutIndex = lines.findIndex((line) => /^\s*\/\/\s*---cut(?:-before)?---\s*$/.test(line))
  let working = cutIndex >= 0 ? lines.slice(cutIndex + 1) : lines

  // Drop `// ---cut-after---` and everything following it
  const cutAfterIndex = working.findIndex((line) => /^\s*\/\/\s*---cut-after---\s*$/.test(line))
  if (cutAfterIndex >= 0) {
    working = working.slice(0, cutAfterIndex)
  }

  // Drop `// ---cut-start---` ... `// ---cut-end---` hidden ranges, `// @directive`, and `// ^?`
  const result: string[] = []
  let inHiddenRange = false
  for (const line of working) {
    if (/^\s*\/\/\s*---cut-start---\s*$/.test(line)) {
      inHiddenRange = true
      continue
    }
    if (/^\s*\/\/\s*---cut-end---\s*$/.test(line)) {
      inHiddenRange = false
      continue
    }
    if (inHiddenRange) continue
    if (/^\s*\/\/\s*@[a-zA-Z]+(?::|\s|$)/.test(line)) continue
    if (/^\s*\/\/\s*\^\?\s*$/.test(line)) continue
    result.push(line)
  }

  return result.join('\n').trim()
}
