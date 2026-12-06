import { getPayload, type Payload } from 'payload'
import { afterAll, afterEach, beforeAll, describe, expect, it, vi } from 'vitest'

import { markdownToImportBlocks } from '@/collections/Lib/importer/englishBlocks'
import { parseFrontmatter, stripTwoslashDirectives } from '@/collections/Lib/importer/frontmatter'
import { extractMarkdownFromHtml } from '@/collections/Lib/importer/htmlToMarkdown'
import {
  hasUnbalancedBackticks,
  reviewAndRepairLibBlocks,
  reviewLibBlocks,
} from '@/collections/Lib/importer/reviewBlocks'
import { normalizeMarkdownEmphasis } from '@/collections/Lib/utils/normalizeEmphasis'
import { parseLlmJson } from '@/collections/Lib/utils/parseLlmJson'
import config from '@/payload.config'

let payload: Payload

describe('Lib automated HTML & Frontmatter extractors', () => {
  it('extracts main article HTML, strips nav/footer, restores KaTeX annotations, and keeps fenced code', () => {
    const html = `
      <html>
        <head>
          <title>Matrix Math | Tech Docs</title>
          <meta name="author" content="Jane Doe" />
        </head>
        <body>
          <header><nav><a href="/">Home</a><a href="/docs">Docs</a></nav></header>
          <aside>Sidebar TOC noise</aside>
          <article>
            <h1>Matrix Math</h1>
            <p>A vector transform is <span class="katex"><annotation encoding="application/x-tex">A\\mathbf{x}</annotation></span>.</p>
            <div class="katex-display"><annotation encoding="application/x-tex">\\det(A) \\neq 0</annotation></div>
            <pre><code class="language-ts">const x: number = 42\n</code></pre>
          </article>
          <footer>Copyright 2026</footer>
        </body>
      </html>
    `

    const result = extractMarkdownFromHtml(html)
    expect(result.title).toBe('Matrix Math')
    expect(result.author).toBe('Jane Doe')
    expect(result.markdown).not.toContain('Sidebar TOC noise')
    expect(result.markdown).not.toContain('Copyright 2026')
    expect(result.markdown).toContain('$A\\mathbf{x}$')
    expect(result.markdown).toContain('$$\n\\det(A) \\neq 0\n$$')
    expect(result.markdown).toContain('```ts\nconst x: number = 42\n```')
  })

  it('parses frontmatter and strips Twoslash compiler directives', () => {
    const raw = `---
title: Everyday Types
oneline: The language primitives
permalink: /docs/handbook/2/everyday-types.html
---

## Primitives

Hello world.`
    const { meta, body } = parseFrontmatter(raw)
    expect(meta.title).toBe('Everyday Types')
    expect(meta.permalink).toBe('/docs/handbook/2/everyday-types.html')
    expect(body).toContain('## Primitives')

    const code = `// @errors: 2322
const hidden = true
// ---cut---
// @noErrors
const msg: string = "hello"
//    ^?
// ---cut-start---
const internalHelper = 1
// ---cut-end---
console.log(msg)
// ---cut-after---
const trailingHidden = 2`
    expect(stripTwoslashDirectives(code)).toBe('const msg: string = "hello"\nconsole.log(msg)')
  })

  it('detects unbalanced backticks, untranslated headings, broken math, and glossary mismatches, then repairs them', async () => {
    const blocks = [
      {
        blockType: 'biHeading',
        level: 'h2',
        en: '`tsc`, the TypeScript compiler',
        zh: '`,`tsc`，即 TypeScript 编译器',
      },
      {
        blockType: 'biHeading',
        level: 'h2',
        en: 'Erased Types',
        zh: 'Erased Types',
      },
      {
        blockType: 'biParagraph',
        en: 'The normal vector satisfies $n^T t = 0$.',
        zh: '垂直向量满足 $n^T t = 0。',
      },
    ]
    const glossary = [{ enTerm: 'Normal', zhTerm: '法线', keepOriginal: false }]

    const issues = reviewLibBlocks({
      title: '基础知识',
      originalTitle: 'The Basics',
      blocks,
      glossary,
    })

    expect(issues.map((i) => i.code)).toEqual(
      expect.arrayContaining([
        'UNBALANCED_BACKTICKS',
        'UNTRANSLATED',
        'UNBALANCED_MATH',
        'GLOSSARY_MISMATCH',
      ]),
    )

    const savedKey = process.env.LIB_AI_API_KEY
    const savedBase = process.env.LIB_AI_BASE_URL
    process.env.LIB_AI_API_KEY = 'mock-key'
    process.env.LIB_AI_BASE_URL = 'https://mock-llm.local/v1'

    vi.spyOn(globalThis, 'fetch').mockResolvedValueOnce(
      new Response(
        JSON.stringify({
          choices: [
            {
              message: {
                content: JSON.stringify({
                  repairs: [
                    // Priority 1: UNTRANSLATED (block 1)
                    '擦除的类型',
                    // Priority 2: UNBALANCED_BACKTICKS (block 0)
                    '`tsc`，即 TypeScript 编译器',
                    // Priority 3: UNBALANCED_MATH + GLOSSARY_MISMATCH (block 2)
                    '法线向量满足 $n^T t = 0$。',
                  ],
                }),
              },
            },
          ],
        }),
        { status: 200, headers: { 'Content-Type': 'application/json' } },
      ),
    )

    const repaired = await reviewAndRepairLibBlocks({
      title: '基础知识',
      originalTitle: 'The Basics',
      domain: 'graphics',
      blocks,
      glossary,
    })

    process.env.LIB_AI_API_KEY = savedKey
    process.env.LIB_AI_BASE_URL = savedBase
    vi.restoreAllMocks()

    expect(repaired.fixedCount).toBe(issues.length)
    expect(repaired.remainingIssues).toHaveLength(0)
    expect(repaired.blocks[0]?.zh).toBe('`tsc`，即 TypeScript 编译器')
    expect(repaired.blocks[1]?.zh).toBe('擦除的类型')
    expect(repaired.blocks[2]?.zh).toBe('法线向量满足 $n^T t = 0$。')
  })

  it('converts plain blockquotes to callouts and resolves relative Markdown links against source origin', () => {
    const md = `
<!-- prettier-ignore -->

See the [\`target\`](/tsconfig#target) option and [anchor](#local).

> This installs \`tsc\` globally.
> See [strict](/tsconfig#strict) for details.
`
    const blocks = markdownToImportBlocks(md, {
      sourceUrl:
        'https://github.com/microsoft/TypeScript-Website/blob/v2/packages/documentation/copy/en/handbook-v2/Basics.md',
    })

    expect(blocks).toHaveLength(2)
    expect(blocks[0]).toMatchObject({
      blockType: 'biParagraph',
      zh: 'See the [`target`](https://www.typescriptlang.org/tsconfig#target) option and [anchor](#local).',
    })
    expect(blocks[1]).toMatchObject({
      blockType: 'callout',
      variant: 'note',
      zh: expect.stringContaining('[strict](https://www.typescriptlang.org/tsconfig#strict)'),
    })
  })

  it('recovers from invalid LLM JSON backslash escapes like \\） and \\mathbf', () => {
    const brokenJson = '{"texts": ["— _别问为什么_\\）的 ECMAScript", "公式 $\\mathbf{v}$\\n换行"]}'
    const parsed = parseLlmJson<{ texts: string[] }>(brokenJson)
    expect(parsed.texts).toEqual(['— _别问为什么_\\）的 ECMAScript', '公式 $\\mathbf{v}$\n换行'])
  })

  it('normalizes underscore emphasis into asterisk emphasis while preserving code, math, URLs, and identifiers', () => {
    expect(normalizeMarkdownEmphasis('确实能捕获_大量_合法错误')).toBe('确实能捕获*大量*合法错误')
    expect(normalizeMarkdownEmphasis(' _还能_从一开始就防止我们犯下这些错误。')).toBe(
      ' *还能*从一开始就防止我们犯下这些错误。',
    )
    expect(normalizeMarkdownEmphasis('类型_检查器_。ES6 等——_不用问为什么_）')).toBe(
      '类型*检查器*。ES6 等——*不用问为什么*）',
    )
    expect(normalizeMarkdownEmphasis('TypeScript_还能_防止并强调__核心__和___关键___概念')).toBe(
      'TypeScript*还能*防止并强调**核心**和***关键***概念',
    )
    expect(normalizeMarkdownEmphasis('catch a _lot_ of type-_checker_ bugs and _type\nannotations_')).toBe(
      'catch a *lot* of type-*checker* bugs and *type\nannotations*',
    )

    // Protected spans and ASCII identifiers must remain intact
    expect(
      normalizeMarkdownEmphasis(
        '使用 `node_modules` 和 `foo_bar_baz`，公式 $a_1 + b_2$，链接 [查看 _文档_](https://example.com/my_doc_v2)，裸链接 https://example.com/a_b_c，标识符 foo_bar_baz、_foo_bar_ 和 foo_bar还有_大量_错误，转义 \\_原样\\_。',
      ),
    ).toBe(
      '使用 `node_modules` 和 `foo_bar_baz`，公式 $a_1 + b_2$，链接 [查看 *文档*](https://example.com/my_doc_v2)，裸链接 https://example.com/a_b_c，标识符 foo_bar_baz、_foo_bar_ 和 foo_bar还有*大量*错误，转义 \\_原样\\_。',
    )

    // HTML extraction emits asterisk emphasis instead of underscores
    const html = '<article><h1>Test</h1><p>This catches a <em>lot</em> of <strong>real</strong> bugs in the codebase with enough length to be selected as main article content easily and reliably.</p></article>'
    expect(extractMarkdownFromHtml(html).markdown).toContain('This catches a *lot* of **real** bugs')

    // Markdown import normalizes source underscore emphasis and strips multi-line / inline HTML comments
    const imported = markdownToImportBlocks(`
<!--
  multi-line comment
-->

TypeScript can _also_ <!-- inline note --> catch a _lot_ of bugs.
`)
    expect(imported).toHaveLength(1)
    expect(imported[0]).toMatchObject({
      blockType: 'biParagraph',
      zh: 'TypeScript can *also*  catch a *lot* of bugs.',
    })

    // CommonMark multi-backtick spans (e.g. `` ` ``) are balanced, while broken `,`tsc` is unbalanced
    expect(hasUnbalancedBackticks('使用反引号（`` ` `` 字符）的字符串')).toBe(false)
    expect(hasUnbalancedBackticks('`,`tsc`，即 TypeScript 编译器')).toBe(true)
  })
})

