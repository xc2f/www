'use client'

import {
  FieldLabel,
  Pill,
  ReactSelect,
  useConfig,
  useField,
  type ReactSelectOption,
} from '@payloadcms/ui'
import type { TextFieldClientComponent } from 'payload'
import { useEffect, useMemo, useState } from 'react'

const LibTagsField: TextFieldClientComponent = ({ field, path }) => {
  const { value, setValue, showError } = useField<string[]>({ path })
  const {
    config: {
      routes: { api },
    },
  } = useConfig()

  const [knownTags, setKnownTags] = useState<string[]>([])
  const [loading, setLoading] = useState(false)

  useEffect(() => {
    let cancelled = false
    setLoading(true)

    fetch(`${api}/lib-entries?limit=500&depth=0&draft=true&select[tags]=true`, {
      credentials: 'same-origin',
    })
      .then(async (res) => {
        if (!res.ok) return []
        const data = (await res.json()) as {
          docs?: { tags?: string[] | null }[]
        }
        const counts = new Map<string, number>()
        for (const doc of data.docs ?? []) {
          for (const raw of doc.tags ?? []) {
            const tag = typeof raw === 'string' ? raw.trim() : ''
            if (!tag) continue
            counts.set(tag, (counts.get(tag) ?? 0) + 1)
          }
        }
        return Array.from(counts.entries())
          .sort((a, b) => b[1] - a[1] || a[0].localeCompare(b[0]))
          .map(([tag]) => tag)
      })
      .then((tags) => {
        if (!cancelled) setKnownTags(tags)
      })
      .catch(() => {
        if (!cancelled) setKnownTags([])
      })
      .finally(() => {
        if (!cancelled) setLoading(false)
      })

    return () => {
      cancelled = true
    }
  }, [api])

  const selectedTags = useMemo(
    () => (Array.isArray(value) ? value.map((v) => String(v).trim()).filter(Boolean) : []),
    [value],
  )

  const allOptions = useMemo<ReactSelectOption[]>(() => {
    const merged = Array.from(new Set([...knownTags, ...selectedTags]))
    return merged.map((tag) => ({ label: tag, value: tag }))
  }, [knownTags, selectedTags])

  const selectedOptions = useMemo<ReactSelectOption[]>(
    () => selectedTags.map((tag) => ({ label: tag, value: tag })),
    [selectedTags],
  )

  const suggestedTags = useMemo(
    () => knownTags.filter((tag) => !selectedTags.includes(tag)).slice(0, 16),
    [knownTags, selectedTags],
  )

  const handleChange = (next: ReactSelectOption | ReactSelectOption[] | null) => {
    const arr = Array.isArray(next) ? next : next ? [next] : []
    const cleaned = Array.from(
      new Set(
        arr
          .map((item) => (typeof item?.value === 'string' ? item.value.trim() : ''))
          .filter(Boolean),
      ),
    )
    setValue(cleaned)
  }

  const addTag = (tag: string) => {
    if (selectedTags.includes(tag)) return
    setValue([...selectedTags, tag])
  }

  return (
    <div className="field-type select">
      <FieldLabel label={field.label ?? '标签'} path={path} />
      <ReactSelect
        isClearable
        isCreatable
        isLoading={loading}
        isMulti
        isSearchable
        isSortable
        onChange={handleChange}
        options={allOptions}
        placeholder="下拉选择已有标签，或输入新标签后回车创建…"
        showError={showError}
        value={selectedOptions}
      />

      {suggestedTags.length > 0 && (
        <div
          style={{
            display: 'flex',
            flexWrap: 'wrap',
            alignItems: 'center',
            gap: '0.35rem',
            marginTop: '0.5rem',
          }}
        >
          <span style={{ fontSize: '0.8rem', color: 'var(--theme-elevation-500)' }}>
            常用标签：
          </span>
          {suggestedTags.map((tag) => (
            <Pill
              key={tag}
              onClick={() => addTag(tag)}
              pillStyle="light-gray"
              size="small"
            >
              + {tag}
            </Pill>
          ))}
        </div>
      )}

      <div className="field-description" style={{ marginTop: '0.35rem' }}>
        支持从文库已有标签中直接点选，或输入新关键词回车添加。
      </div>
    </div>
  )
}

export default LibTagsField
