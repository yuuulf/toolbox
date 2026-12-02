// @vitest-environment jsdom
import { render, screen } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { useState } from 'react'
import { describe, expect, it, vi } from 'vitest'
import type { ViewMode } from './view-mode-switch'
import { ViewModeSwitch } from './view-mode-switch'

function Harness() {
  const [mode, setMode] = useState<ViewMode>('split')
  return <ViewModeSwitch value={mode} onChange={setMode} />
}

const checked = () =>
  screen
    .getAllByRole('radio')
    .filter((radio) => radio.getAttribute('aria-checked') === 'true')
    .map((radio) => radio.textContent)

describe('ViewModeSwitch', () => {
  it('3つの表示が radio として並び、選択中が分かる', () => {
    render(<Harness />)
    expect(screen.getByRole('radiogroup', { name: '表示' })).toBeTruthy()
    expect(screen.getAllByRole('radio').map((r) => r.textContent)).toEqual([
      '並べて表示',
      '入力のみ',
      'プレビューのみ',
    ])
    expect(checked()).toEqual(['並べて表示'])
  })

  it('クリックで選べる', async () => {
    const user = userEvent.setup()
    render(<Harness />)
    await user.click(screen.getByRole('radio', { name: 'プレビューのみ' }))
    expect(checked()).toEqual(['プレビューのみ'])
  })

  it('Tab では選んでいる表示にだけ止まる', async () => {
    const user = userEvent.setup()
    render(
      <>
        <Harness />
        <button type="button">次</button>
      </>,
    )
    await user.tab()
    expect(document.activeElement?.textContent).toBe('並べて表示')
    await user.tab()
    expect(document.activeElement?.textContent).toBe('次')
  })

  it('→ ↓ で次、← ↑ で前の表示を選び、フォーカスも移る', async () => {
    const user = userEvent.setup()
    render(<Harness />)
    await user.tab()
    await user.keyboard('{ArrowRight}')
    expect(checked()).toEqual(['入力のみ'])
    expect(document.activeElement?.textContent).toBe('入力のみ')
    await user.keyboard('{ArrowDown}')
    expect(checked()).toEqual(['プレビューのみ'])
    await user.keyboard('{ArrowLeft}')
    expect(checked()).toEqual(['入力のみ'])
    await user.keyboard('{ArrowUp}')
    expect(checked()).toEqual(['並べて表示'])
    expect(document.activeElement?.textContent).toBe('並べて表示')
  })

  it('端では反対側の端へ戻る', async () => {
    const user = userEvent.setup()
    render(<Harness />)
    await user.tab()
    await user.keyboard('{ArrowLeft}')
    expect(checked()).toEqual(['プレビューのみ'])
    await user.keyboard('{ArrowRight}')
    expect(checked()).toEqual(['並べて表示'])
  })

  it('矢印キーでページをスクロールしない', () => {
    render(<Harness />)
    const radio = screen.getByRole('radio', { name: '並べて表示' })
    const event = new KeyboardEvent('keydown', {
      key: 'ArrowDown',
      bubbles: true,
      cancelable: true,
    })
    radio.dispatchEvent(event)
    expect(event.defaultPrevented).toBe(true)
  })

  it('Enter / Space はフォーカス中のボタンで効く', async () => {
    const user = userEvent.setup()
    const onChange = vi.fn()
    render(<ViewModeSwitch value="split" onChange={onChange} />)
    await user.tab()
    await user.keyboard('{Enter}')
    await user.keyboard(' ')
    expect(onChange).toHaveBeenCalledTimes(2)
    expect(onChange).toHaveBeenLastCalledWith('split')
  })

  it('focusOnMount のときは、表示されたときに選んでいるボタンへフォーカスを移す', () => {
    render(<ViewModeSwitch value="editor" onChange={() => {}} focusOnMount />)
    expect(document.activeElement?.textContent).toBe('入力のみ')
  })

  it('focusOnMount でなければフォーカスを動かさない', () => {
    render(<ViewModeSwitch value="editor" onChange={() => {}} />)
    expect(document.activeElement).toBe(document.body)
  })
})
