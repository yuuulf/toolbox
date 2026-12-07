// @vitest-environment jsdom
import { act, fireEvent, render, screen, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { AUTOSAVE_DELAY_MS } from '@/hooks/use-auto-save'
import type { Note } from '@/lib/tools/notepad'
import { NOTEPAD_KEY } from '@/lib/tools/notepad'
import { Notepad } from './notepad'

function seedNotes(notes: Note[]) {
  localStorage.setItem(NOTEPAD_KEY, JSON.stringify(notes))
}

function makeNote(overrides: Partial<Note> = {}): Note {
  return {
    id: 'note-1',
    title: '議事録',
    body: '決定事項',
    updatedAt: 1000,
    ...overrides,
  }
}

beforeEach(() => {
  localStorage.clear()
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

describe('Notepad', () => {
  it('初期状態で保存がなければ空状態を表示し、保存ボタンはない', () => {
    render(<Notepad />)
    expect(screen.getByText('メモはまだありません。')).toBeTruthy()
    expect(screen.getByText('新しいメモを作成してください。')).toBeTruthy()
    expect(screen.queryByLabelText('タイトル')).toBeNull()
    expect(screen.queryByRole('button', { name: '保存' })).toBeNull()
  })

  it('新しいメモを作成すると一覧の先頭に追加して選択し、タイトル欄へフォーカスが移る', async () => {
    const user = userEvent.setup()
    render(<Notepad />)

    await user.click(screen.getByRole('button', { name: '新しいメモを作成' }))
    const titleInput = screen.getByLabelText('タイトル')
    expect(document.activeElement).toBe(titleInput)
    const list = screen.getByRole('list')
    expect(
      within(list)
        .getByRole('button', { name: /無題のメモ/ })
        .getAttribute('aria-current'),
    ).toBe('true')
  })

  it('2番目のメモを編集すると一覧の先頭へ移動する', async () => {
    seedNotes([
      makeNote({ id: '1', title: '最新メモ', updatedAt: 2000 }),
      makeNote({ id: '2', title: '古いメモ', body: '旧本文', updatedAt: 1000 }),
    ])
    const user = userEvent.setup()
    render(<Notepad />)

    await user.click(screen.getByRole('button', { name: /古いメモ/ }))
    fireEvent.change(screen.getByLabelText('タイトル'), {
      target: { value: '更新後メモ' },
    })

    const listItems = screen.getAllByRole('listitem')
    expect(listItems[0].textContent).toContain('更新後メモ')
    expect(listItems[1].textContent).toContain('最新メモ')
  })

  it('検索で一覧を絞り込みつつ選択中の編集エリアは維持し、検索中の新規作成で検索語をクリアする', async () => {
    seedNotes([
      makeNote({ id: '1', title: 'メモA', body: '内容A', updatedAt: 2000 }),
      makeNote({ id: '2', title: 'メモB', body: '内容B', updatedAt: 1000 }),
    ])
    const user = userEvent.setup()
    render(<Notepad />)

    const searchInput = screen.getByLabelText('メモを検索') as HTMLInputElement
    await user.type(searchInput, 'メモB')

    const list = screen.getByRole('list')
    expect(within(list).queryByRole('button', { name: /メモA/ })).toBeNull()
    expect(within(list).getByRole('button', { name: /メモB/ })).toBeTruthy()
    // 編集エリアには直前に選択されていたメモAが残る
    expect((screen.getByLabelText('タイトル') as HTMLInputElement).value).toBe(
      'メモA',
    )

    await user.click(screen.getByRole('button', { name: '新しいメモを作成' }))
    expect(searchInput.value).toBe('')
    const updatedList = screen.getByRole('list')
    expect(
      within(updatedList).getByRole('button', { name: /メモA/ }),
    ).toBeTruthy()
    expect(
      within(updatedList).getByRole('button', { name: /無題のメモ/ }),
    ).toBeTruthy()
  })

  it('削除確認ダイアログでキャンセル・Esc なら残り、削除するで削除して次を選ぶ（最後は空状態）', async () => {
    seedNotes([
      makeNote({ id: '1', title: 'メモ1', updatedAt: 2000 }),
      makeNote({ id: '2', title: 'メモ2', updatedAt: 1000 }),
    ])
    const user = userEvent.setup()
    render(<Notepad />)

    await user.click(screen.getByRole('button', { name: '「メモ1」を削除' }))
    expect(screen.getByRole('dialog', { name: 'メモを削除' })).toBeTruthy()
    await user.click(screen.getByRole('button', { name: 'キャンセル' }))
    expect(screen.queryByRole('dialog')).toBeNull()
    expect(
      within(screen.getByRole('list')).getByRole('button', { name: /メモ1/ }),
    ).toBeTruthy()

    await user.click(screen.getByRole('button', { name: '「メモ1」を削除' }))
    const dialog = screen.getByRole('dialog') as HTMLDialogElement
    act(() => dialog.close())
    expect(
      within(screen.getByRole('list')).getByRole('button', { name: /メモ1/ }),
    ).toBeTruthy()

    await user.click(screen.getByRole('button', { name: '「メモ1」を削除' }))
    await user.click(screen.getByRole('button', { name: '削除する' }))
    expect(
      within(screen.getByRole('list')).queryByRole('button', { name: /メモ1/ }),
    ).toBeNull()
    expect((screen.getByLabelText('タイトル') as HTMLInputElement).value).toBe(
      'メモ2',
    )

    await user.click(screen.getByRole('button', { name: '「メモ2」を削除' }))
    await user.click(screen.getByRole('button', { name: '削除する' }))
    expect(screen.getByText('メモはまだありません。')).toBeTruthy()
    expect(screen.getByText('新しいメモを作成してください。')).toBeTruthy()
  })

  describe('ダウンロード', () => {
    function stubDownload() {
      const blobs: Blob[] = []
      const createObjectURL = vi.fn((blob: Blob) => {
        blobs.push(blob)
        return 'blob:test'
      })
      const revokeObjectURL = vi.fn()
      Object.assign(URL, { createObjectURL, revokeObjectURL })
      const links: HTMLAnchorElement[] = []
      vi.spyOn(HTMLAnchorElement.prototype, 'click').mockImplementation(
        function (this: HTMLAnchorElement) {
          links.push(this)
        },
      )
      return { blobs, links, revokeObjectURL }
    }

    afterEach(() => {
      vi.unstubAllGlobals()
      const url: Partial<
        Pick<typeof URL, 'createObjectURL' | 'revokeObjectURL'>
      > = URL
      delete url.createObjectURL
      delete url.revokeObjectURL
    })

    it('タイトルからファイル名を付けて送信せずに .txt をダウンロードする', async () => {
      seedNotes([
        makeNote({ id: '1', title: '会議メモ 12/07', body: '決定事項' }),
      ])
      const { blobs, links, revokeObjectURL } = stubDownload()
      const fetchSpy = vi.fn()
      vi.stubGlobal('fetch', fetchSpy)
      const user = userEvent.setup()
      render(<Notepad />)

      await user.click(
        screen.getByRole('button', { name: 'テキストをダウンロード' }),
      )

      expect(links).toHaveLength(1)
      expect(links[0].download).toBe('会議メモ 1207.txt')
      expect(blobs[0].type).toBe('text/plain;charset=utf-8')
      expect(await blobs[0].text()).toBe('決定事項')
      expect(revokeObjectURL).toHaveBeenCalledWith('blob:test')
      expect(fetchSpy).not.toHaveBeenCalled()
    })

    it('無題のメモでは memo.txt になり、キーボード操作でもダウンロードできる', async () => {
      seedNotes([makeNote({ id: '1', title: '', body: '本文のみ' })])
      const { links } = stubDownload()
      const user = userEvent.setup()
      render(<Notepad />)

      const downloadButton = screen.getByRole('button', {
        name: 'テキストをダウンロード',
      })
      downloadButton.focus()
      await user.keyboard('{Enter}')
      expect(links[0].download).toBe('memo.txt')
    })
  })

  describe('自動保存と復元', () => {
    beforeEach(() => {
      vi.useFakeTimers()
    })

    afterEach(() => {
      vi.useRealTimers()
    })

    const saved = () => {
      const raw = localStorage.getItem(NOTEPAD_KEY)
      return raw === null ? null : (JSON.parse(raw) as Note[])
    }

    it('編集後約0.5秒で保存され、再マウントで復元される', () => {
      const { unmount } = render(<Notepad />)
      fireEvent.click(screen.getByRole('button', { name: '新しいメモを作成' }))
      fireEvent.change(screen.getByLabelText('タイトル'), {
        target: { value: '自動保存タイトル' },
      })
      fireEvent.change(screen.getByLabelText('本文'), {
        target: { value: '自動保存本文' },
      })

      act(() => vi.advanceTimersByTime(AUTOSAVE_DELAY_MS - 1))
      expect(saved()).toBeNull()

      act(() => vi.advanceTimersByTime(1))
      expect(saved()?.[0].title).toBe('自動保存タイトル')
      expect(saved()?.[0].body).toBe('自動保存本文')

      unmount()
      render(<Notepad />)
      expect(
        (screen.getByLabelText('タイトル') as HTMLInputElement).value,
      ).toBe('自動保存タイトル')
      expect((screen.getByLabelText('本文') as HTMLTextAreaElement).value).toBe(
        '自動保存本文',
      )
    })

    it('待ち時間の途中でアンマウントされると即時に保存される', () => {
      const { unmount } = render(<Notepad />)
      fireEvent.click(screen.getByRole('button', { name: '新しいメモを作成' }))
      fireEvent.change(screen.getByLabelText('本文'), {
        target: { value: '離脱前メモ' },
      })
      expect(saved()).toBeNull()

      unmount()
      expect(saved()?.[0].body).toBe('離脱前メモ')
    })

    it('保存に失敗すると警告を表示し、次に成功すると消える', () => {
      const setItem = vi
        .spyOn(Storage.prototype, 'setItem')
        .mockImplementation(() => {
          throw new Error('quota exceeded')
        })
      render(<Notepad />)
      fireEvent.click(screen.getByRole('button', { name: '新しいメモを作成' }))
      act(() => vi.advanceTimersByTime(AUTOSAVE_DELAY_MS))

      const message = screen.getByText(
        '自動保存できません。再読み込みすると入力が消えます。',
      )
      expect(message.getAttribute('aria-live')).toBe('polite')

      setItem.mockRestore()
      fireEvent.change(screen.getByLabelText('本文'), {
        target: { value: '保存できる' },
      })
      act(() => vi.advanceTimersByTime(AUTOSAVE_DELAY_MS))
      expect(
        screen.queryByText(
          '自動保存できません。再読み込みすると入力が消えます。',
        ),
      ).toBeNull()
    })

    it('壊れた JSON が保存されていても0件として安全に起動する', () => {
      localStorage.setItem(NOTEPAD_KEY, '{broken')
      render(<Notepad />)
      expect(screen.getByText('メモはまだありません。')).toBeTruthy()
    })
  })
})