describe('Lib Admin automated import & translate Payload Jobs', () => {
  const createdEntryIds: (number | string)[] = []
  const createdGlossaryIds: (number | string)[] = []
  const createdJobIds: (number | string)[] = []

  const savedEnv = {
    LIB_AI_API_KEY: process.env.LIB_AI_API_KEY,
    LIB_AI_BASE_URL: process.env.LIB_AI_BASE_URL,
    LIB_AI_MODEL: process.env.LIB_AI_MODEL,
  }

  beforeAll(async () => {
    const payloadConfig = await config
    payload = await getPayload({ config: payloadConfig })
  })

  afterEach(() => {
    vi.restoreAllMocks()
    process.env.LIB_AI_API_KEY = savedEnv.LIB_AI_API_KEY
    process.env.LIB_AI_BASE_URL = savedEnv.LIB_AI_BASE_URL
    process.env.LIB_AI_MODEL = savedEnv.LIB_AI_MODEL
  })

  afterAll(async () => {
    for (const id of createdGlossaryIds) {
      await payload
        .delete({ collection: 'lib-glossary', id, context: { disableRevalidate: true } })
        .catch(() => {})
    }
    for (const id of createdEntryIds) {
      await payload
        .delete({ collection: 'lib-entries', id, context: { disableRevalidate: true } })
        .catch(() => {})
    }
    for (const id of createdJobIds) {
      await payload.delete({ collection: 'payload-jobs', id }).catch(() => {})
    }
  })

  it('imports a GitHub directory idempotently as drafts and translates text blocks while preserving code', async () => {
    const suffix = Date.now().toString(36)
    const slugA = `ts-basics-${suffix}`

    process.env.LIB_AI_API_KEY = 'mock-key'
    process.env.LIB_AI_BASE_URL = 'https://mock-llm.local/v1'
    process.env.LIB_AI_MODEL = 'mock-model'

    vi.spyOn(globalThis, 'fetch').mockImplementation(async (input, init) => {
      const url = typeof input === 'string' ? input : input.toString()

      if (url.includes('api.github.com/repos/microsoft/TypeScript-Website/contents/')) {
        return new Response(
          JSON.stringify([
            {
              type: 'file',
              name: `${slugA}.md`,
              path: `docs/${slugA}.md`,
              download_url: `https://raw.githubusercontent.com/microsoft/TypeScript-Website/v2/docs/${slugA}.md`,
              html_url: `https://github.com/microsoft/TypeScript-Website/blob/v2/docs/${slugA}.md`,
            },
          ]),
          { status: 200, headers: { 'Content-Type': 'application/json' } },
        )
      }

      if (url.includes(`raw.githubusercontent.com/microsoft/TypeScript-Website/v2/docs/${slugA}.md`)) {
        return new Response(
          `---
title: The Basics
slug: ${slugA}
---

## Static Type-Checking

TypeScript checks a program for errors before execution.

\`\`\`ts
// @errors: 2322
const hidden = 1
// ---cut---
const message: string = "hello"
\`\`\`
`,
          { status: 200, headers: { 'Content-Type': 'text/plain' } },
        )
      }

      if (url.includes('mock-llm.local/v1/chat/completions')) {
        const reqBody = JSON.parse(String(init?.body ?? '{}')) as {
          messages?: { role?: string; content?: string }[]
        }
        const sys = reqBody.messages?.[0]?.content ?? ''
        if (sys.includes('双语术语库')) {
          return new Response(
            JSON.stringify({
              choices: [
                {
                  message: {
                    content: JSON.stringify({
                      terms: [
                        {
                          enTerm: `Static Type-Checking-${suffix}`,
                          zhTerm: '静态类型检查',
                          shortDefinition: '在代码运行之前通过类型系统验证程序正确性的机制。',
                          keepOriginal: false,
                        },
                      ],
                    }),
                  },
                },
              ],
            }),
            { status: 200, headers: { 'Content-Type': 'application/json' } },
          )
        }

        return new Response(
          JSON.stringify({
            choices: [
              {
                message: {
                  content: JSON.stringify({
                    texts: [
                      '基础知识',
                      '静态类型检查',
                      'TypeScript 在程序执行前检查潜在错误。',
                    ],
                  }),
                },
              },
            ],
          }),
          { status: 200, headers: { 'Content-Type': 'application/json' } },
        )
      }

      throw new Error(`Unexpected fetch: ${url}`)
    })

    // 1. Queue & run import job
    const importJob = await payload.jobs.queue({
      task: 'import-lib-source',
      input: {
        mode: 'github',
        sourceUrl:
          'https://github.com/microsoft/TypeScript-Website/tree/v2/packages/documentation/copy/en/handbook-v2',
        domain: 'cs',
        entryType: 'tutorial',
        autoTranslate: true,
        maxFiles: 5,
        stripTwoslash: true,
      },
    })
    createdJobIds.push(importJob.id)

    await payload.jobs.run({
      where: { id: { equals: importJob.id } },
      silent: true,
    })

    const found = await payload.find({
      collection: 'lib-entries',
      draft: true,
      where: { slug: { equals: slugA } },
    })
    expect(found.docs).toHaveLength(1)
    const draft = found.docs[0]!
    createdEntryIds.push(draft.id)
    expect(draft._status).toBe('draft')

    // 2. Run queued translation job for this draft
    const translateJobs = await payload.find({
      collection: 'payload-jobs',
      where: {
        taskSlug: { equals: 'translate-lib-entry' },
        completedAt: { exists: false },
      },
      sort: '-createdAt',
      limit: 5,
    })
    for (const tj of translateJobs.docs) {
      createdJobIds.push(tj.id)
    }
    expect(translateJobs.docs.length).toBeGreaterThanOrEqual(1)

    await payload.jobs.run({
      where: { taskSlug: { equals: 'translate-lib-entry' } },
      silent: true,
    })

    const translated = await payload.findByID({
      collection: 'lib-entries',
      id: draft.id,
      draft: true,
    })

    expect(translated.title).toBe('基础知识')
    expect(translated._status).toBe('draft')
    expect(translated.contentBlocks).toHaveLength(3)

    const [heading, para, code] = translated.contentBlocks!
    expect(heading).toMatchObject({
      blockType: 'biHeading',
      zh: '静态类型检查',
      en: 'Static Type-Checking',
      anchor: 'static-type-checking',
    })
    expect(para).toMatchObject({
      blockType: 'biParagraph',
      zh: 'TypeScript 在程序执行前检查潜在错误。',
      en: 'TypeScript checks a program for errors before execution.',
    })
    expect(code).toMatchObject({
      blockType: 'codeBlock',
      language: 'ts',
      code: 'const message: string = "hello"',
    })

    // 2b. Verify candidate glossary term was auto-extracted as a draft linked to sourceEntry
    const extractedTerms = await payload.find({
      collection: 'lib-glossary',
      draft: true,
      where: { enTerm: { equals: `Static Type-Checking-${suffix}` } },
    })
    expect(extractedTerms.docs).toHaveLength(1)
    const candidateTerm = extractedTerms.docs[0]!
    createdGlossaryIds.push(candidateTerm.id)
    expect(candidateTerm._status).toBe('draft')
    expect(candidateTerm.zhTerm).toBe('静态类型检查')
    expect(
      typeof candidateTerm.sourceEntry === 'object'
        ? candidateTerm.sourceEntry?.id
        : candidateTerm.sourceEntry,
    ).toBe(draft.id)

    // Draft glossary term must remain hidden from public callers until manually published
    const publicTerms = await payload.find({
      collection: 'lib-glossary',
      where: { enTerm: { equals: `Static Type-Checking-${suffix}` } },
      overrideAccess: false,
    })
    expect(publicTerms.docs).toHaveLength(0)

    // 3. Re-running import is idempotent (skips already imported slug)
    const secondImportJob = await payload.jobs.queue({
      task: 'import-lib-source',
      input: {
        mode: 'github',
        sourceUrl:
          'https://github.com/microsoft/TypeScript-Website/tree/v2/packages/documentation/copy/en/handbook-v2',
        domain: 'cs',
        entryType: 'tutorial',
        autoTranslate: false,
        maxFiles: 5,
        stripTwoslash: true,
      },
    })
    createdJobIds.push(secondImportJob.id)

    await payload.jobs.run({
      where: { id: { equals: secondImportJob.id } },
      silent: true,
    })

    const countAfterSecond = await payload.count({
      collection: 'lib-entries',
      where: { slug: { equals: slugA } },
      overrideAccess: false,
    })
    // Still only 1 entry (drafts don't duplicate) and hidden from public access
    const findAfterSecond = await payload.find({
      collection: 'lib-entries',
      draft: true,
      where: { slug: { equals: slugA } },
    })
    expect(findAfterSecond.docs).toHaveLength(1)
    expect(countAfterSecond.totalDocs).toBe(0)
  })
})
