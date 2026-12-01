import { readJson, writeJson } from '@/lib/storage'
import { randomUuid } from './id-generate'

export const CHECKLIST_KEY = 'toolbox:checklist:data'
export const CHECKLIST_SORT_KEY = 'toolbox:checklist:sort'
export const MAX_ITEMS = 100
export const MAX_TEXT_LENGTH = 500
export const MAX_TAG_LENGTH = 20

// 以前の形式（月次・週次・日次・一時の4つのリスト）の一時のリストの上限。引き継ぎの検証に使う
const LEGACY_MAX_ITEMS = 30
const LEGACY_MAX_TEXT_LENGTH = 100

const DUE_PATTERN = /^(\d{4})-(\d{2})-(\d{2})$/
const WEEKDAY_LABELS = ['日', '月', '火', '水', '木', '金', '土']

export type ChecklistItem = {
  id: string
  /** 前後の空白を除いた本文。途中の改行を含みうる */
  text: string
  checked: boolean
  /** タグなしはプロパティごと省く */
  tag?: string
  /** 'YYYY-MM-DD'。期限なしはプロパティごと省く */
  due?: string
}

export type ChecklistData = { items: ChecklistItem[] }

export const SORT_ORDERS = ['added', 'tag', 'due'] as const
export type SortOrder = (typeof SORT_ORDERS)[number]

export type NewItem = { text: string; tag: string; due: string }

export type AddResult =
  | { ok: true; data: ChecklistData }
  | {
      ok: false
      reason: 'empty' | 'too-long' | 'tag-too-long' | 'invalid-due' | 'full'
    }

export const EMPTY_CHECKLIST: ChecklistData = { items: [] }

// ---- 項目の操作（すべて新しい値を返す） ----

export function addItem(data: ChecklistData, input: NewItem): AddResult {
  const text = input.text.trim()
  const tag = input.tag.trim()
  const due = input.due
  if (text === '') return { ok: false, reason: 'empty' }
  if (text.length > MAX_TEXT_LENGTH) return { ok: false, reason: 'too-long' }
  if (tag.length > MAX_TAG_LENGTH) return { ok: false, reason: 'tag-too-long' }
  if (due !== '' && !isDueKey(due)) return { ok: false, reason: 'invalid-due' }
  if (data.items.length >= MAX_ITEMS) return { ok: false, reason: 'full' }

  const item: ChecklistItem = { id: randomUuid(), text, checked: false }
  if (tag !== '') item.tag = tag
  if (due !== '') item.due = due
  return { ok: true, data: { items: [...data.items, item] } }
}

export function removeItem(data: ChecklistData, id: string): ChecklistData {
  return { items: data.items.filter((item) => item.id !== id) }
}

export function toggleItem(data: ChecklistData, id: string): ChecklistData {
  return {
    items: data.items.map((item) =>
      item.id === id ? { ...item, checked: !item.checked } : item,
    ),
  }
}

export function removeChecked(data: ChecklistData): ChecklistData {
  return { items: data.items.filter((item) => !item.checked) }
}

/** 削除ボタンの名前などに使う本文の1行目 */
export function firstLine(text: string): string {
  return text.split('\n', 1)[0]
}

// ---- 並び替え・表示 ----

const collator = new Intl.Collator('ja')

/** 値のない項目を最後に置いて比べる */
function compareOptional(
  a: string | undefined,
  b: string | undefined,
  compare: (a: string, b: string) => number,
): number {
  if (a === undefined) return b === undefined ? 0 : 1
  if (b === undefined) return -1
  return compare(a, b)
}

/** 表示用に並べた新しい配列を返す。同じ値どうしは追加順（保存順）のまま */
export function sortItems(
  items: readonly ChecklistItem[],
  order: SortOrder,
): ChecklistItem[] {
  if (order === 'added') return [...items]
  const compare =
    order === 'tag'
      ? (a: ChecklistItem, b: ChecklistItem) =>
          compareOptional(a.tag, b.tag, collator.compare)
      : // 'YYYY-MM-DD' は同じ桁数なので文字列の大小が日付の前後になる
        (a: ChecklistItem, b: ChecklistItem) =>
          compareOptional(a.due, b.due, (x, y) => (x < y ? -1 : x > y ? 1 : 0))
  // 元の位置をタイブレークにして、並びを安定させる
  return items
    .map((item, index) => ({ item, index }))
    .sort((a, b) => compare(a.item, b.item) || a.index - b.index)
    .map(({ item }) => item)
}

