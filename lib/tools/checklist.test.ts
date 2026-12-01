import { afterEach, describe, expect, it, vi } from 'vitest'
import type { ChecklistData, ChecklistItem, NewItem } from './checklist'
import {
  CHECKLIST_KEY,
  CHECKLIST_SORT_KEY,
  EMPTY_CHECKLIST,
  MAX_ITEMS,
  MAX_TAG_LENGTH,
  MAX_TEXT_LENGTH,
  addItem,
  collectTags,
  firstLine,
  formatDue,
  loadChecklist,
  loadSortOrder,
  removeChecked,
  removeItem,
  saveChecklist,
  saveSortOrder,
  sortItems,
  toggleItem,
} from './checklist'

function memoryStorage(initial: Record<string, string> = {}) {
  const store = new Map(Object.entries(initial))
  return {
    getItem: (key: string) => store.get(key) ?? null,
    setItem: (key: string, value: string) => {
      store.set(key, value)
    },
  }
}

function added(
  data: ChecklistData,
  input: Partial<NewItem> & { text: string },
) {
  const result = addItem(data, { tag: '', due: '', ...input })
  if (!result.ok) throw new Error(`追加できませんでした: ${result.reason}`)
  return result.data
}

function withItems(count: number) {
  let data = EMPTY_CHECKLIST
  for (let i = 0; i < count; i++) data = added(data, { text: `項目${i}` })
  return data
}

const texts = (items: readonly ChecklistItem[]) =>
  items.map((item) => item.text)

afterEach(() => {
  vi.unstubAllGlobals()
})

describe('addItem', () => {
  it('タグと期限を付けて未チェックで末尾に加える', () => {
    let data = added(EMPTY_CHECKLIST, { text: 'メールを確認' })
    data = added(data, { text: '請求書を送る', tag: '仕事', due: '2026-12-05' })
    expect(data.items[1]).toMatchObject({
      text: '請求書を送る',
      tag: '仕事',
      due: '2026-12-05',
      checked: false,
    })
    expect(data.items[0].id).not.toBe(data.items[1].id)
  })

  it('タグと期限がなければプロパティごと省く', () => {
    const data = added(EMPTY_CHECKLIST, { text: 'メールを確認', tag: '  ' })
    expect(Object.keys(data.items[0]).sort()).toEqual(['checked', 'id', 'text'])
  })

  it('本文とタグの前後の空白・改行を取り除き、途中の改行は残す', () => {
    const data = added(EMPTY_CHECKLIST, {
      text: '\n  買い物\n牛乳  \n\n',
      tag: ' 家 ',
    })
    expect(data.items[0]).toMatchObject({ text: '買い物\n牛乳', tag: '家' })
  })

  it('空または空白・改行のみは追加しない', () => {
    expect(
      addItem(EMPTY_CHECKLIST, { text: ' \n ', tag: '', due: '' }),
    ).toEqual({ ok: false, reason: 'empty' })
  })

  it(`本文が ${MAX_TEXT_LENGTH + 1} 文字なら追加しない`, () => {
    const input = { tag: '', due: '' }
    expect(
      addItem(EMPTY_CHECKLIST, {
        ...input,
        text: 'あ'.repeat(MAX_TEXT_LENGTH + 1),
      }),
    ).toEqual({ ok: false, reason: 'too-long' })
    expect(
      addItem(EMPTY_CHECKLIST, { ...input, text: 'あ'.repeat(MAX_TEXT_LENGTH) })
        .ok,
    ).toBe(true)
  })

  it(`タグが ${MAX_TAG_LENGTH + 1} 文字なら追加しない`, () => {
    expect(
      addItem(EMPTY_CHECKLIST, {
        text: 'x',
        tag: 'あ'.repeat(MAX_TAG_LENGTH + 1),
        due: '',
      }),
    ).toEqual({ ok: false, reason: 'tag-too-long' })
  })

  it.each(['2026-02-30', '2026/12/05', '12月5日'])(
    '不正な期限（%s）なら追加しない',
    (due) => {
      expect(addItem(EMPTY_CHECKLIST, { text: 'x', tag: '', due })).toEqual({
        ok: false,
        reason: 'invalid-due',
      })
    },
  )

  it(`${MAX_ITEMS + 1} 件目は追加しない`, () => {
    expect(
      addItem(withItems(MAX_ITEMS), { text: '追加', tag: '', due: '' }),
    ).toEqual({ ok: false, reason: 'full' })
  })
})

