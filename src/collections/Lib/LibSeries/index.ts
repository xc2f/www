import { slugField, type CollectionConfig } from 'payload'

import { anyone } from '../../../access/anyone'
import { adminOrEditor } from '../../../access/roles'
import {
  DOMAIN_OPTIONS,
  LIB_ADMIN_GROUP,
  SERIES_STATUS_OPTIONS,
  SERIES_TYPE_OPTIONS,
} from '../constants'
import { revalidateLibSeries, revalidateLibSeriesDelete } from '../hooks/revalidateSeries'

export const LibSeries: CollectionConfig = {
  slug: 'lib-series',
  labels: {
    singular: '专题系列',
    plural: '专题系列',
  },
  access: {
    create: adminOrEditor,
    delete: adminOrEditor,
    read: anyone,
    update: adminOrEditor,
  },
  defaultPopulate: {
    title: true,
    slug: true,
    domain: true,
    seriesType: true,
    status: true,
    coverImage: true,
  },
  defaultSort: '-updatedAt',
  admin: {
    group: LIB_ADMIN_GROUP,
    useAsTitle: 'title',
    defaultColumns: ['title', 'domain', 'seriesType', 'status', 'updatedAt'],
  },
  fields: [
    {
      name: 'title',
      type: 'text',
      label: '系列名称',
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
      name: 'seriesType',
      type: 'select',
      label: '系列形态',
      required: true,
      defaultValue: 'tutorial',
      options: [...SERIES_TYPE_OPTIONS],
      admin: {
        position: 'sidebar',
      },
    },
    {
      name: 'status',
      type: 'select',
      label: '连载状态',
      required: true,
      defaultValue: 'ongoing',
      options: [...SERIES_STATUS_OPTIONS],
      admin: {
        position: 'sidebar',
      },
    },
    {
      name: 'description',
      type: 'textarea',
      label: '专题导语',
      admin: {
        rows: 4,
      },
    },
    {
      name: 'prerequisites',
      type: 'array',
      label: '前置知识说明 (可选)',
      labels: {
        singular: '前置知识',
        plural: '前置知识',
      },
      fields: [
        {
          name: 'text',
          type: 'text',
          label: '知识点',
          required: true,
        },
      ],
    },
    {
      name: 'coverImage',
      type: 'upload',
      label: '封面图',
      relationTo: 'media',
    },
    {
      name: 'sectionGroups',
      type: 'array',
      label: '目录一级分组 (可选)',
      labels: {
        singular: '目录分组',
        plural: '目录分组',
      },
      admin: {
        description: '按显示顺序填写章节分组名称，章节中的 sectionGroup 将按此顺序归类展示。',
      },
      fields: [
        {
          name: 'title',
          type: 'text',
          label: '分组名称',
          required: true,
        },
      ],
    },
  ],
  hooks: {
    afterChange: [revalidateLibSeries],
    afterDelete: [revalidateLibSeriesDelete],
  },
}
