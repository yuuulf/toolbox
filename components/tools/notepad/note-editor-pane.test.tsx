// @vitest-environment jsdom
import { createRef } from 'react'
import { fireEvent, render, screen } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { afterEach, describe, expect, it, vi } from 'vitest'
import type { Note } from '@/lib/tools/notepad'
import { NoteEditorPane } from './note-editor-pane'

afterEach(() => {
  vi.restoreAllMocks()
})

function makeNote(overrides: Partial<Note> = {}): Note {
  return {
    id: '1',
    title: '議事録',
    body: '決定事項',
    updatedAt: 1000,
    ...overrides,
  }
}

describe('NoteEditorPane', () => {
  it('未選択時は案内だけを表示し、タイトル・本文の入力欄を出さない', () => {
    render(
      <NoteEditorPane
        note={null}
        ready={true}
        saveFailed={false}
        titleInputRef={createRef()}
        onChangeTitle={vi.fn()}
        onChangeBody={vi.fn()}
        onDownload={vi.fn()}
        onRequestDelete={vi.fn()}
      />,
    )
    expect(screen.getByText('新しいメモを作成してください。')).toBeTruthy()
    expect(screen.queryByLabelText('タイトル')).toBeNull()
    expect(screen.queryByLabelText('本文')).toBeNull()
  })

  it('書記素クラスタ単位の文字数と行数を表示し、入力イベントを伝える', () => {
    const onChangeTitle = vi.fn()
    const onChangeBody = vi.fn()
    render(
      <NoteEditorPane
        note={makeNote({ body: '👨‍👩‍👧‍👦\nメモ' })}
        ready={true}
        saveFailed={false}
        titleInputRef={createRef()}
        onChangeTitle={onChangeTitle}
        onChangeBody={onChangeBody}
        onDownload={vi.fn()}
        onRequestDelete={vi.fn()}
      />,
    )
    expect(screen.getByText('4文字・2行')).toBeTruthy()

    fireEvent.change(screen.getByLabelText('タイトル'), {
      target: { value: '新タイトル' },
    })
    fireEvent.change(screen.getByLabelText('本文'), {
      target: { value: '新本文' },
    })
    expect(onChangeTitle).toHaveBeenCalledWith('新タイトル')
    expect(onChangeBody).toHaveBeenCalledWith('新本文')
  })

  it('本文が空のときは 0文字・0行 を表示し、コピーとダウンロードが無効になる', () => {
    render(
      <NoteEditorPane
        note={makeNote({ title: '', body: '' })}
        ready={true}
        saveFailed={false}
        titleInputRef={createRef()}
        onChangeTitle={vi.fn()}
        onChangeBody={vi.fn()}
        onDownload={vi.fn()}
        onRequestDelete={vi.fn()}
      />,
    )
    expect(screen.getByText('0文字・0行')).toBeTruthy()
    expect(
      (
        screen.getByRole('button', {
          name: '本文をコピー',
        }) as HTMLButtonElement
      ).disabled,
    ).toBe(true)
    expect(
      (
        screen.getByRole('button', {
          name: 'テキストをダウンロード',
        }) as HTMLButtonElement
      ).disabled,
    ).toBe(true)
    expect(
      screen.getByRole('button', { name: '「無題のメモ」を削除' }),
    ).toBeTruthy()
  })

  it('コピー・ダウンロード・削除の各操作を呼び出せる', async () => {
    const user = userEvent.setup()
    const onDownload = vi.fn()
    const onRequestDelete = vi.fn()
    const writeText = vi.spyOn(navigator.clipboard, 'writeText')

    render(
      <NoteEditorPane
        note={makeNote({ title: '会議メモ', body: '下書き' })}
        ready={true}
        saveFailed={false}
        titleInputRef={createRef()}
        onChangeTitle={vi.fn()}
        onChangeBody={vi.fn()}
        onDownload={onDownload}
        onRequestDelete={onRequestDelete}
      />,
    )

    await user.click(screen.getByRole('button', { name: '本文をコピー' }))
    expect(writeText).toHaveBeenCalledWith('下書き')

    await user.click(
      screen.getByRole('button', { name: 'テキストをダウンロード' }),
    )
    expect(onDownload).toHaveBeenCalledTimes(1)

    await user.click(screen.getByRole('button', { name: '「会議メモ」を削除' }))
    expect(onRequestDelete).toHaveBeenCalledTimes(1)
  })

  it('自動保存失敗時は aria-live="polite" の領域に警告を表示する', () => {
    render(
      <NoteEditorPane
        note={makeNote()}
        ready={true}
        saveFailed={true}
        titleInputRef={createRef()}
        onChangeTitle={vi.fn()}
        onChangeBody={vi.fn()}
        onDownload={vi.fn()}
        onRequestDelete={vi.fn()}
      />,
    )
    const message = screen.getByText(
      '自動保存できません。再読み込みすると入力が消えます。',
    )
    expect(message.getAttribute('aria-live')).toBe('polite')
  })
})
