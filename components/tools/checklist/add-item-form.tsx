'use client'

import type { FormEvent, KeyboardEvent } from 'react'
import { useId, useState } from 'react'
import { IconButton } from '@/components/icon-button'
import { PlusIcon } from '@/components/icons'
import type { NewItem } from '@/lib/tools/checklist'
import {
  MAX_ITEMS,
  MAX_TAG_LENGTH,
  MAX_TEXT_LENGTH,
} from '@/lib/tools/checklist'

const TEXT_ROWS = 3
const FIELD_CLASS =
  'w-full min-w-0 rounded-md border border-zinc-300 bg-transparent px-2 py-1 text-sm dark:border-zinc-700'

type Props = {
  itemCount: number
  /** タグの入力候補 */
  tags: string[]
  onAdd: (item: NewItem) => void
  /** チェック済みの件数。0 件のときは「チェック済みを削除」を押せない */
  checkedCount: number
  onRemoveChecked: () => void
}

export function AddItemForm({
  itemCount,
  tags,
  onAdd,
  checkedCount,
  onRemoveChecked,
}: Props) {
  const textId = useId()
  const tagId = useId()
  const tagListId = useId()
  const dueId = useId()
  const [text, setText] = useState('')
  const [tag, setTag] = useState('')
  const [due, setDue] = useState('')
  const isFull = itemCount >= MAX_ITEMS
  const canAdd = text.trim() !== '' && !isFull

  // タグの欄の Enter でも追加できるよう form の submit で受ける（そのため追加ボタンは type="submit"）
  function handleSubmit(e: FormEvent<HTMLFormElement>) {
    e.preventDefault()
    if (!canAdd) return
    onAdd({ text, tag, due })
    setText('')
    setTag('')
    setDue('')
  }

  // 項目の欄は Enter で改行するため、追加は Ctrl+Enter（Mac は ⌘+Enter）にする。
  // 日本語入力の変換を確定する Enter で追加しないよう、変換中は無視する
  function handleTextKeyDown(e: KeyboardEvent<HTMLTextAreaElement>) {
    if (e.key !== 'Enter' || !(e.ctrlKey || e.metaKey)) return
    if (e.nativeEvent.isComposing) return
    e.preventDefault()
    e.currentTarget.form?.requestSubmit()
  }

  return (
    // 幅 768px 以上では、左に項目（2）、右にタグ・期限・操作（1）を並べる。
    // 項目の欄は右の列の高さまで伸ばす
    <form
      onSubmit={handleSubmit}
      className="grid gap-x-4 gap-y-2 md:grid-cols-3"
    >
      <div className="flex flex-col gap-1 md:col-span-2">
        <label htmlFor={textId} className="text-sm font-medium">
          項目
        </label>
        <textarea
          id={textId}
          value={text}
          onChange={(e) => setText(e.target.value)}
          onKeyDown={handleTextKeyDown}
          maxLength={MAX_TEXT_LENGTH}
          rows={TEXT_ROWS}
          placeholder="Ctrl/⌘+Enter で追加"
          className={`${FIELD_CLASS} resize-y md:flex-1`}
        />
      </div>
      <div className="flex min-w-0 flex-col gap-2">
        <div className="flex flex-col gap-1">
          <label htmlFor={tagId} className="text-sm font-medium">
            タグ
          </label>
          <input
            id={tagId}
            type="text"
            list={tagListId}
            value={tag}
            onChange={(e) => setTag(e.target.value)}
            maxLength={MAX_TAG_LENGTH}
            autoComplete="off"
            className={FIELD_CLASS}
          />
          <datalist id={tagListId}>
            {tags.map((candidate) => (
              <option key={candidate} value={candidate} />
            ))}
          </datalist>
        </div>
        <div className="flex flex-col gap-1">
          <label htmlFor={dueId} className="text-sm font-medium">
            期限
          </label>
          <input
            id={dueId}
            type="date"
            value={due}
            onChange={(e) => setDue(e.target.value)}
            className={FIELD_CLASS}
          />
        </div>
        <div className="flex flex-col items-start gap-2">
          <IconButton
            type="submit"
            label="追加"
            icon={<PlusIcon />}
            disabled={!canAdd}
          />
          <button
            type="button"
            onClick={onRemoveChecked}
            disabled={checkedCount === 0}
            className="rounded-md border border-zinc-300 px-3 py-1 text-sm font-semibold hover:bg-zinc-100 disabled:cursor-not-allowed disabled:opacity-50 dark:border-zinc-700 dark:hover:bg-zinc-800"
          >
            チェック済みを削除
          </button>
        </div>
      </div>
      <p
        aria-live="polite"
        className="text-xs text-zinc-600 md:col-span-3 dark:text-zinc-400"
      >
        {isFull ? `項目は${MAX_ITEMS}件までです。` : ''}
      </p>
    </form>
  )
}