/** タグの入力候補。重複なしで日本語の順に並べる */
export function collectTags(items: readonly ChecklistItem[]): string[] {
  const tags = new Set<string>()
  for (const item of items) if (item.tag !== undefined) tags.add(item.tag)
  return [...tags].sort(collator.compare)
}

/** 'YYYY-MM-DD' をローカル時刻の日付にする。存在しない日付などは null */
function parseDue(value: string): Date | null {
  const match = DUE_PATTERN.exec(value)
  if (!match) return null
  const [year, month, day] = [
    Number(match[1]),
    Number(match[2]),
    Number(match[3]),
  ]
  // toISOString は UTC になり日付がずれるため、ローカル時刻の年・月・日で扱う
  const date = new Date(year, month - 1, day)
  // 2026-02-30 のような値は Date が翌月に繰り上げるので、元の値と一致するかで判定する
  return date.getFullYear() === year &&
    date.getMonth() === month - 1 &&
    date.getDate() === day
    ? date
    : null
}

export function isDueKey(value: string): boolean {
  return parseDue(value) !== null
}

/** '2026-12-05' → '2026/12/5（土）'。年をまたぐ期限で紛らわしくないよう年も出す */
export function formatDue(due: string): string {
  const date = parseDue(due)
  if (!date) return ''
  return `${date.getFullYear()}/${date.getMonth() + 1}/${date.getDate()}（${WEEKDAY_LABELS[date.getDay()]}）`
}

// ---- 保存値の検証と読み書き（localStorage） ----

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === 'object' && value !== null && !Array.isArray(value)
}

function isText(value: unknown, maxLength: number): value is string {
  return (
    typeof value === 'string' &&
    value.trim() !== '' &&
    value.length <= maxLength
  )
}

function isItem(value: unknown): value is ChecklistItem {
  return (
    isRecord(value) &&
    typeof value.id === 'string' &&
    value.id !== '' &&
    isText(value.text, MAX_TEXT_LENGTH) &&
    typeof value.checked === 'boolean' &&
    (value.tag === undefined || isText(value.tag, MAX_TAG_LENGTH)) &&
    (value.due === undefined ||
      (typeof value.due === 'string' && isDueKey(value.due)))
  )
}

export function isChecklistData(value: unknown): value is ChecklistData {
  return (
    isRecord(value) &&
    Array.isArray(value.items) &&
    value.items.length <= MAX_ITEMS &&
    value.items.every(isItem)
  )
}

/**
 * 以前の形式の一時のリストの項目を、タグ・期限なしの項目として取り出す。
 * 月次・週次・日次の部分は捨てるので検証もしない（そこが壊れていても一時の項目は引き継ぐ）
 */
function fromLegacy(value: unknown): ChecklistData | null {
  if (!isRecord(value) || !isRecord(value.temporary)) return null
  const items = value.temporary.items
  if (!Array.isArray(items) || items.length > LEGACY_MAX_ITEMS) return null
  const migrated: ChecklistItem[] = []
  for (const item of items) {
    if (
      !isRecord(item) ||
      typeof item.id !== 'string' ||
      item.id === '' ||
      !isText(item.text, LEGACY_MAX_TEXT_LENGTH) ||
      typeof item.checked !== 'boolean'
    ) {
      return null
    }
    migrated.push({ id: item.id, text: item.text, checked: item.checked })
  }
  return { items: migrated }
}

// 新しい形か以前の形式かは読み込んだ後に見分けるため、ここでは JSON として読めた値をすべて受け取る
function acceptAny(value: unknown): value is unknown {
  return value !== undefined
}

export function loadChecklist(): ChecklistData {
  // 読み込みだけでは書き換えない。以前の形式は次に保存したときに新しい形で上書きされる
  const stored = readJson<unknown>(CHECKLIST_KEY, acceptAny, null)
  if (isChecklistData(stored)) return stored
  return fromLegacy(stored) ?? EMPTY_CHECKLIST
}

export function saveChecklist(data: ChecklistData): void {
  writeJson(CHECKLIST_KEY, data)
}

function isSortOrder(value: unknown): value is SortOrder {
  return SORT_ORDERS.some((order) => order === value)
}

export function loadSortOrder(): SortOrder {
  return readJson(CHECKLIST_SORT_KEY, isSortOrder, 'added')
}

export function saveSortOrder(order: SortOrder): void {
  writeJson(CHECKLIST_SORT_KEY, order)
}
