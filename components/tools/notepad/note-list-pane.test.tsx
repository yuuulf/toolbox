// @vitest-environment jsdom
import { render, screen } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { describe, expect, it, vi } from 'vitest'
import type { Note } from '@/lib/tools/notepad'
import { MAX_NOTES } from '@/lib/tools/notepad'
import { NoteListPane } from './note-list-pane'

function makeNote(overrides: Partial<Note> = {}): Note {
  return {
    id: '1',
    title: '議事録',
    body: '決定事項',
    updatedAt: new Date(2026, 11, 7, 10, 0).getTime(),
    ...overrides,
  }
}

describe('NoteListPane', () => {
  it('メモが0件のときは案内を表示し、検索入力と新規作成ボタンが使える', async () => {
    const user = userEvent.setup()
    const onQueryChange = vi.fn()
    const onCreate = vi.fn()
    render(
      <NoteListPane
        notes={[]}
        totalCount={0}
        selectedId={null}
        query=""
        ready={true}
        onQueryChange={onQueryChange}
        onSelect={vi.fn()}
        onCreate={onCreate}
      />,
    )

    expect(screen.getByText('メモはまだありません。')).toBeTruthy()
    await user.type(screen.getByLabelText('メモを検索'), '議事')
    expect(onQueryChange).toHaveBeenCalled()

    await user.click(screen.getByRole('button', { name: '新しいメモを作成' }))
    expect(onCreate).toHaveBeenCalledTimes(1)
  })

  it('絞り込み結果が0件のときは一致なしを表示する', () => {
    render(
      <NoteListPane
        notes={[]}
        totalCount={2}
        selectedId="1"
        query="該当なし"
        ready={true}
        onQueryChange={vi.fn()}
        onSelect={vi.fn()}
        onCreate={vi.fn()}
      />,
    )
    expect(screen.getByText('一致するメモはありません。')).toBeTruthy()
  })

  it('30件上限時は新規作成ボタンが無効になり上限メッセージを表示する', () => {
    const notes = Array.from({ length: MAX_NOTES }, (_, i) =>
      makeNote({ id: `${i}`, title: `メモ ${i}` }),
    )
    render(
      <NoteListPane
        notes={notes}
        totalCount={MAX_NOTES}
        selectedId="0"
        query=""
        ready={true}
        onQueryChange={vi.fn()}
        onSelect={vi.fn()}
        onCreate={vi.fn()}
      />,
    )
    const createButton = screen.getByRole('button', {
      name: '新しいメモを作成',
    }) as HTMLButtonElement
    expect(createButton.disabled).toBe(true)
    expect(
      screen.getByText(`メモは ${MAX_NOTES} 件まで作成できます。`),
    ).toBeTruthy()
  })

  it('選択中の項目に aria-current="true" が付き、クリックで切り替えられる。タイトル空は無題のメモになる', async () => {
    const user = userEvent.setup()
    const onSelect = vi.fn()
    const notes = [
      makeNote({ id: '1', title: '議事録', body: '決定事項' }),
      makeNote({ id: '2', title: '', body: '買い物リスト' }),
    ]
    render(
      <NoteListPane
        notes={notes}
        totalCount={2}
        selectedId="1"
        query=""
        ready={true}
        onQueryChange={vi.fn()}
        onSelect={onSelect}
        onCreate={vi.fn()}
      />,
    )

    const first = screen.getByRole('button', { name: /議事録/ })
    const second = screen.getByRole('button', { name: /無題のメモ/ })
    expect(first.getAttribute('aria-current')).toBe('true')
    expect(second.getAttribute('aria-current')).toBeNull()

    await user.click(second)
    expect(onSelect).toHaveBeenCalledWith('2')
  })
})
