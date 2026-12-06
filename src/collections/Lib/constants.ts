export const LIB_ADMIN_GROUP = 'Lib 文库'

export const DOMAIN_OPTIONS = [
  { label: '计算机 (CS)', value: 'cs' },
  { label: '人工智能 (AI)', value: 'ai' },
  { label: '图形学 (Graphics)', value: 'graphics' },
  { label: '数学 (Math)', value: 'math' },
  { label: '物理 (Physics)', value: 'physics' },
] as const

export type LibDomain = (typeof DOMAIN_OPTIONS)[number]['value']

export const SERIES_TYPE_OPTIONS = [
  { label: '教程', value: 'tutorial' },
  { label: '合集', value: 'collection' },
] as const

export const SERIES_STATUS_OPTIONS = [
  { label: '连载中', value: 'ongoing' },
  { label: '已完结', value: 'completed' },
] as const

export const ENTRY_TYPE_OPTIONS = [
  { label: '专题', value: 'tutorial' },
  { label: '文章', value: 'article' },
] as const

export const DIFFICULTY_OPTIONS = [
  { label: '初阶 (Beginner)', value: 'beginner' },
  { label: '中阶 (Intermediate)', value: 'intermediate' },
  { label: '高阶 (Advanced)', value: 'deep' },
] as const

export const HEADING_LEVEL_OPTIONS = [
  { label: 'H2', value: 'h2' },
  { label: 'H3', value: 'h3' },
  { label: 'H4', value: 'h4' },
] as const

export const CALLOUT_VARIANT_OPTIONS = [
  { label: '原著提示 (Note)', value: 'note' },
  { label: '警告 (Warning)', value: 'warning' },
  { label: '译者补充 (Translator)', value: 'translator' },
] as const
