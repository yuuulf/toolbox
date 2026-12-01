// @vitest-environment jsdom
import { fireEvent, render, screen } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { describe, expect, it, vi } from 'vitest'
import { AddItemForm } from './add-item-form'

function setup({
  itemCount = 0,
  tags = [] as string[],
  checkedCount = 0,
} = {}) {
  const onAdd = vi.fn()
  const onRemoveChecked = vi.fn()
  render(
    <AddItemForm
      itemCount={itemCount}
      tags={tags}
      onAdd={onAdd}
      checkedCount={checkedCount}
      onRemoveChecked={onRemoveChecked}
    />,
  )
  return { onAdd, onRemoveChecked, user: userEvent.setup() }
}

const textInput = () => screen.getByLabelText('項目')
const tagInput = () => screen.getByLabelText('タグ')
const dueInput = () => screen.getByLabelText('期限')
const addButton = () => screen.getByRole('button', { name: '追加' })
const removeCheckedButton = () =>
  screen.getByRole('button', { name: 'チェック済みを削除' })

describe('AddItemForm', () => {
  it('追加ボタンは文字のない「+」のアイコンで、名前とツールチップは「追加」', () => {
    setup()
    expect(addButton().textContent).toBe('')
    expect(addButton().getAttribute('title')).toBe('追加')
    expect(addButton().querySelector('svg[data-icon="plus"]')).not.toBeNull()
  })

  it('項目は複数行の欄で、ラベル「項目」「タグ」「期限」が見える', () => {
    setup()
    expect(textInput().tagName).toBe('TEXTAREA')
    expect(tagInput()).toHaveAttribute('type', 'text')
    expect(dueInput()).toHaveAttribute('type', 'date')
    for (const name of ['項目', 'タグ', '期限']) {
      expect(screen.getByText(name)).not.toHaveClass('sr-only')
    }
  })

  it('「追加」で onAdd に項目・タグ・期限が渡り、3つの欄が空になる', async () => {
    const { onAdd, user } = setup()
    await user.type(textInput(), '請求書を送る')
    await user.type(tagInput(), '仕事')
    fireEvent.change(dueInput(), { target: { value: '2026-12-05' } })
    await user.click(addButton())
    expect(onAdd).toHaveBeenCalledWith({
      text: '請求書を送る',
      tag: '仕事',
      due: '2026-12-05',
    })
    expect(textInput()).toHaveValue('')
    expect(tagInput()).toHaveValue('')
    expect(dueInput()).toHaveValue('')
  })

  it('項目の欄の Enter は改行で、追加しない', async () => {
    const { onAdd, user } = setup()
    await user.type(textInput(), '買い物{Enter}牛乳')
    expect(onAdd).not.toHaveBeenCalled()
    expect(textInput()).toHaveValue('買い物\n牛乳')
  })

  it.each([
    ['Ctrl', '{Control>}{Enter}{/Control}'],
    ['⌘', '{Meta>}{Enter}{/Meta}'],
  ])('%s+Enter で追加する', async (_, keys) => {
    const { onAdd, user } = setup()
    await user.type(textInput(), '買い物{Enter}牛乳')
    await user.keyboard(keys)
    expect(onAdd).toHaveBeenCalledWith({
      text: '買い物\n牛乳',
      tag: '',
      due: '',
    })
    expect(textInput()).toHaveValue('')
  })

  it('日本語入力の変換中の Ctrl+Enter では追加しない', async () => {
    const { onAdd, user } = setup()
    await user.type(textInput(), 'かいもの')
    fireEvent.keyDown(textInput(), {
      key: 'Enter',
      ctrlKey: true,
      isComposing: true,
    })
    expect(onAdd).not.toHaveBeenCalled()
  })

  it('タグの欄の Enter で追加する', async () => {
    const { onAdd, user } = setup()
    await user.type(textInput(), 'メールを確認')
    await user.type(tagInput(), '{Enter}')
    expect(onAdd).toHaveBeenCalledWith({
      text: 'メールを確認',
      tag: '',
      due: '',
    })
  })

  it('項目が空または空白・改行のみのときは押せず、Ctrl+Enter でも追加しない', async () => {
    const { onAdd, user } = setup()
    expect(addButton()).toBeDisabled()
    await user.type(textInput(), '  {Enter} ')
    await user.keyboard('{Control>}{Enter}{/Control}')
    expect(addButton()).toBeDisabled()
    expect(onAdd).not.toHaveBeenCalled()
  })

  it('上限のときは押せず、上限の案内を出す', async () => {
    const { onAdd, user } = setup({ itemCount: 100 })
    await user.type(textInput(), '追加したい')
    await user.keyboard('{Control>}{Enter}{/Control}')
    expect(addButton()).toBeDisabled()
    expect(onAdd).not.toHaveBeenCalled()
    expect(screen.getByText('項目は100件までです。')).toHaveAttribute(
      'aria-live',
      'polite',
    )
  })

  it('タグの候補を datalist に並べる', () => {
    setup({ tags: ['あとで', '仕事'] })
    const listId = tagInput().getAttribute('list')
    const datalist = document.getElementById(listId ?? '')
    expect(datalist?.tagName).toBe('DATALIST')
    expect(
      Array.from(datalist?.querySelectorAll('option') ?? []).map(
        (option) => option.value,
      ),
    ).toEqual(['あとで', '仕事'])
  })

  it('「チェック済みを削除」は追加ボタンの後（下）にある', () => {
    setup({ checkedCount: 1 })
    expect(
      addButton().compareDocumentPosition(removeCheckedButton()) &
        Node.DOCUMENT_POSITION_FOLLOWING,
    ).toBeTruthy()
  })

  it('チェック済みが 0 件のときは「チェック済みを削除」を押せない', () => {
    setup({ checkedCount: 0 })
    expect(removeCheckedButton()).toBeDisabled()
  })

  it('「チェック済みを削除」を押すと onRemoveChecked が呼ばれ、追加はしない', async () => {
    const { onAdd, onRemoveChecked, user } = setup({ checkedCount: 2 })
    await user.type(textInput(), 'メールを確認')
    await user.click(removeCheckedButton())
    expect(onRemoveChecked).toHaveBeenCalledTimes(1)
    expect(onAdd).not.toHaveBeenCalled()
    expect(textInput()).toHaveValue('メールを確認')
  })

  it('項目は 500 文字、タグは 20 文字までに制限する', () => {
    setup()
    expect(textInput()).toHaveAttribute('maxLength', '500')
    expect(tagInput()).toHaveAttribute('maxLength', '20')
  })
})
