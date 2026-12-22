// @vitest-environment jsdom
import { fireEvent, render, screen } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { afterEach, describe, expect, it, vi } from 'vitest'
import { PiiMasker } from './pii-masker'

afterEach(() => {
  vi.restoreAllMocks()
  vi.unstubAllGlobals()
})

const inputBox = () => screen.getByLabelText('入力') as HTMLTextAreaElement
const customBox = () =>
  screen.getByLabelText(/カスタム語句/) as HTMLTextAreaElement
const outputView = () => screen.getByRole('region', { name: '出力' })
const copyButton = () =>
  screen.getByRole('button', {
    name: 'マスキング結果をコピー',
  }) as HTMLButtonElement
const clearButton = () =>
  screen.getByRole('button', { name: 'クリア' }) as HTMLButtonElement

describe('PiiMasker', () => {
  it('初期状態では出力は空で、コピー・クリアボタンは押せない', () => {
    render(<PiiMasker />)
    expect(outputView().textContent).toBe('')
    expect(copyButton().disabled).toBe(true)
    expect(clearButton().disabled).toBe(true)
  })

  it('入力と同時に個人情報を置換し、件数内訳を aria-live="polite" で表示する', async () => {
    render(<PiiMasker />)
    fireEvent.change(inputBox(), {
      target: {
        value: 'a@example.com と b@example.com と 192.168.1.1',
      },
    })
    expect(outputView().textContent).toBe('[EMAIL_1] と [EMAIL_2] と [IP_1]')
    const summary = screen.getByText('3件を置換（メール 2・IP 1）')
    expect(summary.getAttribute('aria-live')).toBe('polite')
    expect(copyButton().disabled).toBe(false)
    expect(clearButton().disabled).toBe(false)
  })

  it('検出対象が0件のときは案内メッセージを表示する', () => {
    render(<PiiMasker />)
    fireEvent.change(inputBox(), { target: { value: '普通の文章です' } })
    expect(outputView().textContent).toBe('普通の文章です')
    expect(screen.getByText('検出された項目はありません。')).toBeTruthy()
  })

  it('検出対象の ON/OFF、カスタム語句、表記形式の切り替えが即座に反映される', async () => {
    const user = userEvent.setup()
    render(<PiiMasker />)
    fireEvent.change(inputBox(), {
      target: { value: 'alice@example.com 192.168.1.1 サンプル株式会社' },
    })
    fireEvent.change(customBox(), { target: { value: 'サンプル株式会社' } })

    expect(outputView().textContent).toBe('[EMAIL_1] [IP_1] [CUSTOM_1]')

    await user.click(screen.getByRole('checkbox', { name: 'IP アドレス' }))
    expect(outputView().textContent).toBe('[EMAIL_1] 192.168.1.1 [CUSTOM_1]')

    await user.selectOptions(screen.getByLabelText('置換形式'), 'label')
    expect(outputView().textContent).toBe('[EMAIL] 192.168.1.1 [CUSTOM]')

    await user.selectOptions(screen.getByLabelText('置換形式'), 'asterisks')
    expect(outputView().textContent).toBe('**** 192.168.1.1 ****')
  })

  it('結果をコピーでき、クリアボタンで入力と出力を空にする', async () => {
    const user = userEvent.setup()
    const writeText = vi.spyOn(navigator.clipboard, 'writeText')
    render(<PiiMasker />)

    fireEvent.change(inputBox(), { target: { value: 'alice@example.com' } })
    await user.click(copyButton())
    expect(writeText).toHaveBeenCalledWith('[EMAIL_1]')

    await user.click(clearButton())
    expect(inputBox().value).toBe('')
    expect(outputView().textContent).toBe('')
    expect(copyButton().disabled).toBe(true)
    expect(clearButton().disabled).toBe(true)
  })

  it('localStorage への書き込みや外部通信を行わない', async () => {
    const setItem = vi.spyOn(Storage.prototype, 'setItem')
    const fetchSpy = vi.fn()
    vi.stubGlobal('fetch', fetchSpy)
    const user = userEvent.setup()
    render(<PiiMasker />)

    fireEvent.change(inputBox(), {
      target: { value: 'alice@example.com 192.168.1.1' },
    })
    fireEvent.change(customBox(), { target: { value: '社名' } })
    await user.click(screen.getByRole('checkbox', { name: 'IP アドレス' }))
    await user.selectOptions(screen.getByLabelText('置換形式'), 'asterisks')

    expect(setItem).not.toHaveBeenCalled()
    expect(fetchSpy).not.toHaveBeenCalled()
  })
})
