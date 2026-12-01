// @vitest-environment jsdom
import { fireEvent, render, screen, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'

const KEY = 'toolbox:checklist:data'
const SORT_KEY = 'toolbox:checklist:sort'

// ストアはモジュール内に状態を持つため、テストごとに読み込み直して初期化する
async function setup() {
  vi.resetModules()
  const { Checklist } = await import('./checklist')
  const user = userEvent.setup()
  const view = render(<Checklist />)
  return { user, view }
}

type User = Awaited<ReturnType<typeof setup>>['user']

async function addItem(
  user: User,
  { text, tag = '', due = '' }: { text: string; tag?: string; due?: string },
) {
  await user.type(screen.getByLabelText('項目'), text)
  if (tag !== '') await user.type(screen.getByLabelText('タグ'), tag)
  if (due !== '') {
    fireEvent.change(screen.getByLabelText('期限'), { target: { value: due } })
  }
  await user.click(screen.getByRole('button', { name: '追加' }))
}

/** 一覧の項目の本文（1行目）を表示順に返す */
function shownTexts() {
  return within(screen.getByRole('list'))
    .getAllByRole('button', { name: / を削除$/ })
    .map((button) => button.getAttribute('aria-label')?.replace(/ を削除$/, ''))
}

function stored() {
  return JSON.parse(localStorage.getItem(KEY) ?? 'null')
}

beforeEach(() => {
  localStorage.clear()
})

afterEach(() => {
  vi.restoreAllMocks()
})

describe('Checklist', () => {
  it('リストは1つだけで、「一時」「月次」「週次」「日次」の見出しを出さない', async () => {
    await setup()
    expect(screen.queryAllByRole('heading')).toHaveLength(0)
    for (const name of ['一時', '月次', '週次', '日次']) {
      expect(screen.queryByText(name)).not.toBeInTheDocument()
    }
    expect(screen.getByText('項目はまだありません。')).toBeInTheDocument()
  })

  it('入力欄は項目の一覧より上にある', async () => {
    const { user } = await setup()
    await addItem(user, { text: 'メールを確認' })
    const input = screen.getByLabelText('項目')
    const list = screen.getByRole('list')
    expect(
      input.compareDocumentPosition(list) & Node.DOCUMENT_POSITION_FOLLOWING,
    ).toBeTruthy()
  })

  it('タグと期限を付けて追加し、チェックすると完了数が変わる', async () => {
    const { user } = await setup()
    await addItem(user, {
      text: '請求書を送る',
      tag: '仕事',
      due: '2026-12-05',
    })
    await addItem(user, { text: 'メールを確認' })
    await addItem(user, { text: '牛乳を買う' })
    expect(screen.getByText('仕事')).toBeInTheDocument()
    expect(screen.getByText('期限 2026/12/5（土）')).toBeInTheDocument()
    expect(screen.getByText('0/3')).toBeInTheDocument()

    await user.click(screen.getByRole('checkbox', { name: 'メールを確認' }))
    expect(screen.getByText('1/3')).toBeInTheDocument()
    expect(screen.getByText('3件中1件完了')).toBeInTheDocument()
  })

  it('チェック済みを削除すると、チェックしていない項目だけが残る', async () => {
    const { user } = await setup()
    const removeChecked = () =>
      screen.getByRole('button', { name: 'チェック済みを削除' })
    for (const text of ['A', 'B', 'C']) await addItem(user, { text })
    expect(removeChecked()).toBeDisabled()

    await user.click(screen.getByRole('checkbox', { name: 'A' }))
    await user.click(screen.getByRole('checkbox', { name: 'C' }))
    await user.click(removeChecked())
    expect(shownTexts()).toEqual(['B'])
    expect(removeChecked()).toBeDisabled()
  })

  it('「チェック済みを削除」は並び替えと完了数の後、一覧の前にあり、押しても入力中の項目は残る', async () => {
    const { user } = await setup()
    await addItem(user, { text: 'A' })
    await user.click(screen.getByRole('checkbox', { name: 'A' }))
    const button = screen.getByRole('button', { name: 'チェック済みを削除' })
    const follows = (a: Node, b: Node) =>
      Boolean(a.compareDocumentPosition(b) & Node.DOCUMENT_POSITION_FOLLOWING)
    expect(follows(screen.getByLabelText('並び替え'), button)).toBe(true)
    expect(follows(screen.getByText('1/1'), button)).toBe(true)
    expect(follows(button, screen.getByRole('list'))).toBe(true)

    await user.type(screen.getByLabelText('項目'), '書きかけ')
    await user.click(button)
    expect(screen.getByText('項目はまだありません。')).toBeInTheDocument()
    expect(screen.getByLabelText('項目')).toHaveValue('書きかけ')
  })

  it('項目を個別に削除する', async () => {
    const { user } = await setup()
    await addItem(user, { text: '請求書を送る' })
    await addItem(user, { text: 'メールを確認' })
    await user.click(
      screen.getByRole('button', { name: '請求書を送る を削除' }),
    )
    expect(shownTexts()).toEqual(['メールを確認'])
  })

  it('期限順・タグ順・追加順で並び替える', async () => {
    const { user } = await setup()
    await addItem(user, { text: 'A', tag: '買い物', due: '2026-12-10' })
    await addItem(user, { text: 'B' })
    await addItem(user, { text: 'C', tag: '仕事', due: '2026-12-03' })
    await addItem(user, { text: 'D', tag: '買い物' })
    const sort = screen.getByLabelText('並び替え')
    expect(sort).toHaveValue('added')

    await user.selectOptions(sort, '期限順')
    expect(shownTexts()).toEqual(['C', 'A', 'B', 'D'])

    await user.selectOptions(sort, 'タグ順')
    expect(shownTexts()).toEqual(['C', 'A', 'D', 'B'])

    await user.selectOptions(sort, '追加順')
    expect(shownTexts()).toEqual(['A', 'B', 'C', 'D'])
    // 並び替えは表示だけを変え、保存順は追加順のまま
    expect(stored().items.map((item: { text: string }) => item.text)).toEqual([
      'A',
      'B',
      'C',
      'D',
    ])
  })

  it('タグの候補にすでにある項目のタグが並ぶ', async () => {
    const { user } = await setup()
    await addItem(user, { text: 'A', tag: '仕事' })
    const listId = screen.getByLabelText('タグ').getAttribute('list') ?? ''
    expect(
      document.getElementById(listId)?.querySelector('option'),
    ).toHaveValue('仕事')
  })

  it('再読み込みすると項目・チェック・並び順が復元される', async () => {
    const first = await setup()
    await addItem(first.user, {
      text: '請求書を送る',
      tag: '仕事',
      due: '2026-12-05',
    })
    await first.user.click(
      screen.getByRole('checkbox', { name: /請求書を送る/ }),
    )
    await first.user.selectOptions(screen.getByLabelText('並び替え'), '期限順')
    first.view.unmount()

    await setup()
    expect(screen.getByRole('checkbox', { name: /請求書を送る/ })).toBeChecked()
    expect(screen.getByText('仕事')).toBeInTheDocument()
    expect(screen.getByText('期限 2026/12/5（土）')).toBeInTheDocument()
    expect(screen.getByLabelText('並び替え')).toHaveValue('due')
    expect(localStorage.getItem(SORT_KEY)).toBe('"due"')
  })

  it('以前の形式の保存値から一時の項目を引き継ぎ、月次・週次・日次の項目は出さない', async () => {
    localStorage.setItem(
      KEY,
      JSON.stringify({
        monthly: { items: [], checks: {} },
        weekly: { items: [], checks: {} },
        daily: {
          items: [{ id: 'd', text: 'メールを確認' }],
          checks: { '2026-11-18': ['d'] },
        },
        temporary: {
          items: [{ id: 't', text: '牛乳を買う', checked: true }],
        },
      }),
    )
    const { user } = await setup()
    expect(screen.getByRole('checkbox', { name: '牛乳を買う' })).toBeChecked()
    expect(screen.queryByText('メールを確認')).not.toBeInTheDocument()

    // 次に保存したときに新しい形で上書きされる
    await addItem(user, { text: '電話する' })
    expect(stored()).toEqual({
      items: [
        { id: 't', text: '牛乳を買う', checked: true },
        expect.objectContaining({ text: '電話する', checked: false }),
      ],
    })
  })

  it('保存値が壊れていても、項目のない状態・追加順で表示する', async () => {
    localStorage.setItem(KEY, '{broken')
    localStorage.setItem(SORT_KEY, '"name"')
    await setup()
    expect(screen.getByText('項目はまだありません。')).toBeInTheDocument()
    expect(screen.getByLabelText('並び替え')).toHaveValue('added')
  })

  it('localStorage が例外を投げても、このページ内では操作できる', async () => {
    vi.spyOn(Storage.prototype, 'getItem').mockImplementation(() => {
      throw new DOMException('denied', 'SecurityError')
    })
    vi.spyOn(Storage.prototype, 'setItem').mockImplementation(() => {
      throw new DOMException('denied', 'SecurityError')
    })
    const { user } = await setup()
    await addItem(user, { text: '牛乳を買う' })
    await user.click(screen.getByRole('checkbox', { name: '牛乳を買う' }))
    expect(screen.getByRole('checkbox', { name: '牛乳を買う' })).toBeChecked()
    await user.selectOptions(screen.getByLabelText('並び替え'), '期限順')
    expect(screen.getByLabelText('並び替え')).toHaveValue('due')
  })

  it('キーボードだけで追加・並び替え・チェック・削除ができる', async () => {
    const { user } = await setup()
    await user.tab()
    expect(screen.getByLabelText('項目')).toHaveFocus()
    await user.keyboard('牛乳を買う{Control>}{Enter}{/Control}')
    expect(shownTexts()).toEqual(['牛乳を買う'])

    // 項目 → タグ → 期限 → （追加は項目が空なので押せず飛ばす）→ 並び替え
    await user.tab()
    expect(screen.getByLabelText('タグ')).toHaveFocus()
    await user.tab()
    expect(screen.getByLabelText('期限')).toHaveFocus()
    await user.tab()
    expect(screen.getByLabelText('並び替え')).toHaveFocus()
    // <select> の矢印キーでの選択は jsdom にないため、選択の操作で代える
    await user.selectOptions(screen.getByLabelText('並び替え'), 'タグ順')

    await user.tab()
    expect(screen.getByRole('checkbox', { name: '牛乳を買う' })).toHaveFocus()
    await user.keyboard(' ')
    expect(screen.getByRole('checkbox', { name: '牛乳を買う' })).toBeChecked()

    await user.tab()
    expect(
      screen.getByRole('button', { name: '牛乳を買う を削除' }),
    ).toHaveFocus()
    await user.keyboard('{Enter}')
    expect(screen.getByText('項目はまだありません。')).toBeInTheDocument()
  })
})
