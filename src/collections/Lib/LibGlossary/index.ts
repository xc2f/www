import type { CollectionConfig } from 'payload'

import { authenticatedOrPublished } from '../../../access/authenticatedOrPublished'
import { adminOrEditor } from '../../../access/roles'
import { DOMAIN_OPTIONS, LIB_ADMIN_GROUP } from '../constants'
import { populateGlossaryTermKey } from '../hooks/glossaryTermKey'
import { revalidateLibGlossary, revalidateLibGlossaryDelete } from '../hooks/revalidateGlossary'

export const LibGlossary: CollectionConfig = {
  slug: 'lib-glossary',
  labels: {
    singular: '双语术语',
    plural: '双语术语表',
  },
  access: {
    create: adminOrEditor,
    delete: adminOrEditor,
    read: authenticatedOrPublished,
    update: adminOrEditor,
  },
  defaultPopulate: {
    enTerm: true,
    domain: true,
    zhTerm: true,
    shortDefinition: true,
    keepOriginal: true,
  },
  defaultSort: 'enTerm',
  admin: {
    group: LIB_ADMIN_GROUP,
    useAsTitle: 'enTerm',
    defaultColumns: ['enTerm', 'zhTerm', 'domain', 'keepOriginal', '_status', 'updatedAt'],
  },
  fields: [
    {
      type: 'row',
      fields: [
        {
          name: 'enTerm',
          type: 'text',
          label: '英文术语',
          required: true,
          index: true,
          admin: {
            width: '50%',
            placeholder: '如 Normal / Attention / Monoid',
          },
        },
        {
          name: 'domain',
          type: 'select',
          label: '所属学科',
          required: true,
          index: true,
          options: [...DOMAIN_OPTIONS],
          admin: {
            width: '50%',
          },
        },
      ],
    },
    {
      type: 'row',
      fields: [
        {
          name: 'zhTerm',
          type: 'text',
          label: '标准中文译名',
          required: true,
          admin: {
            width: '70%',
          },
        },
        {
          name: 'keepOriginal',
          type: 'checkbox',
          label: '建议保留英文不翻',
          defaultValue: false,
          admin: {
            width: '30%',
            style: {
              alignSelf: 'flex-end',
              minHeight: '40px',
              display: 'flex',
              alignItems: 'center',
            },
          },
        },
      ],
    },
    {
      name: 'shortDefinition',
      type: 'textarea',
      label: '简短白话释义',
      admin: {
        rows: 3,
      },
    },
    {
      name: 'sourceEntry',
      type: 'relationship',
      relationTo: 'lib-entries',
      label: '提取来源文章 (可选)',
      admin: {
        position: 'sidebar',
        description: '由 AI 自动提取候选术语时自动关联，便于审核核对上下文。',
      },
    },
    {
      name: 'termKey',
      type: 'text',
      unique: true,
      index: true,
      admin: {
        hidden: true,
        readOnly: true,
      },
    },
  ],
  hooks: {
    beforeValidate: [populateGlossaryTermKey],
    afterChange: [revalidateLibGlossary],
    afterDelete: [revalidateLibGlossaryDelete],
  },
  versions: {
    drafts: true,
    maxPerDoc: 20,
  },
}
