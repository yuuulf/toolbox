// @vitest-environment jsdom
import { render, screen } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { beforeEach, describe, expect, it } from 'vitest'
import { TimeConverter } from './time-converter'

describe('TimeConverter', () => {
  beforeEach(() => {
    localStorage.clear()
  })

  it('両ペインの見出しと主要操作要素を表示する', () => {
    render(<TimeConverter />)

    expect(
      screen.getByRole('heading', { name: 'UNIX時間・タイムゾーン' }),
    ).toBeInTheDocument()
    expect(
      screen.getByRole('heading', { name: '西暦 ⇔ 和暦' }),
    ).toBeInTheDocument()
    expect(screen.getByRole('heading', { name: '満年齢' })).toBeInTheDocument()
  })

  it('変換操作を行っても localStorage へデータを保存しない', async () => {
    const user = userEvent.setup()
    render(<TimeConverter />)

    await user.click(screen.getByRole('button', { name: '現在時刻' }))
    await user.type(screen.getByLabelText('西暦'), '2019-05-01')
    await user.type(screen.getByLabelText('生年月日'), '2000-05-10')

    expect(localStorage.length).toBe(0)
  })
})