describe('項目の操作', () => {
  it('項目を削除する', () => {
    let data = added(EMPTY_CHECKLIST, { text: 'A' })
    data = added(data, { text: 'B' })
    expect(texts(removeItem(data, data.items[0].id).items)).toEqual(['B'])
  })

  it('チェックを切り替える', () => {
    let data = added(EMPTY_CHECKLIST, { text: 'A' })
    const id = data.items[0].id
    data = toggleItem(data, id)
    expect(data.items[0].checked).toBe(true)
    expect(toggleItem(data, id).items[0].checked).toBe(false)
  })

  it('チェック済みをまとめて削除する', () => {
    let data = withItems(3)
    data = toggleItem(data, data.items[0].id)
    data = toggleItem(data, data.items[2].id)
    expect(texts(removeChecked(data).items)).toEqual(['項目1'])
  })

  it('firstLine は本文の1行目を返す', () => {
    expect(firstLine('買い物\n牛乳')).toBe('買い物')
    expect(firstLine('メールを確認')).toBe('メールを確認')
  })
})

describe('sortItems', () => {
  const item = (text: string, extra: Partial<ChecklistItem> = {}) => ({
    id: text,
    text,
    checked: false,
    ...extra,
  })

  it('期限順は早い順で、期限なしは最後、同じ期限は追加順', () => {
    const items = [
      item('A', { due: '2026-12-10' }),
      item('B'),
      item('C', { due: '2026-12-03' }),
      item('D', { due: '2026-12-10' }),
      item('E'),
    ]
    expect(texts(sortItems(items, 'due'))).toEqual(['C', 'A', 'D', 'B', 'E'])
  })

  it('タグ順はタグ名の順で、タグなしは最後、同じタグは追加順', () => {
    const items = [
      item('A', { tag: '買い物' }),
      item('B'),
      item('C', { tag: '仕事' }),
      item('D', { tag: '買い物' }),
      item('E', { tag: 'あとで' }),
    ]
    // Intl.Collator('ja') では、かな → 漢字（JIS の順）になる
    expect(texts(sortItems(items, 'tag'))).toEqual(['E', 'C', 'A', 'D', 'B'])
  })

  it('チェック済みの項目も同じ規則で並ぶ', () => {
    const items = [
      item('A', { due: '2026-12-10' }),
      item('B', { due: '2026-12-01', checked: true }),
    ]
    expect(texts(sortItems(items, 'due'))).toEqual(['B', 'A'])
  })

  it('追加順は保存順のままで、元の配列を変えない', () => {
    const items = [
      item('A', { due: '2026-12-10' }),
      item('B', { due: '2026-12-01' }),
    ]
    const snapshot = [...items]
    expect(texts(sortItems(items, 'added'))).toEqual(['A', 'B'])
    sortItems(items, 'due')
    expect(items).toEqual(snapshot)
  })
})

describe('collectTags', () => {
  it('タグの候補を重複なしで並べる', () => {
    let data = added(EMPTY_CHECKLIST, { text: 'A', tag: '仕事' })
    data = added(data, { text: 'B' })
    data = added(data, { text: 'C', tag: '仕事' })
    data = added(data, { text: 'D', tag: 'あとで' })
    expect(collectTags(data.items)).toEqual(['あとで', '仕事'])
  })
})

describe('formatDue', () => {
  it('年/月/日（曜日）の形式にする', () => {
    expect(formatDue('2026-12-05')).toBe('2026/12/5（土）')
    expect(formatDue('2027-01-01')).toBe('2027/1/1（金）')
  })
})

