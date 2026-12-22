export type EraId = 'reiwa' | 'heisei' | 'showa'

export type CalendarDate = {
  year: number
  month: number
  day: number
}

export type EraDefinition = {
  id: EraId
  name: string
  abbr: string
  start: CalendarDate
  end: CalendarDate | null
}

/** 対応する元号定義（新しい順） */
export const ERAS: readonly EraDefinition[] = [
  {
    id: 'reiwa',
    name: '令和',
    abbr: 'R',
    start: { year: 2019, month: 5, day: 1 },
    end: null,
  },
  {
    id: 'heisei',
    name: '平成',
    abbr: 'H',
    start: { year: 1989, month: 1, day: 8 },
    end: { year: 2019, month: 4, day: 30 },
  },
  {
    id: 'showa',
    name: '昭和',
    abbr: 'S',
    start: { year: 1926, month: 12, day: 25 },
    end: { year: 1989, month: 1, day: 7 },
  },
]

const DATE_PATTERN = /^(\d{4})[-/](\d{1,2})[-/](\d{1,2})$/

export type DateParseResult =
  | { ok: true; date: CalendarDate }
  | { ok: false; kind: 'empty' | 'invalid'; error: string }

export type EraConversionResult =
  | {
      ok: true
      eraId: EraId
      eraName: string
      eraAbbr: string
      eraYear: number
      seireki: CalendarDate
      seirekiLabel: string
      isoDate: string
      warekiLabel: string
      warekiAbbr: string
    }
  | { ok: false; kind: 'invalid' | 'range'; error: string }

export type AgeResult =
  { ok: true; age: number } | { ok: false; kind: 'future'; error: string }

function pad2(n: number): string {
  return String(n).padStart(2, '0')
}

export function formatIsoDate(date: CalendarDate): string {
  return `${String(date.year).padStart(4, '0')}-${pad2(date.month)}-${pad2(date.day)}`
}

export function formatLocalToday(now: Date = new Date()): string {
  return formatIsoDate({
    year: now.getFullYear(),
    month: now.getMonth() + 1,
    day: now.getDate(),
  })
}

export function isLeapYear(year: number): boolean {
  return (year % 4 === 0 && year % 100 !== 0) || year % 400 === 0
}

export function isValidCalendarDate(date: CalendarDate): boolean {
  if (
    !Number.isInteger(date.year) ||
    !Number.isInteger(date.month) ||
    !Number.isInteger(date.day)
  ) {
    return false
  }
  if (date.month < 1 || date.month > 12 || date.day < 1 || date.day > 31) {
    return false
  }
  const check = new Date(0)
  check.setUTCFullYear(date.year, date.month - 1, date.day)
  check.setUTCHours(0, 0, 0, 0)
  return (
    check.getUTCFullYear() === date.year &&
    check.getUTCMonth() === date.month - 1 &&
    check.getUTCDate() === date.day
  )
}

export function compareCalendarDate(a: CalendarDate, b: CalendarDate): number {
  if (a.year !== b.year) return a.year - b.year
  if (a.month !== b.month) return a.month - b.month
  return a.day - b.day
}

export function parseDateString(raw: string): DateParseResult {
  const trimmed = raw.trim()
  if (trimmed === '') {
    return { ok: false, kind: 'empty', error: '' }
  }
  const match = DATE_PATTERN.exec(trimmed)
  if (!match) {
    return {
      ok: false,
      kind: 'invalid',
      error: 'エラー: 日付は YYYY-MM-DD 形式で入力してください。',
    }
  }
  const date: CalendarDate = {
    year: Number(match[1]),
    month: Number(match[2]),
    day: Number(match[3]),
  }
  if (!isValidCalendarDate(date)) {
    return {
      ok: false,
      kind: 'invalid',
      error: 'エラー: 存在しない日付です。',
    }
  }
  return { ok: true, date }
}

function buildConversion(
  era: EraDefinition,
  date: CalendarDate,
): Extract<EraConversionResult, { ok: true }> {
  const eraYear = date.year - era.start.year + 1
  const eraYearText = eraYear === 1 ? '元' : String(eraYear)
  return {
    ok: true,
    eraId: era.id,
    eraName: era.name,
    eraAbbr: era.abbr,
    eraYear,
    seireki: date,
    seirekiLabel: `${date.year}年${date.month}月${date.day}日`,
    isoDate: formatIsoDate(date),
    warekiLabel: `${era.name}${eraYearText}年${date.month}月${date.day}日`,
    warekiAbbr: `${era.abbr}${eraYear}/${pad2(date.month)}/${pad2(date.day)}`,
  }
}

export function seirekiToWareki(date: CalendarDate): EraConversionResult {
  if (!isValidCalendarDate(date)) {
    return {
      ok: false,
      kind: 'invalid',
      error: 'エラー: 存在しない日付です。',
    }
  }

  for (const era of ERAS) {
    const afterOrOnStart = compareCalendarDate(date, era.start) >= 0
    const beforeOrOnEnd =
      era.end === null || compareCalendarDate(date, era.end) <= 0
    if (afterOrOnStart && beforeOrOnEnd) {
      return buildConversion(era, date)
    }
  }

  return {
    ok: false,
    kind: 'range',
    error: 'エラー: 対応しているのは昭和（1926-12-25）以降の日付です。',
  }
}

export function warekiToSeireki(
  eraId: EraId,
  eraYear: number,
  month: number,
  day: number,
): EraConversionResult {
  const era = ERAS.find((entry) => entry.id === eraId)
  if (!era) {
    return {
      ok: false,
      kind: 'invalid',
      error: 'エラー: 対応していない元号です。',
    }
  }
  if (
    !Number.isInteger(eraYear) ||
    !Number.isInteger(month) ||
    !Number.isInteger(day) ||
    eraYear < 1
  ) {
    return {
      ok: false,
      kind: 'invalid',
      error: 'エラー: 和暦の年・月・日は正の整数で入力してください。',
    }
  }

  const seireki: CalendarDate = {
    year: era.start.year + eraYear - 1,
    month,
    day,
  }
  if (!isValidCalendarDate(seireki)) {
    return {
      ok: false,
      kind: 'invalid',
      error: 'エラー: 存在しない日付です。',
    }
  }

  const afterOrOnStart = compareCalendarDate(seireki, era.start) >= 0
  const beforeOrOnEnd =
    era.end === null || compareCalendarDate(seireki, era.end) <= 0
  if (!afterOrOnStart || !beforeOrOnEnd) {
    return {
      ok: false,
      kind: 'range',
      error: `エラー: ${era.name}${eraYear === 1 ? '元' : eraYear}年${month}月${day}日は${era.name}の期間外です。`,
    }
  }

  return buildConversion(era, seireki)
}

export function calculateAge(
  birthDate: CalendarDate,
  baseDate: CalendarDate,
): AgeResult {
  if (compareCalendarDate(baseDate, birthDate) < 0) {
    return {
      ok: false,
      kind: 'future',
      error: '基準日は生年月日以降の日付を指定してください。',
    }
  }

  let age = baseDate.year - birthDate.year
  const isFeb29Birth = birthDate.month === 2 && birthDate.day === 29
  // 2 月 29 日生まれは非閏年の場合、3 月 1 日から加齢する
  const birthdayReached =
    isFeb29Birth && !isLeapYear(baseDate.year)
      ? baseDate.month >= 3
      : baseDate.month > birthDate.month ||
        (baseDate.month === birthDate.month && baseDate.day >= birthDate.day)

  if (!birthdayReached) {
    age -= 1
  }

  return { ok: true, age }
}
