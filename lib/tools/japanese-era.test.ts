import { describe, expect, it } from 'vitest'
import {
  calculateAge,
  formatLocalToday,
  parseDateString,
  seirekiToWareki,
  warekiToSeireki,
} from './japanese-era'

describe('parseDateString', () => {
  it('YYYY-MM-DD と YYYY/MM/DD を解釈する', () => {
    expect(parseDateString('2019-05-01')).toEqual({
      ok: true,
      date: { year: 2019, month: 5, day: 1 },
    })
    expect(parseDateString('2019/5/1')).toEqual({
      ok: true,
      date: { year: 2019, month: 5, day: 1 },
    })
  })

  it('空文字や存在しない日付を拒否する', () => {
    expect(parseDateString('')).toEqual({
      ok: false,
      kind: 'empty',
      error: '',
    })
    expect(parseDateString('2023-02-29').ok).toBe(false)
    expect(parseDateString('2024-02-29').ok).toBe(true)
    expect(parseDateString('2024-13-01').ok).toBe(false)
  })
})

describe('seirekiToWareki', () => {
  it('昭和・平成・令和のすべての改元境界を正しく変換する', () => {
    expect(seirekiToWareki({ year: 1926, month: 12, day: 24 }).ok).toBe(false)

    expect(seirekiToWareki({ year: 1926, month: 12, day: 25 })).toMatchObject({
      ok: true,
      warekiLabel: '昭和元年12月25日',
      warekiAbbr: 'S1/12/25',
    })
    expect(seirekiToWareki({ year: 1989, month: 1, day: 7 })).toMatchObject({
      ok: true,
      warekiLabel: '昭和64年1月7日',
      warekiAbbr: 'S64/01/07',
    })
    expect(seirekiToWareki({ year: 1989, month: 1, day: 8 })).toMatchObject({
      ok: true,
      warekiLabel: '平成元年1月8日',
      warekiAbbr: 'H1/01/08',
    })
    expect(seirekiToWareki({ year: 2019, month: 4, day: 30 })).toMatchObject({
      ok: true,
      warekiLabel: '平成31年4月30日',
      warekiAbbr: 'H31/04/30',
    })
    expect(seirekiToWareki({ year: 2019, month: 5, day: 1 })).toMatchObject({
      ok: true,
      warekiLabel: '令和元年5月1日',
      warekiAbbr: 'R1/05/01',
    })
  })

  it('存在しない日付は invalid エラーを返す', () => {
    const result = seirekiToWareki({ year: 2023, month: 2, day: 29 })
    expect(result.ok).toBe(false)
    if (!result.ok) expect(result.kind).toBe('invalid')
  })
})

describe('warekiToSeireki', () => {
  it('令和元年5月1日を西暦 2019-05-01 へ変換する', () => {
    expect(warekiToSeireki('reiwa', 1, 5, 1)).toMatchObject({
      ok: true,
      seirekiLabel: '2019年5月1日',
      isoDate: '2019-05-01',
      warekiLabel: '令和元年5月1日',
      warekiAbbr: 'R1/05/01',
    })
  })

  it('元号の期間外や存在しない日付はエラーを返す', () => {
    expect(warekiToSeireki('heisei', 31, 5, 1)).toMatchObject({
      ok: false,
      kind: 'range',
    })
    expect(warekiToSeireki('reiwa', 1, 4, 30)).toMatchObject({
      ok: false,
      kind: 'range',
    })
    expect(warekiToSeireki('showa', 64, 1, 8)).toMatchObject({
      ok: false,
      kind: 'range',
    })
    expect(warekiToSeireki('showa', 1, 12, 24)).toMatchObject({
      ok: false,
      kind: 'range',
    })
    expect(warekiToSeireki('reiwa', 5, 2, 29)).toMatchObject({
      ok: false,
      kind: 'invalid',
    })
  })
})

describe('calculateAge', () => {
  it('誕生日の前日と当日で満年齢が 1 歳切り替わる', () => {
    expect(
      calculateAge(
        { year: 2000, month: 5, day: 10 },
        { year: 2025, month: 5, day: 9 },
      ),
    ).toEqual({ ok: true, age: 24 })
    expect(
      calculateAge(
        { year: 2000, month: 5, day: 10 },
        { year: 2025, month: 5, day: 10 },
      ),
    ).toEqual({ ok: true, age: 25 })
  })

  it('2月29日生まれは非閏年の3月1日から、閏年は2月29日から加齢する', () => {
    expect(
      calculateAge(
        { year: 2000, month: 2, day: 29 },
        { year: 2025, month: 2, day: 28 },
      ),
    ).toEqual({ ok: true, age: 24 })
    expect(
      calculateAge(
        { year: 2000, month: 2, day: 29 },
        { year: 2025, month: 3, day: 1 },
      ),
    ).toEqual({ ok: true, age: 25 })
    expect(
      calculateAge(
        { year: 2000, month: 2, day: 29 },
        { year: 2024, month: 2, day: 28 },
      ),
    ).toEqual({ ok: true, age: 23 })
    expect(
      calculateAge(
        { year: 2000, month: 2, day: 29 },
        { year: 2024, month: 2, day: 29 },
      ),
    ).toEqual({ ok: true, age: 24 })
  })

  it('基準日が生年月日より前の場合は案内エラーを返す', () => {
    expect(
      calculateAge(
        { year: 2030, month: 1, day: 1 },
        { year: 2025, month: 1, day: 1 },
      ),
    ).toEqual({
      ok: false,
      kind: 'future',
      error: '基準日は生年月日以降の日付を指定してください。',
    })
  })
})

describe('formatLocalToday', () => {
  it('ローカルの日付を YYYY-MM-DD 形式で返す', () => {
    expect(formatLocalToday(new Date(2026, 0, 5, 23, 59, 59))).toBe(
      '2026-01-05',
    )
  })
})