describe('loadChecklist / saveChecklist', () => {
  it('保存した内容を読み込む', () => {
    vi.stubGlobal('localStorage', memoryStorage())
    let data = added(EMPTY_CHECKLIST, {
      text: '請求書を送る\n控えも',
      tag: '仕事',
      due: '2026-12-05',
    })
    data = toggleItem(data, data.items[0].id)
    saveChecklist(data)
    expect(loadChecklist()).toEqual(data)
  })

  it('保存値がなければ空のデータ', () => {
    vi.stubGlobal('localStorage', memoryStorage())
    expect(loadChecklist()).toEqual(EMPTY_CHECKLIST)
  })

  const valid = { id: 'a', text: 'x', checked: false }
  it.each([
    ['壊れた JSON', '{broken'],
    ['配列', '[]'],
    ['空の項目', JSON.stringify({ items: [{ ...valid, text: ' ' }] })],
    ['checked がない', JSON.stringify({ items: [{ id: 'a', text: 'x' }] })],
    ['空のタグ', JSON.stringify({ items: [{ ...valid, tag: '' }] })],
    [
      '長すぎるタグ',
      JSON.stringify({
        items: [{ ...valid, tag: 'あ'.repeat(MAX_TAG_LENGTH + 1) }],
      }),
    ],
    [
      '不正な期限',
      JSON.stringify({ items: [{ ...valid, due: '2026-13-01' }] }),
    ],
    [
      '上限超えの項目数',
      JSON.stringify({
        items: Array.from({ length: MAX_ITEMS + 1 }, (_, i) => ({
          ...valid,
          id: `id${i}`,
        })),
      }),
    ],
  ])('不正な保存値（%s）は空のデータとして扱う', (_, raw) => {
    vi.stubGlobal('localStorage', memoryStorage({ [CHECKLIST_KEY]: raw }))
    expect(loadChecklist()).toEqual(EMPTY_CHECKLIST)
  })

  it('以前の形式の一時の項目をチェック状態ごと引き継ぎ、月次・週次・日次は捨てる', () => {
    const legacy = {
      monthly: { items: [{ id: 'm', text: '請求処理' }], checks: {} },
      weekly: { items: [], checks: {} },
      daily: {
        items: [{ id: 'd', text: 'メールを確認' }],
        checks: { '2026-11-18': ['d'] },
      },
      temporary: {
        items: [
          { id: 't1', text: '牛乳を買う', checked: true },
          { id: 't2', text: '電話する', checked: false },
        ],
      },
    }
    vi.stubGlobal(
      'localStorage',
      memoryStorage({ [CHECKLIST_KEY]: JSON.stringify(legacy) }),
    )
    expect(loadChecklist()).toEqual({
      items: [
        { id: 't1', text: '牛乳を買う', checked: true },
        { id: 't2', text: '電話する', checked: false },
      ],
    })
  })

  it('以前の形式の月次の部分が壊れていても一時の項目は引き継ぐ', () => {
    const legacy = {
      monthly: 'broken',
      temporary: { items: [{ id: 't1', text: '牛乳を買う', checked: false }] },
    }
    vi.stubGlobal(
      'localStorage',
      memoryStorage({ [CHECKLIST_KEY]: JSON.stringify(legacy) }),
    )
    expect(texts(loadChecklist().items)).toEqual(['牛乳を買う'])
  })

  it('以前の形式の一時の項目が不正なら空のデータ', () => {
    const legacy = { temporary: { items: [{ id: 't1', text: 'x' }] } }
    vi.stubGlobal(
      'localStorage',
      memoryStorage({ [CHECKLIST_KEY]: JSON.stringify(legacy) }),
    )
    expect(loadChecklist()).toEqual(EMPTY_CHECKLIST)
  })

  it('localStorage が例外を投げても空のデータを返し、保存しても例外を投げない', () => {
    const fail = () => {
      throw new DOMException('denied', 'SecurityError')
    }
    vi.stubGlobal('localStorage', { getItem: fail, setItem: fail })
    expect(loadChecklist()).toEqual(EMPTY_CHECKLIST)
    expect(() => saveChecklist(EMPTY_CHECKLIST)).not.toThrow()
    expect(loadSortOrder()).toBe('added')
    expect(() => saveSortOrder('due')).not.toThrow()
  })
})

describe('loadSortOrder / saveSortOrder', () => {
  it('保存した並び順を読み込む', () => {
    vi.stubGlobal('localStorage', memoryStorage())
    saveSortOrder('tag')
    expect(loadSortOrder()).toBe('tag')
  })

  it.each([undefined, '"name"', '{broken'])(
    '保存値がない・不正（%s）なら追加順',
    (raw) => {
      vi.stubGlobal(
        'localStorage',
        memoryStorage(raw === undefined ? {} : { [CHECKLIST_SORT_KEY]: raw }),
      )
      expect(loadSortOrder()).toBe('added')
    },
  )
})
