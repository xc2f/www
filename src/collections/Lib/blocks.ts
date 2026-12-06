import type { Block } from 'payload'

import { CALLOUT_VARIANT_OPTIONS, HEADING_LEVEL_OPTIONS } from './constants'

const blockRowLabelAdmin = {
  components: {
    Label: '@/components/LibBlockRowLabel',
  },
}

export const BiParagraphBlock: Block = {
  slug: 'biParagraph',
  admin: blockRowLabelAdmin,
  labels: {
    singular: '双语段落',
    plural: '双语段落',
  },
  fields: [
    {
      name: 'zh',
      type: 'textarea',
      label: '中文译文 (Markdown / 行内 $KaTeX$)',
      required: true,
      admin: {
        rows: 4,
      },
    },
    {
      name: 'en',
      type: 'textarea',
      label: '英文原文 (可选)',
      admin: {
        rows: 4,
      },
    },
    {
      name: 'translatorNote',
      type: 'textarea',
      label: '段落译者注 (可选)',
      admin: {
        rows: 2,
      },
    },
  ],
}

export const BiHeadingBlock: Block = {
  slug: 'biHeading',
  admin: blockRowLabelAdmin,
  labels: {
    singular: '双语标题',
    plural: '双语标题',
  },
  fields: [
    {
      type: 'row',
      fields: [
        {
          name: 'level',
          type: 'select',
          label: '标题级别',
          defaultValue: 'h2',
          required: true,
          options: [...HEADING_LEVEL_OPTIONS],
          admin: {
            width: '25%',
          },
        },
        {
          name: 'zh',
          type: 'text',
          label: '中文标题',
          required: true,
          admin: {
            width: '75%',
          },
        },
      ],
    },
    {
      type: 'row',
      fields: [
        {
          name: 'en',
          type: 'text',
          label: '英文原标题 (用于生成稳定锚点 ID)',
          admin: {
            width: '60%',
          },
        },
        {
          name: 'anchor',
          type: 'text',
          label: '锚点 ID (留空自动生成)',
          admin: {
            width: '40%',
            description: '用于目录 TOC 与深链跳转，保存时若为空则根据英文/中文标题自动生成。',
          },
        },
      ],
    },
  ],
}

export const CodeBlock: Block = {
  slug: 'codeBlock',
  admin: blockRowLabelAdmin,
  labels: {
    singular: '代码块',
    plural: '代码块',
  },
  fields: [
    {
      type: 'row',
      fields: [
        {
          name: 'language',
          type: 'text',
          label: '语言 (Shiki ID)',
          defaultValue: 'typescript',
          required: true,
          admin: {
            width: '40%',
            description: '如 typescript, tsx, python, cpp, glsl, wgsl, rust, bash, json',
          },
        },
        {
          name: 'filename',
          type: 'text',
          label: '文件名 (可选)',
          admin: {
            width: '60%',
          },
        },
      ],
    },
    {
      name: 'code',
      type: 'code',
      label: '代码内容',
      required: true,
      admin: {
        language: 'typescript',
      },
    },
    {
      name: 'caption',
      type: 'text',
      label: '代码说明 (可选)',
    },
  ],
}

export const MathBlock: Block = {
  slug: 'mathBlock',
  admin: blockRowLabelAdmin,
  labels: {
    singular: '独立公式块',
    plural: '独立公式块',
  },
  fields: [
    {
      name: 'latex',
      type: 'textarea',
      label: 'LaTeX 公式源码',
      required: true,
      admin: {
        rows: 3,
        description: '无需包裹 $$，直接填写 LaTeX 表达式。',
      },
    },
    {
      name: 'caption',
      type: 'text',
      label: '公式说明 (可选)',
    },
  ],
}

export const CalloutBlock: Block = {
  slug: 'callout',
  admin: blockRowLabelAdmin,
  labels: {
    singular: '提示框 / 译者按',
    plural: '提示框 / 译者按',
  },
  fields: [
    {
      name: 'variant',
      type: 'select',
      label: '类型',
      defaultValue: 'note',
      required: true,
      options: [...CALLOUT_VARIANT_OPTIONS],
    },
    {
      name: 'zh',
      type: 'textarea',
      label: '中文内容 (Markdown)',
      required: true,
      admin: {
        rows: 3,
      },
    },
    {
      name: 'en',
      type: 'textarea',
      label: '英文原文 (可选)',
      admin: {
        rows: 3,
      },
    },
  ],
}

export const FigureBlock: Block = {
  slug: 'figureBlock',
  admin: blockRowLabelAdmin,
  labels: {
    singular: '图表 / 架构图',
    plural: '图表 / 架构图',
  },
  fields: [
    {
      name: 'image',
      type: 'upload',
      relationTo: 'media',
      label: '图片',
      required: true,
    },
    {
      name: 'caption',
      type: 'text',
      label: '图注 (可选)',
    },
    {
      name: 'alt',
      type: 'text',
      label: '替代文本 Alt (可选)',
    },
  ],
}

export const libContentBlocks: Block[] = [
  BiParagraphBlock,
  BiHeadingBlock,
  CodeBlock,
  MathBlock,
  CalloutBlock,
  FigureBlock,
]
