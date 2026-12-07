'use client'

import { useId } from 'react'
import { IconButton } from '@/components/icon-button'
import { PlusIcon } from '@/components/icons'
import type { Note } from '@/lib/tools/notepad'
import {
  MAX_NOTES,
  formatUpdatedAt,
  getNoteDisplayTitle,
  getNotePreview,
} from '@/lib/tools/notepad'

type Props = {
  notes: Note[]
  totalCount: number
  selectedId: string | null
  query: string
  ready: boolean
  onQueryChange: (query: string) => void
  onSelect: (id: string) => void
  onCreate: () => void
}

export function NoteListPane({
  notes,
  totalCount,
  selectedId,
  query,
  ready,
  onQueryChange,
  onSelect,
  onCreate,
}: Props) {
  const searchId = useId()
  const isFull = totalCount >= MAX_NOTES

  return (
    <section
      aria-label="メモ一覧"
      className="flex flex-col gap-2 lg:min-h-0 lg:w-72 lg:shrink-0"
    >
      <div className="flex items-center gap-2">
        <label htmlFor={searchId} className="sr-only">
          メモを検索
        </label>
        <input
          id={searchId}
          type="search"
          value={query}
          onChange={(e) => onQueryChange(e.target.value)}
          placeholder="メモを検索"
          disabled={!ready}
          className="min-w-0 flex-1 rounded-md border border-zinc-300 bg-transparent px-3 py-1.5 text-sm dark:border-zinc-700"
        />
        <IconButton
          label="新しいメモを作成"
          icon={<PlusIcon />}
          onClick={onCreate}
          disabled={!ready || isFull}
          variant="primary"
        />
      </div>

      {isFull && (
        <p className="text-xs text-zinc-600 dark:text-zinc-400">
          メモは {MAX_NOTES} 件まで作成できます。
        </p>
      )}

      {totalCount === 0 ? (
        <p className="text-sm text-zinc-600 dark:text-zinc-400">
          メモはまだありません。
        </p>
      ) : notes.length === 0 ? (
        <p className="text-sm text-zinc-600 dark:text-zinc-400">
          一致するメモはありません。
        </p>
      ) : (
        <ul className="flex max-h-56 flex-col gap-1.5 overflow-y-auto lg:max-h-none lg:min-h-0 lg:flex-1">
          {notes.map((note) => {
            const isSelected = note.id === selectedId
            const preview = getNotePreview(note)
            return (
              <li key={note.id}>
                <button
                  type="button"
                  onClick={() => onSelect(note.id)}
                  aria-current={isSelected ? 'true' : undefined}
                  className={
                    isSelected
                      ? 'flex w-full flex-col gap-0.5 rounded-md border border-zinc-900 bg-zinc-100 p-2.5 text-left dark:border-zinc-100 dark:bg-zinc-800'
                      : 'flex w-full flex-col gap-0.5 rounded-md border border-zinc-200 p-2.5 text-left hover:bg-zinc-50 dark:border-zinc-800 dark:hover:bg-zinc-900'
                  }
                >
                  <span className="truncate text-sm font-medium">
                    {getNoteDisplayTitle(note)}
                  </span>
                  {preview !== '' && (
                    <span className="truncate text-xs text-zinc-600 dark:text-zinc-400">
                      {preview}
                    </span>
                  )}
                  <span className="text-xs text-zinc-500 dark:text-zinc-400">
                    {formatUpdatedAt(note.updatedAt)}
                  </span>
                </button>
              </li>
            )
          })}
        </ul>
      )}
    </section>
  )
}
