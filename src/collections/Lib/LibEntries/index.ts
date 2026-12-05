import { slugField, type CollectionConfig } from 'payload'

import { authenticatedOrPublished } from '../../../access/authenticatedOrPublished'
import { adminOrEditor } from '../../../access/roles'
import { libContentBlocks } from '../blocks'
import {
  DIFFICULTY_OPTIONS,
  DOMAIN_OPTIONS,
  ENTRY_TYPE_OPTIONS,
  LIB_ADMIN_GROUP,
} from '../constants'
import { libEntryBeforeChange } from '../hooks/entryBeforeChange'
import { revalidateLibEntry, revalidateLibEntryDelete } from '../hooks/revalidateEntry'

export const LibEntries: CollectionConfig = {
  slug: 'lib-entries',
  labels: {
    singular: '文库条目',
    plural: '文库条目',
  },
  access: {
    create: adminOrEditor,
    delete: adminOrEditor,
    read: authenticatedOrPublished,
    update: adminOrEditor,
  },
  defaultPopulate: {
    title: true,
    slug: true,
    domain: true,
    entryType: true,
    series: true,
    sectionGroup: true,
    chapterOrder: true,
    difficulty: true,
    readingTime: true,
    publishedAt: true,
  },
  defaultSort: '-publishedAt',
  admin: {
    group: LIB_ADMIN_GROUP,
    useAsTitle: 'title',
    defaultColumns: ['title', 'domain', 'entryType', 'series', '_status', 'updatedAt'],
  },
  fields: [
    {
      name: 'title',
      type: 'text',
      label: '中文标题',
      required: true,
    },
    slugField(),
    {
      name: 'domain',
      type: 'select',
      label: '所属学科',
      required: true,
      index: true,
      options: [...DOMAIN_OPTIONS],
      admin: {
        position: 'sidebar',
      },
    },
    {
      name: 'entryType',
      type: 'select',
      label: '内容形态',
      required: true,
      defaultValue: 'article',
      index: true,
      options: [...ENTRY_TYPE_OPTIONS],
      admin: {
        position: 'sidebar',
      },
    },
    {
      name: 'series',
      type: 'relationship',
      label: '所属专题系列',
      relationTo: 'lib-series',
      index: true,
      admin: {
        position: 'sidebar',
        condition: (data) => data?.entryType === 'tutorial',
      },
    },
    {
      name: 'sectionGroup',
      type: 'text',
      label: '所属目录分组名',
      admin: {
        position: 'sidebar',
        condition: (data) => data?.entryType === 'tutorial',
        components: {
          Field: '@/components/LibSectionGroupField',
        },
        description: '需与所属系列的“目录一级分组”名称保持一致。',
      },
    },
    {
      name: 'chapterOrder',
      type: 'number',
      label: '章节排序',
      defaultValue: 10,
      admin: {
        position: 'sidebar',
        condition: (data) => data?.entryType === 'tutorial',
        description: '数字越小越靠前，建议按 10, 20, 30 留出插队空间。',
      },
    },
    {
      name: 'publishedAt',
      type: 'date',
      label: '发布时间',
      admin: {
        position: 'sidebar',
        date: {
          pickerAppearance: 'dayAndTime',
        },
        description: '首次发布时自动填充，可手动调整。',
      },
    },
    {
      type: 'tabs',
      tabs: [
        {
          label: '正文',
          fields: [
            {
              name: 'markdownImporter',
              type: 'ui',
              admin: {
                components: {
                  Field: '@/components/LibMarkdownImporter',
                },
              },
            },
            {
              name: 'contentBlocks',
              type: 'blocks',
              label: '双语内容区块',
              blocks: libContentBlocks,
            },
          ],
        },
        {
          label: '原著溯源',
          fields: [
            {
              name: 'sourceMeta',
              type: 'group',
              label: '原著信息',
              fields: [
                {
                  name: 'originalTitle',
                  type: 'text',
                  label: '英文原标题',
                },
                {
                  type: 'row',
                  fields: [
                    {
                      name: 'author',
                      type: 'text',
                      label: '原作者',
                      admin: {
                        width: '50%',
                      },
                    },
                    {
                      name: 'publishedDate',
                      type: 'date',
                      label: '原著发布日期',
                      admin: {
                        width: '50%',
                        date: {
                          pickerAppearance: 'dayOnly',
                        },
                      },
                    },
                  ],
                },
                {
                  name: 'sourceUrl',
                  type: 'text',
                  label: '原文外链 URL',
                },
                {
                  type: 'row',
                  fields: [
                    {
                      name: 'techVersion',
                      type: 'text',
                      label: '适用技术 / 学科版本',
                      admin: {
                        width: '50%',
                        placeholder: '如 TS 5.6 / WebGPU / PyTorch 2.5',
                      },
                    },
                    {
                      name: 'license',
                      type: 'text',
                      label: '版权许可说明',
                      admin: {
                        width: '50%',
                        placeholder: '如 CC BY-SA 4.0 / MIT',
                      },
                    },
                  ],
                },
              ],
            },
          ],
        },
        {
          label: 'AI 核心导读',
          fields: [
            {
              name: 'aiSummary',
              type: 'group',
              label: 'AI 导读',
              fields: [
                {
                  name: 'regenerateFlag',
                  type: 'checkbox',
                  label: '保存时强制重新生成 AI 导读',
                  defaultValue: false,
                  admin: {
                    description: '首次发布且 TL;DR 为空时会自动生成；勾选此项并保存可强制覆盖重生成。',
                  },
                },
                {
                  name: 'tldr',
                  type: 'textarea',
                  label: 'TL;DR 核心结论',
                  admin: {
                    rows: 4,
                  },
                },
                {
                  name: 'prerequisites',
                  type: 'array',
                  label: '前置知识 / 适用门槛',
                  labels: {
                    singular: '前置知识',
                    plural: '前置知识',
                  },
                  fields: [
                    {
                      name: 'text',
                      type: 'text',
                      label: '标签',
                      required: true,
                    },
                  ],
                },
                {
                  name: 'keyTakeaways',
                  type: 'array',
                  label: '关键知识点拆解',
                  labels: {
                    singular: '关键要点',
                    plural: '关键要点',
                  },
                  fields: [
                    {
                      name: 'heading',
                      type: 'text',
                      label: '要点标题',
                      required: true,
                    },
                    {
                      name: 'detail',
                      type: 'textarea',
                      label: '简要说明',
                      required: true,
                      admin: {
                        rows: 2,
                      },
                    },
                  ],
                },
              ],
            },
          ],
        },
        {
          label: '分类与阅读属性',
          fields: [
            {
              type: 'row',
              fields: [
                {
                  name: 'difficulty',
                  type: 'select',
                  label: '阅读难度',
                  defaultValue: 'intermediate',
                  options: [...DIFFICULTY_OPTIONS],
                  admin: {
                    width: '50%',
                  },
                },
                {
                  name: 'readingTime',
                  type: 'number',
                  label: '预计阅读时长 (分钟)',
                  defaultValue: 0,
                  admin: {
                    width: '50%',
                    readOnly: true,
                    description: '保存时根据中文字数、代码行数与公式数量自动计算。',
                  },
                },
              ],
            },
            {
              name: 'tags',
              type: 'text',
              label: '标签',
              hasMany: true,
              admin: {
                components: {
                  Field: '@/components/LibTagsField',
                },
                description: '支持选择文库已有标签，或输入关键词后回车添加新标签。',
              },
            },
          ],
        },
      ],
    },
  ],
  hooks: {
    beforeChange: [libEntryBeforeChange],
    afterChange: [revalidateLibEntry],
    afterDelete: [revalidateLibEntryDelete],
  },
  versions: {
    drafts: {
      autosave: false,
      schedulePublish: true,
    },
    maxPerDoc: 50,
  },
}
