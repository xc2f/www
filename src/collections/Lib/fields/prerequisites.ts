import type { ArrayField } from 'payload'

type CreatePrerequisitesFieldOptions = {
  label: string
  textLabel: string
}

export function createPrerequisitesField({
  label,
  textLabel,
}: CreatePrerequisitesFieldOptions): ArrayField {
  return {
    name: 'prerequisites',
    type: 'array',
    label,
    labels: {
      singular: '前置知识',
      plural: '前置知识',
    },
    fields: [
      {
        type: 'row',
        fields: [
          {
            name: 'text',
            type: 'text',
            label: textLabel,
            required: true,
            admin: {
              width: '55%',
            },
          },
          {
            name: 'linkType',
            type: 'radio',
            label: '链接类型',
            defaultValue: 'none',
            options: [
              { label: '无链接', value: 'none' },
              { label: '站内关联', value: 'reference' },
              { label: '自定义链接', value: 'custom' },
            ],
            admin: {
              width: '45%',
              layout: 'horizontal',
            },
          },
        ],
      },
      {
        type: 'row',
        fields: [
          {
            name: 'reference',
            type: 'relationship',
            label: '关联站内内容',
            relationTo: ['lib-entries', 'lib-series', 'lib-glossary'],
            admin: {
              width: '72%',
              condition: (_, siblingData) => siblingData?.linkType === 'reference',
            },
            validate: (
              value: unknown,
              { siblingData }: { siblingData?: { linkType?: string } },
            ) => {
              if (siblingData?.linkType === 'reference' && !value) {
                return '请选择要关联的站内内容'
              }
              return true
            },
          },
          {
            name: 'url',
            type: 'text',
            label: '自定义链接',
            admin: {
              width: '72%',
              condition: (_, siblingData) => siblingData?.linkType === 'custom',
              placeholder: 'https://example.com 或 /path',
            },
            validate: (
              value: unknown,
              { siblingData }: { siblingData?: { linkType?: string } },
            ) => {
              if (siblingData?.linkType === 'custom') {
                if (typeof value !== 'string' || value.trim().length === 0) {
                  return '请输入自定义链接地址'
                }
              }
              return true
            },
          },
          {
            name: 'newTab',
            type: 'checkbox',
            label: '新标签页打开',
            defaultValue: false,
            admin: {
              width: '28%',
              style: {
                alignSelf: 'flex-end',
                minHeight: '40px',
                display: 'flex',
                alignItems: 'center',
              },
              condition: (_, siblingData) =>
                siblingData?.linkType === 'reference' || siblingData?.linkType === 'custom',
            },
          },
        ],
      },
    ],
  }
}
