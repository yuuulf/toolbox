// @vitest-environment jsdom
import { render, screen } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { describe, expect, it, vi } from 'vitest'
import {
  BUILT_IN_CATEGORIES,
  DEFAULT_MASK_OPTIONS,
  OPTION_LABELS,
} from '@/lib/tools/pii-mask'
import { MaskOptionsBar } from './mask-options-bar'

describe('MaskOptionsBar', () => {
  it('7種の検出対象チェックボックスをすべてオンで表示し、切り替えを通知する', async () => {
    const user = userEvent.setup()
    const onToggleCategory = vi.fn()
    render(
      <MaskOptionsBar
        enabled={DEFAULT_MASK_OPTIONS.enabled}
        style="numbered"
        onToggleCategory={onToggleCategory}
        onChangeStyle={vi.fn()}
      />,
    )

    for (const category of BUILT_IN_CATEGORIES) {
      const checkbox = screen.getByRole('checkbox', {
        name: OPTION_LABELS[category],
      }) as HTMLInputElement
      expect(checkbox.checked).toBe(true)
    }

    await user.click(screen.getByRole('checkbox', { name: 'IP アドレス' }))
    expect(onToggleCategory).toHaveBeenCalledWith('ip')
  })

  it('置換形式の選択肢を切り替えられ、キーボードでもチェック操作できる', async () => {
    const user = userEvent.setup()
    const onToggleCategory = vi.fn()
    const onChangeStyle = vi.fn()
    render(
      <MaskOptionsBar
        enabled={DEFAULT_MASK_OPTIONS.enabled}
        style="numbered"
        onToggleCategory={onToggleCategory}
        onChangeStyle={onChangeStyle}
      />,
    )

    const select = screen.getByLabelText('置換形式') as HTMLSelectElement
    expect(select.value).toBe('numbered')

    await user.selectOptions(select, 'label')
    expect(onChangeStyle).toHaveBeenCalledWith('label')

    await user.selectOptions(select, 'asterisks')
    expect(onChangeStyle).toHaveBeenCalledWith('asterisks')

    const emailCheckbox = screen.getByRole('checkbox', {
      name: 'メールアドレス',
    })
    emailCheckbox.focus()
    await user.keyboard(' ')
    expect(onToggleCategory).toHaveBeenCalledWith('email')
  })
})
