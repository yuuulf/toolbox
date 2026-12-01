'use client'

import { useId, useSyncExternalStore } from 'react'
import type { ChecklistData, NewItem, SortOrder } from '@/lib/tools/checklist'
import {
  EMPTY_CHECKLIST,
  SORT_ORDERS,
  addItem,
  collectTags,
  loadChecklist,
  loadSortOrder,
  removeChecked,
  removeItem,
  saveChecklist,
  saveSortOrder,
  sortItems,
  toggleItem,
} from '@/lib/tools/checklist'
import { AddItemForm } from './add-item-form'
import { CompletionCount } from './completion-count'
import { ItemList } from './item-list'

type State = { data: ChecklistData; sort: SortOrder }

const SERVER_STATE: State = { data: EMPTY_CHECKLIST, sort: 'added' }

// localStorage はプリレンダー時に読めないため、サーバーでは空のデータを返し、
// ブラウザで初めて読むときに復元する（カラーツールのお気に入りと同じ仕組み）
const listeners = new Set<() => void>()
let currentState: State | undefined

const checklistStore = {
  subscribe(listener: () => void) {
    listeners.add(listener)
    return () => {
      listeners.delete(listener)
    }
  },
  getSnapshot(): State {
    currentState ??= { data: loadChecklist(), sort: loadSortOrder() }
    return currentState
  },
  getServerSnapshot(): State {
    return SERVER_STATE
  },
  // 保存に失敗しても、メモリ上の値でこのページ内の操作は続けられる
  setData(data: ChecklistData) {
    currentState = { ...checklistStore.getSnapshot(), data }
    saveChecklist(data)
    listeners.forEach((listener) => listener())
  },
  setSort(sort: SortOrder) {
    currentState = { ...checklistStore.getSnapshot(), sort }
    saveSortOrder(sort)
    listeners.forEach((listener) => listener())
  },
}

const SORT_LABELS: Record<SortOrder, string> = {
  added: '追加順',
  tag: 'タグ順',
  due: '期限順',
}

function isSortOrder(value: string): value is SortOrder {
  return SORT_ORDERS.some((order) => order === value)
}

export function Checklist() {
  const sortId = useId()
  const { data, sort } = useSyncExternalStore(
    checklistStore.subscribe,
    checklistStore.getSnapshot,
    checklistStore.getServerSnapshot,
  )
  const update = checklistStore.setData
  const done = data.items.filter((item) => item.checked).length

  function handleAdd(input: NewItem) {
    const result = addItem(data, input)
    if (result.ok) update(result.data)
  }

  return (
    // 広い画面では、ツールの領域の下端まで広がり、一覧はその中でスクロールする（入力欄は上に見えたまま）。
    // contain-size で中身の高さに引き伸ばされないようにし、最低の高さだけ min-h で確保する
    <section className="flex flex-col gap-4 lg:min-h-159 lg:flex-1 lg:contain-size">
      <AddItemForm
        itemCount={data.items.length}
        tags={collectTags(data.items)}
        onAdd={handleAdd}
      />
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div className="flex items-center gap-2">
          <label htmlFor={sortId} className="text-sm font-medium">
            並び替え
          </label>
          <select
            id={sortId}
            value={sort}
            onChange={(e) => {
              if (isSortOrder(e.target.value)) {
                checklistStore.setSort(e.target.value)
              }
            }}
            className="rounded-md border border-zinc-300 bg-transparent px-2 py-1 text-sm dark:border-zinc-700"
          >
            {SORT_ORDERS.map((order) => (
              <option key={order} value={order}>
                {SORT_LABELS[order]}
              </option>
            ))}
          </select>
        </div>
        <div className="flex items-center gap-3">
          <CompletionCount done={done} total={data.items.length} />
          <button
            type="button"
            onClick={() => update(removeChecked(data))}
            disabled={done === 0}
            className="rounded-md border border-zinc-300 px-3 py-1 text-sm font-semibold hover:bg-zinc-100 disabled:cursor-not-allowed disabled:opacity-50 dark:border-zinc-700 dark:hover:bg-zinc-800"
          >
            チェック済みを削除
          </button>
        </div>
      </div>
      <ItemList
        items={sortItems(data.items, sort)}
        onToggle={(id) => update(toggleItem(data, id))}
        onRemove={(id) => update(removeItem(data, id))}
      />
    </section>
  )
}
