export type TimeZoneId =
  | 'Asia/Tokyo'
  | 'UTC'
  | 'America/New_York'
  | 'America/Los_Angeles'
  | 'Europe/London'
  | 'Europe/Berlin'
  | 'Asia/Singapore'

export type TimeZoneDefinition = {
  id: TimeZoneId
  label: string
}

export const TIME_ZONES: readonly TimeZoneDefinition[] = [
  { id: 'Asia/Tokyo', label: '東京 (JST)' },
  { id: 'UTC', label: 'UTC' },
  { id: 'America/New_York', label: 'ニューヨーク' },
  { id: 'America/Los_Angeles', label: 'ロサンゼルス' },
  { id: 'Europe/London', label: 'ロンドン' },
  { id: 'Europe/Berlin', label: 'ベルリン' },
  { id: 'Asia/Singapore', label: 'シンガポール' },
]

export type TimestampUnit = 'auto' | 's' | 'ms'
export type ResolvedTimestampUnit = 's' | 'ms'

/** 自動判定でミリ秒とみなす絶対値のしきい値（12 桁以上） */
export const MS_AUTO_THRESHOLD = 1e11

/** JavaScript の Date が表現できる UNIX ミリ秒の絶対値上限 */
export const MAX_EPOCH_MS = 8_640_000_000_000_000

const NUMBER_PATTERN = /^[+-]?\d+(\.\d+)?$/
const DATETIME_PATTERN =
  /^(\d{4})[-/](\d{1,2})[-/](\d{1,2})(?:[ T](\d{1,2}):(\d{1,2})(?::(\d{1,2}))?)?$/

export type TimeErrorKind = 'empty' | 'invalid' | 'range'

export type ParseTimestampResult =
  | { ok: true; epochMs: number; resolvedUnit: ResolvedTimestampUnit }
  | { ok: false; kind: TimeErrorKind; error: string }

export type ParseDateTimeResult =
  | { ok: true; epochMs: number }
  | { ok: false; kind: TimeErrorKind; error: string }

export type ZonedTimeEntry = {
  id: TimeZoneId
  label: string
  formatted: string
  offset: string
}

export type ConvertedTime = {
  epochSeconds: number
  epochMs: number
  isoUtc: string
  isoSelected: string
  zones: ZonedTimeEntry[]
}

const formatterCache = new Map<TimeZoneId, Intl.DateTimeFormat>()

function getFormatter(timeZone: TimeZoneId): Intl.DateTimeFormat {
  const cached = formatterCache.get(timeZone)
  if (cached) return cached
  // ロケール固有の区切りや AM/PM・24:00 を避けるため hourCycle: 'h23' と formatToParts を併用する
  const formatter = new Intl.DateTimeFormat('en-US', {
    timeZone,
    year: 'numeric',
    month: '2-digit',
    day: '2-digit',
    hour: '2-digit',
    minute: '2-digit',
    second: '2-digit',
    hourCycle: 'h23',
  })
  formatterCache.set(timeZone, formatter)
  return formatter
}

function pad2(n: number): string {
  return String(n).padStart(2, '0')
}

function formatYear(year: number): string {
  if (year < 0) return `-${String(Math.abs(year)).padStart(4, '0')}`
  return String(year).padStart(4, '0')
}

function makeUtcMs(
  year: number,
  month: number,
  day: number,
  hour: number,
  minute: number,
  second: number,
): number {
  const date = new Date(0)
  // Date.UTC は 0〜99 年を 1900 年代として扱うため setUTCFullYear を使う
  date.setUTCFullYear(year, month - 1, day)
  date.setUTCHours(hour, minute, second, 0)
  return date.getTime()
}

function formatOffset(offsetMinutes: number): string {
  const sign = offsetMinutes < 0 ? '-' : '+'
  const abs = Math.abs(offsetMinutes)
  const hours = Math.floor(abs / 60)
  const minutes = abs % 60
  return `${sign}${pad2(hours)}:${pad2(minutes)}`
}

type ZonedParts = {
  formatted: string
  iso: string
  offset: string
  offsetMinutes: number
}

function getZonedParts(epochMs: number, timeZone: TimeZoneId): ZonedParts {
  const parts = getFormatter(timeZone).formatToParts(new Date(epochMs))
  const get = (type: Intl.DateTimeFormatPartTypes) =>
    Number(parts.find((part) => part.type === type)?.value ?? '0')

  const year = get('year')
  const month = get('month')
  const day = get('day')
  const rawHour = get('hour')
  const hour = rawHour === 24 ? 0 : rawHour
  const minute = get('minute')
  const second = get('second')

  const asUtcMs = makeUtcMs(year, month, day, hour, minute, second)
  const truncatedEpochMs = Math.floor(epochMs / 1000) * 1000
  const offsetMinutes = Math.round((asUtcMs - truncatedEpochMs) / 60_000)
  const offsetSuffix = formatOffset(offsetMinutes)

  const datePart = `${formatYear(year)}-${pad2(month)}-${pad2(day)}`
  const timePart = `${pad2(hour)}:${pad2(minute)}:${pad2(second)}`

  return {
    formatted: `${datePart} ${timePart}`,
    iso: `${datePart}T${timePart}${offsetSuffix}`,
    offset: `UTC${offsetSuffix}`,
    offsetMinutes,
  }
}

