import { describe, expect, it } from 'vitest'
import {
  convertEpochMs,
  parseDateTimeInput,
  parseTimestampInput,
} from './time-convert'

describe('parseTimestampInput', () => {
  it('空文字は empty エラーを返す', () => {
    expect(parseTimestampInput('   ', 'auto')).toEqual({
      ok: false,
      kind: 'empty',
      error: '',
    })
  })

  it('自動判定で 11 桁以下を秒、12 桁以上をミリ秒として解釈する', () => {
    expect(parseTimestampInput('0', 'auto')).toEqual({
      ok: true,
      epochMs: 0,
      resolvedUnit: 's',
    })
    expect(parseTimestampInput('1700000000', 'auto')).toEqual({
      ok: true,
      epochMs: 1_700_000_000_000,
      resolvedUnit: 's',
    })
    expect(parseTimestampInput('1700000000000', 'auto')).toEqual({
      ok: true,
      epochMs: 1_700_000_000_000,
      resolvedUnit: 'ms',
    })
  })

  it('単位を明示すると桁数に関わらず指定した単位で解釈する', () => {
    expect(parseTimestampInput('1000', 'ms')).toEqual({
      ok: true,
      epochMs: 1000,
      resolvedUnit: 'ms',
    })
    expect(parseTimestampInput('1700000000000', 's')).toEqual({
      ok: true,
      epochMs: 1_700_000_000_000_000,
      resolvedUnit: 's',
    })
  })

  it('負のタイムスタンプを解釈できる', () => {
    expect(parseTimestampInput('-86400', 's')).toEqual({
      ok: true,
      epochMs: -86_400_000,
      resolvedUnit: 's',
    })
  })

  it('数値でない値や範囲外の値はエラーを返す', () => {
    const invalid = parseTimestampInput('abc', 'auto')
    expect(invalid.ok).toBe(false)
    if (!invalid.ok) expect(invalid.kind).toBe('invalid')

    const outOfRange = parseTimestampInput('999999999999999999', 'auto')
    expect(outOfRange.ok).toBe(false)
    if (!outOfRange.ok) expect(outOfRange.kind).toBe('range')
  })
})

describe('convertEpochMs', () => {
  it('UNIX エポック 0 を UTC と選択タイムゾーンの ISO 8601 へ変換する', () => {
    const tokyo = convertEpochMs(0, 'Asia/Tokyo')
    expect(tokyo).toEqual({
      epochSeconds: 0,
      epochMs: 0,
      isoUtc: '1970-01-01T00:00:00.000Z',
      isoSelected: '1970-01-01T09:00:00+09:00',
      selectedFormatted: '1970-01-01 09:00:00',
      selectedOffset: 'UTC+09:00',
    })

    const utc = convertEpochMs(0, 'UTC')
    expect(utc).toMatchObject({
      isoSelected: '1970-01-01T00:00:00+00:00',
      selectedFormatted: '1970-01-01 00:00:00',
      selectedOffset: 'UTC+00:00',
    })
  })

  it('夏時間と標準時の UTC オフセットを自動で反映する', () => {
    const summerNy = convertEpochMs(
      Date.UTC(2024, 6, 1, 12, 0, 0),
      'America/New_York',
    )
    expect(summerNy).toMatchObject({
      isoSelected: '2024-07-01T08:00:00-04:00',
      selectedFormatted: '2024-07-01 08:00:00',
      selectedOffset: 'UTC-04:00',
    })

    const summerLondon = convertEpochMs(
      Date.UTC(2024, 6, 1, 12, 0, 0),
      'Europe/London',
    )
    expect(summerLondon).toMatchObject({
      isoSelected: '2024-07-01T13:00:00+01:00',
      selectedFormatted: '2024-07-01 13:00:00',
      selectedOffset: 'UTC+01:00',
    })

    const winterNy = convertEpochMs(
      Date.UTC(2024, 0, 1, 12, 0, 0),
      'America/New_York',
    )
    expect(winterNy).toMatchObject({
      isoSelected: '2024-01-01T07:00:00-05:00',
      selectedFormatted: '2024-01-01 07:00:00',
      selectedOffset: 'UTC-05:00',
    })

    const winterLondon = convertEpochMs(
      Date.UTC(2024, 0, 1, 12, 0, 0),
      'Europe/London',
    )
    expect(winterLondon).toMatchObject({
      isoSelected: '2024-01-01T12:00:00+00:00',
      selectedFormatted: '2024-01-01 12:00:00',
      selectedOffset: 'UTC+00:00',
    })
  })
})

describe('parseDateTimeInput', () => {
  it('日本時間の日時から UNIX タイムスタンプへ変換する', () => {
    const parsed = parseDateTimeInput('2024-01-01 09:00:00', 'Asia/Tokyo')
    expect(parsed).toEqual({
      ok: true,
      epochMs: 1_704_067_200_000,
    })
  })

  it('夏時間中の海外タイムゾーンを正しいオフセットで解釈する', () => {
    const parsed = parseDateTimeInput('2024-07-01 12:00:00', 'America/New_York')
    expect(parsed).toEqual({
      ok: true,
      epochMs: Date.UTC(2024, 6, 1, 16, 0, 0),
    })
  })

  it('夏時間開始直後の時刻も 2 パスで正しく収束する', () => {
    const parsed = parseDateTimeInput('2024-03-10 03:30:00', 'America/New_York')
    expect(parsed).toEqual({
      ok: true,
      epochMs: Date.UTC(2024, 2, 10, 7, 30, 0),
    })
  })

  it('時刻省略時は 00:00:00 として解釈する', () => {
    const parsed = parseDateTimeInput('2024/01/01', 'UTC')
    expect(parsed).toEqual({
      ok: true,
      epochMs: Date.UTC(2024, 0, 1, 0, 0, 0),
    })
  })

  it('存在しない日付や不正な時刻はエラーを返す', () => {
    expect(parseDateTimeInput('2024-02-30 00:00:00', 'UTC').ok).toBe(false)
    expect(parseDateTimeInput('2024-01-01 25:00:00', 'UTC').ok).toBe(false)
    expect(parseDateTimeInput('not-a-date', 'UTC').ok).toBe(false)
  })
})
