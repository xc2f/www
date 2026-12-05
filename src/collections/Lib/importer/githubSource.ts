import { parseFrontmatter } from './frontmatter'

export type GitHubMarkdownFile = {
  filename: string
  slug: string
  title: string
  sourceUrl: string
  description?: string
  author?: string
  publishedDate?: string
  markdown: string
}

type GitHubContentItem = {
  type: 'file' | 'dir' | string
  name: string
  path: string
  download_url?: string | null
  html_url?: string
}

const slugFromFilename = (filename: string): string =>
  filename
    .replace(/\.(mdx?|markdown|html?)$/i, '')
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '')

const titleFromFilename = (filename: string): string =>
  filename
    .replace(/\.(mdx?|markdown)$/i, '')
    .replace(/[-_]+/g, ' ')
    .replace(/\b\w/g, (ch) => ch.toUpperCase())

const buildGitHubHeaders = (): Record<string, string> => {
  const headers: Record<string, string> = {
    Accept: 'application/vnd.github+json',
    'User-Agent': 'xc2f-lib-importer',
  }
  const token = process.env.LIB_GITHUB_TOKEN || process.env.GITHUB_TOKEN
  if (token) {
    headers.Authorization = `Bearer ${token}`
  }
  return headers
}

export type ParsedGitHubUrl =
  | { kind: 'raw'; rawUrl: string; filename: string }
  | { kind: 'blob'; owner: string; repo: string; ref: string; path: string }
  | { kind: 'tree'; owner: string; repo: string; ref: string; path: string }

export const parseGitHubSourceUrl = (url: string): ParsedGitHubUrl | null => {
  const trimmed = url.trim()

  // Raw markdown URL
  if (/^https?:\/\/raw\.githubusercontent\.com\//i.test(trimmed)) {
    const filename = trimmed.split('/').pop() || 'document.md'
    return { kind: 'raw', rawUrl: trimmed, filename }
  }

  // Standard GitHub blob/tree URL
  const match = trimmed.match(
    /^https?:\/\/github\.com\/([^/]+)\/([^/]+)\/(tree|blob)\/([^/]+)(?:\/(.*))?$/i,
  )
  if (!match) return null

  return {
    kind: match[3]!.toLowerCase() as 'tree' | 'blob',
    owner: match[1]!,
    repo: match[2]!,
    ref: match[4]!,
    path: (match[5] ?? '').replace(/^\/+|\/+$/g, ''),
  }
}

const fetchRawMarkdown = async (
  rawUrl: string,
  filename: string,
  sourceUrl: string,
): Promise<GitHubMarkdownFile> => {
  const res = await fetch(rawUrl, {
    headers: { 'User-Agent': 'xc2f-lib-importer' },
    signal: AbortSignal.timeout(20_000),
  })
  if (!res.ok) {
    throw new Error(`Failed to fetch markdown (${res.status}): ${rawUrl}`)
  }

  const rawText = await res.text()
  const { meta, body } = parseFrontmatter(rawText)

  const slug =
    (meta.slug && slugFromFilename(meta.slug)) ||
    (meta.permalink && slugFromFilename(meta.permalink.split('/').filter(Boolean).pop() || '')) ||
    slugFromFilename(filename) ||
    `doc-${Date.now().toString(36)}`

  return {
    filename,
    slug,
    title: meta.title || titleFromFilename(filename),
    sourceUrl,
    description: meta.description,
    author: meta.author,
    publishedDate: meta.publishedDate,
    markdown: body,
  }
}

/**
 * Fetches one Markdown file or all `.md`/`.mdx` files in a GitHub directory URL.
 */
export const fetchGitHubMarkdownSources = async (
  url: string,
  maxFiles = 20,
): Promise<GitHubMarkdownFile[]> => {
  const parsed = parseGitHubSourceUrl(url)
  if (!parsed) {
    throw new Error(
      '不支持的 GitHub URL 格式。请使用 github.com/<owner>/<repo>/tree/<branch>/<dir>、blob 文件链接或 raw.githubusercontent.com 链接。',
    )
  }

  if (parsed.kind === 'raw') {
    return [await fetchRawMarkdown(parsed.rawUrl, parsed.filename, url)]
  }

  if (parsed.kind === 'blob') {
    const rawUrl = `https://raw.githubusercontent.com/${parsed.owner}/${parsed.repo}/${parsed.ref}/${parsed.path}`
    const filename = parsed.path.split('/').pop() || 'document.md'
    return [await fetchRawMarkdown(rawUrl, filename, url)]
  }

  // Directory mode via GitHub Contents API
  const apiUrl = `https://api.github.com/repos/${parsed.owner}/${parsed.repo}/contents/${parsed.path}?ref=${encodeURIComponent(parsed.ref)}`
  const res = await fetch(apiUrl, {
    headers: buildGitHubHeaders(),
    signal: AbortSignal.timeout(20_000),
  })

  if (!res.ok) {
    throw new Error(`GitHub API 请求失败 (${res.status}): ${await res.text()}`)
  }

  const items = (await res.json()) as GitHubContentItem[]
  if (!Array.isArray(items)) {
    throw new Error('目标 GitHub 路径不是目录。')
  }

  const mdItems = items
    .filter((item) => item.type === 'file' && /\.(mdx?|markdown)$/i.test(item.name))
    .sort((a, b) => a.name.localeCompare(b.name, undefined, { numeric: true }))
    .slice(0, Math.max(1, Math.min(maxFiles, 50)))

  const results: GitHubMarkdownFile[] = []
  for (const item of mdItems) {
    const rawUrl =
      item.download_url ||
      `https://raw.githubusercontent.com/${parsed.owner}/${parsed.repo}/${parsed.ref}/${item.path}`
    const sourceUrl =
      item.html_url ||
      `https://github.com/${parsed.owner}/${parsed.repo}/blob/${parsed.ref}/${item.path}`
    results.push(await fetchRawMarkdown(rawUrl, item.name, sourceUrl))
  }

  return results
}
