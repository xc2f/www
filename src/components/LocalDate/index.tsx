'use client'

import { useSyncExternalStore } from 'react'
import type { Locale } from '@/i18n/types'

const FALLBACK_TIME_ZONE = 'Asia/Shanghai'

const emptySubscribe = () => () => {}

export interface LocalDateProps {
  date?: string | Date | null
  locale: Locale | string
  dateStyle?: Intl.DateTimeFormatOptions['dateStyle']
  timeStyle?: Intl.DateTimeFormatOptions['timeStyle']
  className?: string
}

export function LocalDate({
  date,
  locale,
  dateStyle = 'medium',
  timeStyle,
  className,
}: LocalDateProps) {
  const isClient = useSyncExternalStore(
    emptySubscribe,
    () => true,
    () => false,
  )

  if (!date) return null

  const timestamp = date instanceof Date ? date : new Date(date)
  if (!Number.isFinite(timestamp.getTime())) return null

  const dateTime = date instanceof Date ? date.toISOString() : date
  const formatOptions: Intl.DateTimeFormatOptions = {
    dateStyle,
    ...(timeStyle ? { timeStyle } : {}),
    ...(isClient ? {} : { timeZone: FALLBACK_TIME_ZONE }),
  }

  return (
    <time className={className} dateTime={dateTime}>
      {new Intl.DateTimeFormat(locale, formatOptions).format(timestamp)}
    </time>
  )
}
