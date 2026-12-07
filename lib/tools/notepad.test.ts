// @vitest-environment jsdom
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import type { Note } from './notepad'
import {
  DEFAULT_NOTE_TITLE,
  MAX_FILE_NAME_LENGTH,
  MAX_NOTES,
  MAX_TITLE_LENGTH,
  NOTEPAD_KEY,
  createNote,
  deleteNote,
  filterNotes,
  formatUpdatedAt,
  getNoteDisplayTitle,
  getNotePreview,
  loadNotes,
  saveNotes,
  toNoteFileName,
  updateNote,
} from './notepad'

function makeNote(overrides: Partial<Note> = {}): Note {
  return {
    id: 'note-1',
    title: 'タイトル',
    body: '本文',
    updatedAt: 1000,
    ...overrides,
  }
}

beforeEach(() => {
  localStorage.clear()
})

afterEach(() => {
  vi.restoreAllMocks()
})

describe('createNote', () => {
  it('空のメモを一覧の先頭に追加する', () => {
    const existing = [makeNote({ id: 'old', title: '既存' })]
    const result = createNote(existing, 2000)
    expect(result.ok).toBe(true)
    if (!result.ok) return
    expect(result.notes).toHaveLength(2)
    expect(result.notes[0]).toEqual(result.created)
    expect(result.created.id).not.toBe('')
    expect(result.created.title).toBe('')
    expect(result.created.body).toBe('')
    expect(result.created.updatedAt).toBe(2000)
  })

  it('上限の30件に達しているときは full で拒否する', () => {
    const fullList = Array.from({ length: MAX_NOTES }, (_, i) =>
      makeNote({ id: `id-${i}` }),
    )
    expect(createNote(fullList, 2000)).toEqual({ ok: false, reason: 'full' })
  })
})

describe('updateNote', () => {
  it('タイトルと本文を更新して一覧の先頭へ移す', () => {
    const first = makeNote({ id: '1', title: '最初', updatedAt: 2000 })
    const second = makeNote({ id: '2', title: '二番目', updatedAt: 1000 })
    const updated = updateNote(
      [first, second],
      '2',
      { title: '議事録', body: '決定事項' },
      3000,
    )
    expect(updated.map((n) => n.id)).toEqual(['2', '1'])
    expect(updated[0]).toEqual({
      id: '2',
      title: '議事録',
      body: '決定事項',
      updatedAt: 3000,
    })
  })

  it('タイトルが50文字を超える場合は先頭50文字に制限する', () => {
    const note = makeNote({ id: '1', title: '' })
    const longTitle = 'あ'.repeat(MAX_TITLE_LENGTH + 10)
    const updated = updateNote([note], '1', { title: longTitle }, 2000)
    expect(updated[0].title).toBe('あ'.repeat(MAX_TITLE_LENGTH))
  })

  it('存在しない ID のときは元の配列をそのまま返す', () => {
    const notes = [makeNote({ id: '1' })]
    expect(updateNote(notes, 'missing', { title: '変更' }, 2000)).toBe(notes)
  })
})

describe('deleteNote', () => {
  it('指定した ID のメモを削除する', () => {
    const notes = [makeNote({ id: '1' }), makeNote({ id: '2' })]
    expect(deleteNote(notes, '1').map((n) => n.id)).toEqual(['2'])
  })
})

describe('filterNotes', () => {
  const notes = [
    makeNote({ id: '1', title: '議事録', body: '次回の予定' }),
    makeNote({ id: '2', title: '買い物メモ', body: 'API Key の管理' }),
  ]

  it('タイトルと本文の部分一致で絞り込み、英字の大小文字を区別しない', () => {
    expect(filterNotes(notes, '議事').map((n) => n.id)).toEqual(['1'])
    expect(filterNotes(notes, 'api').map((n) => n.id)).toEqual(['2'])
  })

  it('前後の空白を除いて検索し、空白だけのときは全件返す', () => {
    expect(filterNotes(notes, '  議事  ').map((n) => n.id)).toEqual(['1'])
    expect(filterNotes(notes, '   \t ').map((n) => n.id)).toEqual(['1', '2'])
  })

  it('一致するメモがないときは空配列を返す', () => {
    expect(filterNotes(notes, '該当なし')).toEqual([])
  })
})

