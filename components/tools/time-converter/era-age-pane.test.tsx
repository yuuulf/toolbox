// @vitest-environment jsdom
import { render, screen } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { describe, expect, it, vi } from 'vitest'
import { formatLocalToday } from '@/lib/tools/japanese-era'
import { EraAgePane } from './era-age-pane'

describe('EraAgePane', () => {
  it('改元境界の西暦を和暦と略記へ変換してコピーできる', async () => {
    const user = userEvent.setup()
    const writeText = vi.spyOn(navigator.clipboard, 'writeText')
    render(<EraAgePane />)

    const seirekiInput = screen.getByLabelText('西暦')
    await user.type(seirekiInput, '2019-04-30')
    expect(screen.getByText('平成31年4月30日')).toBeInTheDocument()
    expect(screen.getByText('H31/04/30')).toBeInTheDocument()

    await user.clear(seirekiInput)
    await user.type(seirekiInput, '2019-05-01')
    expect(screen.getByText('令和元年5月1日')).toBeInTheDocument()
    expect(screen.getByText('R1/05/01')).toBeInTheDocument()

    await user.click(screen.getByRole('button', { name: '和暦をコピー' }))
    expect(writeText).toHaveBeenCalledWith('令和元年5月1日')

    await user.clear(seirekiInput)
    await user.type(seirekiInput, '1926-12-25')
    expect(screen.getByText('昭和元年12月25日')).toBeInTheDocument()
    expect(screen.getByText('S1/12/25')).toBeInTheDocument()

    await user.clear(seirekiInput)
    await user.type(seirekiInput, '1989-01-08')
    expect(screen.getByText('平成元年1月8日')).toBeInTheDocument()
    expect(screen.getByText('H1/01/08')).toBeInTheDocument()

    writeText.mockRestore()
  })

  it('和暦から西暦へ変換できる', async () => {
    const user = userEvent.setup()
    render(<EraAgePane />)

    await user.selectOptions(screen.getByLabelText('元号'), 'reiwa')
    await user.type(screen.getByLabelText('年'), '1')
    await user.type(screen.getByLabelText('月'), '5')
    await user.type(screen.getByLabelText('日'), '1')

    expect(screen.getByText('2019年5月1日（2019-05-01）')).toBeInTheDocument()
  })

  it('範囲外や存在しない日付でエラーを表示する', async () => {
    const user = userEvent.setup()
    render(<EraAgePane />)

    const seirekiInput = screen.getByLabelText('西暦')
    await user.type(seirekiInput, '1926-12-24')
    expect(
      screen.getByText(
        'エラー: 対応しているのは昭和（1926-12-25）以降の日付です。',
      ),
    ).toHaveAttribute('aria-live', 'polite')

    await user.selectOptions(screen.getByLabelText('元号'), 'heisei')
    await user.type(screen.getByLabelText('年'), '31')
    await user.type(screen.getByLabelText('月'), '5')
    await user.type(screen.getByLabelText('日'), '1')
    expect(
      screen.getByText('エラー: 平成31年5月1日は平成の期間外です。'),
    ).toHaveAttribute('aria-live', 'polite')

    await user.clear(seirekiInput)
    await user.type(seirekiInput, '2023-02-29')
    expect(screen.getByText('エラー: 存在しない日付です。')).toHaveAttribute(
      'aria-live',
      'polite',
    )
  })

  it('誕生日・閏日生まれ・未来生年月日・今日リセットの満年齢動作を確認する', async () => {
    const user = userEvent.setup()
    render(<EraAgePane />)

    const birthInput = screen.getByLabelText('生年月日')
    const baseInput = screen.getByLabelText('基準日')

    await user.type(birthInput, '2000-05-10')
    await user.clear(baseInput)
    await user.type(baseInput, '2025-05-09')
    expect(screen.getByText('24歳')).toBeInTheDocument()

    await user.clear(baseInput)
    await user.type(baseInput, '2025-05-10')
    expect(screen.getByText('25歳')).toBeInTheDocument()

    await user.clear(birthInput)
    await user.type(birthInput, '2000-02-29')
    await user.clear(baseInput)
    await user.type(baseInput, '2025-02-28')
    expect(screen.getByText('24歳')).toBeInTheDocument()

    await user.clear(baseInput)
    await user.type(baseInput, '2025-03-01')
    expect(screen.getByText('25歳')).toBeInTheDocument()

    await user.clear(birthInput)
    await user.type(birthInput, '2030-01-01')
    expect(
      screen.getByText('基準日は生年月日以降の日付を指定してください。'),
    ).toBeInTheDocument()

    await user.click(screen.getByRole('button', { name: '今日' }))
    expect((baseInput as HTMLInputElement).value).toBe(formatLocalToday())
  })
})
