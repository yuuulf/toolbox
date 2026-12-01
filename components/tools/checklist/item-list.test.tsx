// @vitest-environment jsdom
import { render, screen } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { describe, expect, it, vi } from 'vitest'
import type { ChecklistItem } from '@/lib/tools/checklist'
import { ItemList } from './item-list'

const ITEMS: ChecklistItem[] = [
  { id: 'a', text: '週報を書く', checked: false },
  { id: 'b', text: '振り返り', checked: true },
]

function setup(items = ITEMS) {
  const onToggle = vi.fn()
  const onRemove = vi.fn()
  render(<ItemList items={items} onToggle={onToggle} onRemove={onRemove} />)
  return { onToggle, onRemove, user: userEvent.setup() }
}

describe('ItemList', () => {
  it('項目のテキストをラベルにしたチェックボックスで状態を表示する', () => {
    setup()
    expect(
      screen.getByRole('checkbox', { name: '週報を書く' }),
    ).not.toBeChecked()
    expect(screen.getByRole('checkbox', { name: '振り返り' })).toBeChecked()
  })

  it('チェックボックスを押すと onToggle に ID が渡る', async () => {
    const { onToggle, user } = setup()
    await user.click(screen.getByRole('checkbox', { name: '週報を書く' }))
    expect(onToggle).toHaveBeenCalledWith('a')
  })

  it('「<項目> を削除」で onRemove に ID が渡る', async () => {
    const { onRemove, user } = setup()
    await user.click(screen.getByRole('button', { name: '振り返り を削除' }))
    expect(onRemove).toHaveBeenCalledWith('b')
  })

  it('キーボードだけでチェックと削除ができる', async () => {
    const { onToggle, onRemove, user } = setup([ITEMS[0]])
    await user.tab()
    expect(screen.getByRole('checkbox', { name: '週報を書く' })).toHaveFocus()
    await user.keyboard(' ')
    expect(onToggle).toHaveBeenCalledWith('a')
    await user.tab()
    await user.keyboard('{Enter}')
    expect(onRemove).toHaveBeenCalledWith('a')
  })

  it('タグと期限を表示する', () => {
    setup([
      {
        id: 'a',
        text: '請求書を送る',
        checked: false,
        tag: '仕事',
        due: '2026-12-05',
      },
    ])
    const item = screen.getByRole('listitem')
    expect(item).toHaveTextContent('請求書を送る')
    expect(screen.getByText('仕事')).toBeInTheDocument()
    expect(screen.getByText('期限 2026/12/5（土）')).toBeInTheDocument()
  })

  it('タグも期限もない項目には本文だけを表示する', () => {
    setup([ITEMS[0]])
    expect(screen.getByRole('listitem')).toHaveTextContent(/^週報を書く$/)
    expect(screen.queryByText(/期限/)).not.toBeInTheDocument()
  })

  it('複数行の本文は改行を保って表示し、削除ボタンの名前は1行目を使う', () => {
    setup([{ id: 'a', text: '買い物\n牛乳', checked: false }])
    // 既定の比較は空白を詰めるため、改行を含む文字をそのまま比べる
    const text = screen.getByText('買い物\n牛乳', { normalizer: (t) => t })
    expect(text).toHaveClass('whitespace-pre-wrap')
    expect(
      screen.getByRole('button', { name: '買い物 を削除' }),
    ).toBeInTheDocument()
  })

  it('1つのリストに、渡された順（＝Tab で移動する順）で項目を並べる', () => {
    setup([
      { id: 'a', text: 'A', checked: false },
      { id: 'b', text: 'B', checked: false },
      { id: 'c', text: 'C', checked: false },
    ])
    expect(screen.getAllByRole('list')).toHaveLength(1)
    expect(
      screen
        .getAllByRole('checkbox')
        .map((box) => box.closest('label')?.textContent),
    ).toEqual(['A', 'B', 'C'])
  })

  it('項目がないときは、まだないことを表示する', () => {
    setup([])
    expect(screen.queryByRole('list')).not.toBeInTheDocument()
    expect(screen.getByText('項目はまだありません。')).toBeInTheDocument()
  })
})