describe('表示とファイル名整形', () => {
  it('タイトルが空または空白だけのときは無題のメモを返す', () => {
    expect(getNoteDisplayTitle({ title: '' })).toBe(DEFAULT_NOTE_TITLE)
    expect(getNoteDisplayTitle({ title: '   ' })).toBe(DEFAULT_NOTE_TITLE)
    expect(getNoteDisplayTitle({ title: '会議メモ' })).toBe('会議メモ')
  })

  it('本文の最初の空でない行を冒頭として返し、空なら空文字列を返す', () => {
    expect(getNotePreview({ body: '\n  \n最初の行\n次の行' })).toBe('最初の行')
    expect(getNotePreview({ body: '  \n  ' })).toBe('')
  })

  it('更新日時を YYYY/MM/DD HH:MM 形式で整形する', () => {
    const timestamp = new Date(2026, 11, 7, 9, 5).getTime()
    expect(formatUpdatedAt(timestamp)).toBe('2026/12/07 09:05')
  })

  it('禁止文字・末尾ピリオドを除き、50文字で切って .txt を付ける', () => {
    expect(toNoteFileName('会議メモ 12/07')).toBe('会議メモ 1207.txt')
    expect(toNoteFileName('  メモ... ')).toBe('メモ.txt')
    const longTitle = 'a'.repeat(MAX_FILE_NAME_LENGTH + 20)
    expect(toNoteFileName(longTitle)).toBe(
      `${'a'.repeat(MAX_FILE_NAME_LENGTH)}.txt`,
    )
  })

  it('タイトルが空または使える文字が残らないときは memo.txt にする', () => {
    expect(toNoteFileName('')).toBe('memo.txt')
    expect(toNoteFileName(' ??? / : ')).toBe('memo.txt')
  })
})

describe('localStorage への保存と読み込み', () => {
  it('保存したメモを更新日時の新しい順で復元する', () => {
    const older = makeNote({ id: 'old', updatedAt: 1000 })
    const newer = makeNote({ id: 'new', updatedAt: 2000 })
    expect(saveNotes([older, newer])).toBe(true)
    expect(loadNotes().map((n) => n.id)).toEqual(['new', 'old'])
  })

  it.each([
    ['壊れた JSON', '{not json'],
    ['配列ではない値', JSON.stringify({ id: '1' })],
    [
      'ID が重複している配列',
      JSON.stringify([makeNote({ id: 'dup' }), makeNote({ id: 'dup' })]),
    ],
    [
      '上限30件を超える配列',
      JSON.stringify(
        Array.from({ length: MAX_NOTES + 1 }, (_, i) =>
          makeNote({ id: `id-${i}` }),
        ),
      ),
    ],
    [
      'タイトルが50文字を超えるメモを含む配列',
      JSON.stringify([
        makeNote({ id: '1', title: 'あ'.repeat(MAX_TITLE_LENGTH + 1) }),
      ]),
    ],
    [
      'updatedAt が不正なメモを含む配列',
      JSON.stringify([
        { id: '1', title: 't', body: 'b', updatedAt: 'invalid' },
      ]),
    ],
  ])('%s は空配列として扱う', (_, raw) => {
    localStorage.setItem(NOTEPAD_KEY, raw)
    expect(loadNotes()).toEqual([])
  })

  it('updatedAt が null（NaN 相当の非有限数）になった JSON でも空配列として扱う', () => {
    localStorage.setItem(
      NOTEPAD_KEY,
      JSON.stringify([{ id: '1', title: 't', body: 'b', updatedAt: null }]),
    )
    expect(loadNotes()).toEqual([])
  })

  it('localStorage が例外を投げても読み込みは空配列・保存は false になる', () => {
    vi.spyOn(Storage.prototype, 'getItem').mockImplementation(() => {
      throw new Error('denied')
    })
    vi.spyOn(Storage.prototype, 'setItem').mockImplementation(() => {
      throw new Error('denied')
    })
    expect(loadNotes()).toEqual([])
    expect(saveNotes([makeNote()])).toBe(false)
  })
})
