'use client'

import { useId, useMemo, useState, useSyncExternalStore } from 'react'
import { CopyButton } from '@/components/copy-button'
import type { EraConversionResult, EraId } from '@/lib/tools/japanese-era'
import {
  ERAS,
  calculateAge,
  formatLocalToday,
  parseDateString,
  seirekiToWareki,
  warekiToSeireki,
} from '@/lib/tools/japanese-era'

type EraSource = 'seireki' | 'wareki'

const INPUT_CLASS =
  'h-9 min-w-0 rounded-md border border-zinc-300 bg-transparent px-2.5 font-mono text-sm dark:border-zinc-700'

const SELECT_CLASS =
  'h-9 rounded-md border border-zinc-300 bg-white px-2 text-sm dark:border-zinc-700 dark:bg-zinc-950'

const INTEGER_PATTERN = /^\d+$/

function subscribeNoop() {
  return () => {}
}

function getTodaySnapshot() {
  return formatLocalToday()
}

function getServerTodaySnapshot() {
  return ''
}

export function EraAgePane() {
  const seirekiId = useId()
  const eraIdAttr = useId()
  const eraYearId = useId()
  const eraMonthId = useId()
  const eraDayId = useId()
  const birthDateId = useId()
  const baseDateId = useId()

  // static export 時の Hydration 不一致を避けるため、今日のローカル日付はクライアント側スナップショットで取得する
  const today = useSyncExternalStore(
    subscribeNoop,
    getTodaySnapshot,
    getServerTodaySnapshot,
  )

  const [eraSource, setEraSource] = useState<EraSource>('seireki')
  const [seirekiInput, setSeirekiInput] = useState('')
  const [eraId, setEraId] = useState<EraId>('reiwa')
  const [eraYearInput, setEraYearInput] = useState('')
  const [eraMonthInput, setEraMonthInput] = useState('')
  const [eraDayInput, setEraDayInput] = useState('')

  const [birthDateInput, setBirthDateInput] = useState('')
  const [customBaseDate, setCustomBaseDate] = useState<string | null>(null)
  const baseDateValue = customBaseDate ?? today

  const { eraResult, eraError } = useMemo((): {
    eraResult: Extract<EraConversionResult, { ok: true }> | null
    eraError: string
  } => {
    if (eraSource === 'seireki') {
      const parsed = parseDateString(seirekiInput)
      if (!parsed.ok) {
        return { eraResult: null, eraError: parsed.error }
      }
      const converted = seirekiToWareki(parsed.date)
      if (!converted.ok) {
        return { eraResult: null, eraError: converted.error }
      }
      return { eraResult: converted, eraError: '' }
    }

    const y = eraYearInput.trim()
    const m = eraMonthInput.trim()
    const d = eraDayInput.trim()
    if (y === '' && m === '' && d === '') {
      return { eraResult: null, eraError: '' }
    }
    if (
      !INTEGER_PATTERN.test(y) ||
      !INTEGER_PATTERN.test(m) ||
      !INTEGER_PATTERN.test(d)
    ) {
      return {
        eraResult: null,
        eraError: 'エラー: 和暦の年・月・日は正の整数で入力してください。',
      }
    }
    const converted = warekiToSeireki(eraId, Number(y), Number(m), Number(d))
    if (!converted.ok) {
      return { eraResult: null, eraError: converted.error }
    }
    return { eraResult: converted, eraError: '' }
  }, [eraSource, seirekiInput, eraId, eraYearInput, eraMonthInput, eraDayInput])

  const { ageText, ageCopyValue, ageMessage, isAgeError } = useMemo(() => {
    const birthParsed = parseDateString(birthDateInput)
    if (!birthParsed.ok) {
      return {
        ageText: '',
        ageCopyValue: '',
        ageMessage: birthParsed.error,
        isAgeError: birthParsed.kind === 'invalid',
      }
    }
    const baseParsed = parseDateString(baseDateValue)
    if (!baseParsed.ok) {
      return {
        ageText: '',
        ageCopyValue: '',
        ageMessage: baseParsed.error,
        isAgeError: baseParsed.kind === 'invalid',
      }
    }
    const result = calculateAge(birthParsed.date, baseParsed.date)
    if (!result.ok) {
      return {
        ageText: '',
        ageCopyValue: '',
        ageMessage: result.error,
        isAgeError: true,
      }
    }
    return {
      ageText: `${result.age}歳`,
      ageCopyValue: String(result.age),
      ageMessage: '',
      isAgeError: false,
    }
  }, [birthDateInput, baseDateValue])

  const eraRows = [
    {
      label: '和暦',
      display: eraResult?.warekiLabel ?? '',
      copyValue: eraResult?.warekiLabel ?? '',
      copyLabel: '和暦をコピー',
    },
    {
      label: '略記',
      display: eraResult?.warekiAbbr ?? '',
      copyValue: eraResult?.warekiAbbr ?? '',
      copyLabel: '和暦略記をコピー',
    },
    {
      label: '西暦',
      display: eraResult
        ? `${eraResult.seirekiLabel}（${eraResult.isoDate}）`
        : '',
      copyValue: eraResult?.isoDate ?? '',
      copyLabel: '西暦をコピー',
    },
  ]

  return (
    <section className="flex min-w-0 flex-col gap-3 rounded-lg border border-zinc-200 p-3.5 dark:border-zinc-800">
      <div className="flex flex-col gap-2">
        <h2 className="text-lg font-semibold">西暦 ⇔ 和暦</h2>

        <div className="flex flex-col gap-1">
          <label htmlFor={seirekiId} className="text-sm font-medium">
            西暦
          </label>
          <input
            id={seirekiId}
            type="text"
            value={seirekiInput}
            onChange={(e) => {
              setSeirekiInput(e.target.value)
              setEraSource('seireki')
            }}
            placeholder="2019-05-01"
            className={INPUT_CLASS}
          />
        </div>

        <div className="grid grid-cols-4 gap-2">
          <div className="flex flex-col gap-1">
            <label htmlFor={eraIdAttr} className="text-xs font-medium">
              元号
            </label>
            <select
              id={eraIdAttr}
              value={eraId}
              onChange={(e) => {
                setEraId(e.target.value as EraId)
                setEraSource('wareki')
              }}
              className={SELECT_CLASS}
            >
              {ERAS.map((era) => (
                <option key={era.id} value={era.id}>
                  {era.name}
                </option>
              ))}
            </select>
          </div>
          <div className="flex flex-col gap-1">
            <label htmlFor={eraYearId} className="text-xs font-medium">
              年
            </label>
            <input
              id={eraYearId}
              type="text"
              inputMode="numeric"
              value={eraYearInput}
              onChange={(e) => {
                setEraYearInput(e.target.value)
                setEraSource('wareki')
              }}
              placeholder="1"
              className={INPUT_CLASS}
            />
          </div>
          <div className="flex flex-col gap-1">
            <label htmlFor={eraMonthId} className="text-xs font-medium">
              月
            </label>
            <input
              id={eraMonthId}
              type="text"
              inputMode="numeric"
              value={eraMonthInput}
              onChange={(e) => {
                setEraMonthInput(e.target.value)
                setEraSource('wareki')
              }}
              placeholder="5"
              className={INPUT_CLASS}
            />
          </div>
          <div className="flex flex-col gap-1">
            <label htmlFor={eraDayId} className="text-xs font-medium">
              日
            </label>
            <input
              id={eraDayId}
              type="text"
              inputMode="numeric"
              value={eraDayInput}
              onChange={(e) => {
                setEraDayInput(e.target.value)
                setEraSource('wareki')
              }}
              placeholder="1"
              className={INPUT_CLASS}
            />
          </div>
        </div>

        <p
          aria-live="polite"
          className={
            eraError ? 'text-sm text-red-700 dark:text-red-400' : 'sr-only'
          }
        >
          {eraError}
        </p>

        <dl className="divide-y divide-zinc-200 rounded-md border border-zinc-200 dark:divide-zinc-800 dark:border-zinc-800">
          {eraRows.map((row) => (
            <div
              key={row.label}
              className="flex items-center gap-2 px-3 py-1 text-sm"
            >
              <dt className="w-12 shrink-0 text-xs font-medium text-zinc-600 dark:text-zinc-400">
                {row.label}
              </dt>
              <dd className="min-w-0 flex-1 truncate font-mono text-sm">
                {row.display}
              </dd>
              <CopyButton
                text={row.copyValue}
                label={row.copyLabel}
                variant="subtle"
              />
            </div>
          ))}
        </dl>
      </div>

      <div className="flex flex-col gap-2 border-t border-zinc-200 pt-4 dark:border-zinc-800">
        <h2 className="text-lg font-semibold">満年齢</h2>

        <div className="flex flex-col gap-2 sm:grid sm:grid-cols-2">
          <div className="flex flex-col gap-1">
            <label htmlFor={birthDateId} className="text-sm font-medium">
              生年月日
            </label>
            <input
              id={birthDateId}
              type="text"
              value={birthDateInput}
              onChange={(e) => setBirthDateInput(e.target.value)}
              placeholder="2000-05-10"
              className={INPUT_CLASS}
            />
          </div>

          <div className="flex flex-col gap-1">
            <label htmlFor={baseDateId} className="text-sm font-medium">
              基準日
            </label>
            <div className="flex items-center gap-2">
              <input
                id={baseDateId}
                type="text"
                value={baseDateValue}
                onChange={(e) => setCustomBaseDate(e.target.value)}
                placeholder="YYYY-MM-DD"
                className={`${INPUT_CLASS} flex-1`}
              />
              <button
                type="button"
                onClick={() => setCustomBaseDate(null)}
                className="h-9 shrink-0 rounded-md border border-zinc-300 px-3 text-sm font-semibold whitespace-nowrap hover:bg-zinc-100 dark:border-zinc-700 dark:hover:bg-zinc-800"
              >
                今日
              </button>
            </div>
          </div>
        </div>

        <div className="flex items-center justify-between gap-2 rounded-md border border-zinc-200 px-3 py-2 dark:border-zinc-800">
          <div aria-live="polite" className="min-h-6 text-sm">
            {ageText ? (
              <span className="text-lg font-semibold tabular-nums">
                {ageText}
              </span>
            ) : (
              <span
                className={
                  isAgeError
                    ? 'text-red-700 dark:text-red-400'
                    : 'text-zinc-500 dark:text-zinc-400'
                }
              >
                {ageMessage || '生年月日を入力してください。'}
              </span>
            )}
          </div>
          <CopyButton
            text={ageCopyValue}
            label="満年齢をコピー"
            variant="subtle"
          />
        </div>
      </div>
    </section>
  )
}