export function parseTimestampInput(
  raw: string,
  unit: TimestampUnit,
): ParseTimestampResult {
  const trimmed = raw.trim()
  if (trimmed === '') {
    return { ok: false, kind: 'empty', error: '' }
  }
  if (!NUMBER_PATTERN.test(trimmed)) {
    return {
      ok: false,
      kind: 'invalid',
      error: 'エラー: 数値の UNIX タイムスタンプを入力してください。',
    }
  }

  const parsed = Number(trimmed)
  if (!Number.isFinite(parsed)) {
    return {
      ok: false,
      kind: 'range',
      error: 'エラー: 変換できる日時の範囲を超えています。',
    }
  }

  const resolvedUnit: ResolvedTimestampUnit =
    unit === 'auto'
      ? Math.abs(parsed) >= MS_AUTO_THRESHOLD
        ? 'ms'
        : 's'
      : unit

  const rawEpochMs =
    resolvedUnit === 's' ? Math.trunc(parsed * 1000) : Math.trunc(parsed)
  const epochMs = rawEpochMs === 0 ? 0 : rawEpochMs

  if (!Number.isFinite(epochMs) || Math.abs(epochMs) > MAX_EPOCH_MS) {
    return {
      ok: false,
      kind: 'range',
      error: 'エラー: 変換できる日時の範囲を超えています。',
    }
  }

  return { ok: true, epochMs, resolvedUnit }
}

export function convertEpochMs(
  epochMs: number,
  selectedTimeZone: TimeZoneId = 'Asia/Tokyo',
): ConvertedTime {
  const epochSeconds = Math.floor(epochMs / 1000)
  const zones: ZonedTimeEntry[] = TIME_ZONES.map((zone) => {
    const parts = getZonedParts(epochMs, zone.id)
    return {
      id: zone.id,
      label: zone.label,
      formatted: parts.formatted,
      offset: parts.offset,
    }
  })

  const selectedParts = getZonedParts(epochMs, selectedTimeZone)

  return {
    epochSeconds: epochSeconds === 0 ? 0 : epochSeconds,
    epochMs: epochMs === 0 ? 0 : epochMs,
    isoUtc: new Date(epochMs).toISOString(),
    isoSelected: selectedParts.iso,
    zones,
  }
}

export function parseDateTimeInput(
  raw: string,
  timeZone: TimeZoneId,
): ParseDateTimeResult {
  const trimmed = raw.trim()
  if (trimmed === '') {
    return { ok: false, kind: 'empty', error: '' }
  }

  const match = DATETIME_PATTERN.exec(trimmed)
  if (!match) {
    return {
      ok: false,
      kind: 'invalid',
      error:
        'エラー: 正しい日時を入力してください（例: 2024-01-01 09:00:00）。',
    }
  }

  const year = Number(match[1])
  const month = Number(match[2])
  const day = Number(match[3])
  const hour = match[4] === undefined ? 0 : Number(match[4])
  const minute = match[5] === undefined ? 0 : Number(match[5])
  const second = match[6] === undefined ? 0 : Number(match[6])

  const inRange =
    month >= 1 &&
    month <= 12 &&
    day >= 1 &&
    day <= 31 &&
    hour >= 0 &&
    hour <= 23 &&
    minute >= 0 &&
    minute <= 59 &&
    second >= 0 &&
    second <= 59

  const naiveUtcMs = makeUtcMs(year, month, day, hour, minute, second)
  const check = new Date(naiveUtcMs)
  const isValidDate =
    inRange &&
    check.getUTCFullYear() === year &&
    check.getUTCMonth() === month - 1 &&
    check.getUTCDate() === day

  if (!isValidDate) {
    return {
      ok: false,
      kind: 'invalid',
      error: 'エラー: 存在しない日付または不正な時刻です。',
    }
  }

  // 夏時間の切替付近でも正しいオフセットに収束させるため 2 パスで差し引く
  let epochMs = naiveUtcMs
  for (let i = 0; i < 2; i += 1) {
    const { offsetMinutes } = getZonedParts(epochMs, timeZone)
    epochMs = naiveUtcMs - offsetMinutes * 60_000
  }

  if (!Number.isFinite(epochMs) || Math.abs(epochMs) > MAX_EPOCH_MS) {
    return {
      ok: false,
      kind: 'range',
      error: 'エラー: 変換できる日時の範囲を超えています。',
    }
  }

  return { ok: true, epochMs: epochMs === 0 ? 0 : epochMs }
}
