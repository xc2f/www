'use client'

import {
  SelectInput,
  TextInput,
  useConfig,
  useField,
  useFormFields,
} from '@payloadcms/ui'
import type { OptionObject, TextFieldClientComponent } from 'payload'
import type React from 'react'
import { useEffect, useMemo, useState } from 'react'

const resolveSeriesId = (raw: unknown): string | null => {
  if (typeof raw === 'number' && Number.isFinite(raw)) return String(raw)
  if (typeof raw === 'string' && raw.trim()) return raw.trim()
  if (raw && typeof raw === 'object' && 'id' in raw) {
    const id = (raw as { id?: unknown }).id
    if (typeof id === 'number' || typeof id === 'string') return String(id)
  }
  return null
}

const extractSelectValue = (selected: unknown): string => {
  if (!selected) return ''
  if (Array.isArray(selected)) {
    const first = selected[0] as { value?: string } | undefined
    return first?.value ?? ''
  }
  return (selected as { value?: string }).value ?? ''
}

const LibSectionGroupField: TextFieldClientComponent = ({ field, path }) => {
  const { value, setValue, showError, errorMessage } = useField<string>({ path })
  const seriesRaw = useFormFields(([fields]) => fields.series?.value)
  const {
    config: {
      routes: { api },
    },
  } = useConfig()

  const seriesId = resolveSeriesId(seriesRaw)
  const [groupTitles, setGroupTitles] = useState<string[]>([])
  const [loading, setLoading] = useState(false)

  useEffect(() => {
    if (!seriesId) {
      setGroupTitles([])
      return
    }

    let cancelled = false
    setLoading(true)

    fetch(`${api}/lib-series/${encodeURIComponent(seriesId)}?depth=0`, {
      credentials: 'same-origin',
    })
      .then(async (res) => {
        if (!res.ok) return []
        const data = (await res.json()) as {
          sectionGroups?: { title?: string | null }[] | null
        }
        return (data.sectionGroups ?? [])
          .map((g) => g.title?.trim() ?? '')
          .filter(Boolean)
      })
      .then((titles) => {
        if (!cancelled) setGroupTitles(titles)
      })
      .catch(() => {
        if (!cancelled) setGroupTitles([])
      })
      .finally(() => {
        if (!cancelled) setLoading(false)
      })

    return () => {
      cancelled = true
    }
  }, [api, seriesId])

  const options = useMemo<OptionObject[]>(() => {
    const list = [...groupTitles]
    const current = typeof value === 'string' ? value.trim() : ''
    if (current && !list.includes(current)) {
      list.push(current)
    }
    return list.map((title) => ({ label: title, value: title }))
  }, [groupTitles, value])

  const label = field.label ?? '所属目录分组名'

  if (groupTitles.length > 0) {
    return (
      <SelectInput
        description={loading ? '正在加载系列分组…' : '从所属系列的目录分组中选择'}
        isClearable
        label={label}
        name={field.name}
        onChange={(selected) => setValue(extractSelectValue(selected))}
        options={options}
        path={path}
        showError={showError}
        value={value ?? ''}
      />
    )
  }

  return (
    <TextInput
      description={
        seriesId
          ? loading
            ? '正在加载系列分组…'
            : '当前系列尚未配置“目录一级分组”，可直接手动输入。'
          : '选择所属专题系列后将自动列出可选分组，也可直接输入。'
      }
      label={label}
      onChange={(e: React.ChangeEvent<HTMLInputElement>) => setValue(e.target.value)}
      path={path}
      placeholder={errorMessage || '如：基础篇'}
      showError={showError}
      value={value ?? ''}
    />
  )
}

export default LibSectionGroupField
