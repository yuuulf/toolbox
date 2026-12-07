// @vitest-environment jsdom
import { act, render, screen } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { DeleteConfirmDialog } from './delete-confirm-dialog'

beforeEach(() => {
  HTMLDialogElement.prototype.showModal = function (this: HTMLDialogElement) {
    this.setAttribute('open', '')
  }
  HTMLDialogElement.prototype.close = function (this: HTMLDialogElement) {
    if (!this.hasAttribute('open')) return
    this.removeAttribute('open')
    this.dispatchEvent(new Event('close'))
  }
})

afterEach(() => {
  vi.restoreAllMocks()
})

describe('DeleteConfirmDialog', () => {
  it('noteTitle が null のときは閉じている', () => {
    render(
      <DeleteConfirmDialog
        noteTitle={null}
        onConfirm={vi.fn()}
        onCancel={vi.fn()}
      />,
    )
    expect(screen.queryByRole('dialog')).toBeNull()
  })

  it('見出しと確認文を表示し、削除するで onConfirm を呼ぶ', async () => {
    const user = userEvent.setup()
    const onConfirm = vi.fn()
    render(
      <DeleteConfirmDialog
        noteTitle="議事録"
        onConfirm={onConfirm}
        onCancel={vi.fn()}
      />,
    )
    expect(screen.getByRole('dialog', { name: 'メモを削除' })).toBeTruthy()
    expect(
      screen.getByText('「議事録」を削除しますか？この操作は取り消せません。'),
    ).toBeTruthy()

    await user.click(screen.getByRole('button', { name: '削除する' }))
    expect(onConfirm).toHaveBeenCalledTimes(1)
  })

  it('無題のメモの確認文も表示でき、キャンセルで onCancel を呼ぶ', async () => {
    const user = userEvent.setup()
    const onCancel = vi.fn()
    render(
      <DeleteConfirmDialog
        noteTitle="無題のメモ"
        onConfirm={vi.fn()}
        onCancel={onCancel}
      />,
    )
    expect(
      screen.getByText(
        '「無題のメモ」を削除しますか？この操作は取り消せません。',
      ),
    ).toBeTruthy()

    await user.click(screen.getByRole('button', { name: 'キャンセル' }))
    expect(onCancel).toHaveBeenCalledTimes(1)
  })

  it('Esc キー相当の close イベントでも onCancel を呼ぶ', () => {
    const onCancel = vi.fn()
    render(
      <DeleteConfirmDialog
        noteTitle="議事録"
        onConfirm={vi.fn()}
        onCancel={onCancel}
      />,
    )
    const dialog = screen.getByRole('dialog') as HTMLDialogElement
    act(() => dialog.close())
    expect(onCancel).toHaveBeenCalledTimes(1)
  })
})
