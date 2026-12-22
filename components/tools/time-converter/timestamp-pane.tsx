'use client'

import { useId, useMemo, useState } from 'react'
import { CopyButton } from '@/components/copy-button'
import type {
  ConvertedTime,
  TimeZoneId,
  TimestampUnit,
} from '@/lib/tools/time-convert'
import {
  TIME_ZONES,
  convertEpochMs,
  parseDateTimeInput,
  parseTimestampInput,
} from '@/lib/tools/time-convert'

type InputSource = 'timestamp' | 'datetime'

const INPUT_CLASS =
  'h-9 min-w-0 rounded-md border border-zinc-300 bg-transparent px-2.5 font-mono text-sm dark:border-zinc-700'

const SELECT_CLASS =
  'h-9 rounded-md border border-zinc-300 bg-white px-2 text-sm dark:border-zinc-700 dark:bg-zinc-950'

export function TimestampPane() {
  const tsInputId = useId()
  const unitId = useId()
  const dtInputId = useId()
  const tzId = useId()

  const [timestampInput, setTimestampInput] = useState('')
  const [unit, setUnit] = useState<TimestampUnit>('auto')
  const [dateTimeInput, setDateTimeInput] = useState('')
  const [inputTimeZone, setInputTimeZone] = useState<TimeZoneId>('Asia/Tokyo')
  const [source, setSource] = useState<InputSource>('timestamp')

  const { converted, errorMessage, detectedUnit } = useMemo((): {
    converted: ConvertedTime | null
    errorMessage: string
    detectedUnit: 's' | 'ms' | null
  } => {
    if (source === 'timestamp') {
      const parsed = parseTimestampInput(timestampInput, unit)
      if (!parsed.ok) {
        return {
          converted: null,
          errorMessage: parsed.error,
          detectedUnit: null,
        }
      }
      return {
        converted: convertEpochMs(parsed.epochMs, inputTimeZone),
        errorMessage: '',
        detectedUnit: parsed.resolvedUnit,
      }
    }

    const parsed = parseDateTimeInput(dateTimeInput, inputTimeZone)
    if (!parsed.ok) {
      return { converted: null, errorMessage: parsed.error, detectedUnit: null }
    }
    return {
      converted: convertEpochMs(parsed.epochMs, inputTimeZone),
      errorMessage: '',
      detectedUnit: null,
    }
  }, [source, timestampInput, unit, dateTimeInput, inputTimeZone])

  function handleNow() {
    const nowValue =
      unit === 'ms' ? String(Date.now()) : String(Math.floor(Date.now() / 1000))
    setTimestampInput(nowValue)
    setSource('timestamp')
  }

  const summaryRows = [
    {
      label: '秒',
      value: converted ? String(converted.epochSeconds) : '',
      copyLabel: 'UNIX タイムスタンプ（秒）をコピー',
    },
    {
      label: 'ミリ秒',
      value: converted ? String(converted.epochMs) : '',
      copyLabel: 'UNIX タイムスタンプ（ミリ秒）をコピー',
    },
    {
      label: 'ISO (UTC)',
      value: converted ? converted.isoUtc : '',
      copyLabel: 'ISO 8601 (UTC) をコピー',
    },
    {
      label: 'ISO (選択TZ)',
      value: converted ? converted.isoSelected : '',
      copyLabel: 'ISO 8601 (選択TZ) をコピー',
    },
  ]

  return (
    <section className="flex min-w-0 flex-col gap-2 rounded-lg border border-zinc-200 p-3.5 dark:border-zinc-800">
      <div className="flex items-center justify-between gap-2">
        <h2 className="text-lg font-semibold">UNIX時間・タイムゾーン</h2>
        {unit === 'auto' && detectedUnit && (
          <span className="text-xs text-zinc-500 dark:text-zinc-400">
            自動判定: {detectedUnit === 'ms' ? 'ミリ秒' : '秒'}
          </span>
        )}
      </div>

      <div className="flex flex-col gap-2">
        <div className="flex flex-col gap-1">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <label
              htmlFor={tsInputId}
              className="text-sm font-medium whitespace-nowrap"
            >
              UNIX タイムスタンプ
            </label>
            <div className="flex shrink-0 items-center gap-2">
              <label htmlFor={unitId} className="sr-only">
                単位
              </label>
              <select
                id={unitId}
                value={unit}
                onChange={(e) => {
                  setUnit(e.target.value as TimestampUnit)
                  if (timestampInput.trim() !== '') setSource('timestamp')
                }}
                className={SELECT_CLASS}
              >
                <option value="auto">自動</option>
                <option value="s">秒</option>
                <option value="ms">ミリ秒</option>
              </select>
              <button
                type="button"
                onClick={handleNow}
                className="h-9 shrink-0 rounded-md border border-zinc-300 px-3 text-sm font-semibold whitespace-nowrap hover:bg-zinc-100 dark:border-zinc-700 dark:hover:bg-zinc-800"
              >
                現在時刻
              </button>
            </div>
          </div>
          <input
            id={tsInputId}
            type="text"
            inputMode="numeric"
            value={timestampInput}
            onChange={(e) => {
              setTimestampInput(e.target.value)
              setSource('timestamp')
            }}
            placeholder="例: 1700000000"
            className={INPUT_CLASS}
          />
        </div>

        <div className="flex flex-col gap-1">
          <label htmlFor={dtInputId} className="text-sm font-medium">
            日時から逆変換
          </label>
          <div className="flex flex-col gap-2 sm:flex-row">
            <input
              id={dtInputId}
              type="text"
              value={dateTimeInput}
              onChange={(e) => {
                setDateTimeInput(e.target.value)
                setSource('datetime')
              }}
              placeholder="2024-01-01 09:00:00"
              className={`${INPUT_CLASS} sm:flex-1`}
            />
            <label htmlFor={tzId} className="sr-only">
              入力タイムゾーン
            </label>
            <select
              id={tzId}
              value={inputTimeZone}
              onChange={(e) => setInputTimeZone(e.target.value as TimeZoneId)}
              className={`${SELECT_CLASS} sm:w-40`}
            >
              {TIME_ZONES.map((zone) => (
                <option key={zone.id} value={zone.id}>
                  {zone.label}
                </option>
              ))}
            </select>
          </div>
        </div>
      </div>

      <p
        aria-live="polite"
        className={
          errorMessage ? 'text-sm text-red-700 dark:text-red-400' : 'sr-only'
        }
      >
        {errorMessage}
      </p>

      <dl className="divide-y divide-zinc-200 rounded-md border border-zinc-200 dark:divide-zinc-800 dark:border-zinc-800">
        {summaryRows.map((row) => (
          <div
            key={row.label}
            className="flex items-center gap-2 px-3 py-1 text-sm"
          >
            <dt className="w-24 shrink-0 text-xs font-medium text-zinc-600 dark:text-zinc-400">
              {row.label}
            </dt>
            <dd className="min-w-0 flex-1 truncate font-mono text-sm">
              {row.value}
            </dd>
            <CopyButton
              text={row.value}
              label={row.copyLabel}
              variant="subtle"
            />
          </div>
        ))}
      </dl>

      <div className="flex flex-col gap-1">
        <h3 className="text-sm font-medium">主要タイムゾーン</h3>
        <dl className="divide-y divide-zinc-200 rounded-md border border-zinc-200 dark:divide-zinc-800 dark:border-zinc-800">
          {TIME_ZONES.map((zone) => {
            const entry = converted?.zones.find((item) => item.id === zone.id)
            const value = entry?.formatted ?? ''
            return (
              <div
                key={zone.id}
                className="flex items-center gap-2 px-3 py-1 text-sm"
              >
                <dt className="flex w-36 shrink-0 flex-col leading-tight sm:w-44 sm:flex-row sm:items-baseline sm:justify-between sm:gap-1">
                  <span className="truncate font-medium">{zone.label}</span>
                  <span className="font-mono text-xs text-zinc-500 dark:text-zinc-400">
                    {entry?.offset ?? ''}
                  </span>
                </dt>
                <dd className="min-w-0 flex-1 truncate font-mono text-sm">
                  {value}
                </dd>
                <CopyButton
                  text={value}
                  label={`${zone.label} の日時をコピー`}
                  variant="subtle"
                />
              </div>
            )
          })}
        </dl>
      </div>
    </section>
  )
}
