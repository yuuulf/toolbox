// @vitest-environment jsdom
import { render, screen } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { describe, expect, it, vi } from 'vitest'
import { TimestampPane } from './timestamp-pane'

describe('TimestampPane', () => {
  it('UNIX タイムスタンプ 0 を秒・ミリ秒・ISO 8601 (UTC / 選択TZ) へ変換する', async () => {
    const user = userEvent.setup()
    render(<TimestampPane />)

    await user.type(screen.getByLabelText('UNIX タイムスタンプ'), '0')

    expect(screen.getByText('1970-01-01T00:00:00.000Z')).toBeInTheDocument()
    expect(screen.getByText('1970-01-01T09:00:00+09:00')).toBeInTheDocument()
    expect(screen.getAllByText('0')).toHaveLength(2)
    expect(
      screen.queryByRole('heading', { name: '主要タイムゾーン' }),
    ).not.toBeInTheDocument()
  })

  it('タイムゾーンを切り替えると夏時間オフセットが ISO (選択TZ) に反映される', async () => {
    const user = userEvent.setup()
    render(<TimestampPane />)

    const summerSeconds = String(Date.UTC(2024, 6, 1, 12, 0, 0) / 1000)
    await user.type(screen.getByLabelText('UNIX タイムスタンプ'), summerSeconds)
    await user.selectOptions(
      screen.getByLabelText('入力タイムゾーン'),
      'America/New_York',
    )

    expect(screen.getByText('2024-07-01T08:00:00-04:00')).toBeInTheDocument()
  })

  it('12 桁以上の入力を自動判定でミリ秒として変換する', async () => {
    const user = userEvent.setup()
    render(<TimestampPane />)

    await user.type(
      screen.getByLabelText('UNIX タイムスタンプ'),
      '1700000000000',
    )

    expect(screen.getByText('自動判定: ミリ秒')).toBeInTheDocument()
    expect(screen.getByText('1700000000')).toBeInTheDocument()
    expect(screen.getByText('1700000000000')).toBeInTheDocument()
  })

  it('現在時刻ボタンでタイムスタンプが入り変換結果が表示される', async () => {
    const user = userEvent.setup()
    render(<TimestampPane />)

    await user.click(screen.getByRole('button', { name: '現在時刻' }))

    const input = screen.getByLabelText(
      'UNIX タイムスタンプ',
    ) as HTMLInputElement
    expect(input.value).toMatch(/^\d+$/)
    expect(
      screen.getByRole('button', { name: 'ISO 8601 (UTC) をコピー' }),
    ).toBeEnabled()
  })

  it('日本時間および夏時間中の海外タイムゾーンの日時から逆変換できる', async () => {
    const user = userEvent.setup()
    render(<TimestampPane />)

    const dtInput = screen.getByLabelText('日時から逆変換')
    await user.type(dtInput, '2024-01-01 09:00:00')

    expect(screen.getByText('1704067200')).toBeInTheDocument()
    expect(screen.getByText('2024-01-01T00:00:00.000Z')).toBeInTheDocument()

    await user.selectOptions(
      screen.getByLabelText('入力タイムゾーン'),
      'America/New_York',
    )
    await user.clear(dtInput)
    await user.type(dtInput, '2024-07-01 12:00:00')

    expect(screen.getByText('2024-07-01T16:00:00.000Z')).toBeInTheDocument()
  })

  it('不正な入力ではエラーを表示して結果を空にする', async () => {
    const user = userEvent.setup()
    render(<TimestampPane />)

    await user.type(screen.getByLabelText('UNIX タイムスタンプ'), 'abc')

    expect(
      screen.getByText(
        'エラー: 数値の UNIX タイムスタンプを入力してください。',
      ),
    ).toHaveAttribute('aria-live', 'polite')
    expect(
      screen.getByRole('button', { name: 'ISO 8601 (UTC) をコピー' }),
    ).toBeDisabled()

    const dtInput = screen.getByLabelText('日時から逆変換')
    await user.type(dtInput, '2024-02-30 00:00:00')

    expect(
      screen.getByText('エラー: 存在しない日付または不正な時刻です。'),
    ).toHaveAttribute('aria-live', 'polite')
  })

  it('コピーボタンで対象の値のみをクリップボードへコピーする', async () => {
    const user = userEvent.setup()
    const writeText = vi.spyOn(navigator.clipboard, 'writeText')
    render(<TimestampPane />)

    await user.type(screen.getByLabelText('UNIX タイムスタンプ'), '0')
    await user.click(
      screen.getByRole('button', { name: 'ISO 8601 (UTC) をコピー' }),
    )

    expect(writeText).toHaveBeenCalledWith('1970-01-01T00:00:00.000Z')
    writeText.mockRestore()
  })
})
