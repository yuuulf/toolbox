'use client'

import type { RefObject } from 'react'
import { useId } from 'react'
import { CopyButton } from '@/components/copy-button'
import { IconButton } from '@/components/icon-button'
import { DownloadIcon, TrashIcon } from '@/components/icons'
import { countText } from '@/lib/tools/char-count'
import type { Note } from '@/lib/tools/notepad'
import { MAX_TITLE_LENGTH, getNoteDisplayTitle } from '@/lib/tools/notepad'

const AUTOSAVE_FAILED_MESSAGE =
  '自動保存できません。再読み込みすると入力が消えます。'

type Props = {
  note: Note | null
  ready: boolean
  saveFailed: boolean
  titleInputRef: RefObject<HTMLInputElement | null>
  onChangeTitle: (title: string) => void
  onChangeBody: (body: string) => void
  onDownload: () => void
  onRequestDelete: () => void
}

export function NoteEditorPane({
  note,
  ready,
  saveFailed,
  titleInputRef,
  onChangeTitle,
  onChangeBody,
  onDownload,
  onRequestDelete,
}: Props) {
  const titleId = useId()
  const bodyId = useId()

  // 後から保存エラーの文字が入ったときに読み上げられるよう、通常時も空のまま DOM に置く
  const saveStatus = (
    <p aria-live="polite" className="text-sm text-red-700 dark:text-red-400">
      {saveFailed ? AUTOSAVE_FAILED_MESSAGE : ''}
    </p>
  )

  if (note === null) {
    return (
      <section
        aria-label="メモ編集"
        className="flex min-w-0 flex-1 flex-col gap-2 lg:min-h-0"
      >
        {saveStatus}
        <p className="text-sm text-zinc-600 dark:text-zinc-400">
          新しいメモを作成してください。
        </p>
      </section>
    )
  }

  const counts = countText(note.body)
  const displayTitle = getNoteDisplayTitle(note)

  return (
    <section
      aria-label="メモ編集"
      className="flex min-w-0 flex-1 flex-col gap-2 lg:min-h-0"
    >
      <div className="flex min-h-9 flex-wrap items-center justify-between gap-x-3 gap-y-1">
        <p className="text-sm text-zinc-600 dark:text-zinc-400">
          {counts.chars}文字・{counts.lines}行
        </p>
        <div className="flex flex-wrap items-center justify-end gap-2">
          {saveStatus}
          <CopyButton text={note.body} label="本文をコピー" />
          <IconButton
            label="テキストをダウンロード"
            icon={<DownloadIcon />}
            variant="outline"
            onClick={onDownload}
            disabled={!ready || note.body.trim() === ''}
          />
          <IconButton
            label={`「${displayTitle}」を削除`}
            icon={<TrashIcon />}
            variant="outline"
            onClick={onRequestDelete}
            disabled={!ready}
          />
        </div>
      </div>

      <div className="flex flex-col gap-1">
        <label htmlFor={titleId} className="text-sm font-medium">
          タイトル
        </label>
        <input
          ref={titleInputRef}
          id={titleId}
          type="text"
          value={note.title}
          maxLength={MAX_TITLE_LENGTH}
          onChange={(e) => onChangeTitle(e.target.value)}
          disabled={!ready}
          className="w-full rounded-md border border-zinc-300 bg-transparent px-3 py-1.5 text-sm dark:border-zinc-700"
        />
      </div>

      <div className="flex min-h-0 flex-1 flex-col gap-1">
        <label htmlFor={bodyId} className="text-sm font-medium">
          本文
        </label>
        <textarea
          id={bodyId}
          value={note.body}
          onChange={(e) => onChangeBody(e.target.value)}
          disabled={!ready}
          className="h-80 w-full resize-none rounded-md border border-zinc-300 bg-transparent p-2 text-sm lg:h-auto lg:min-h-0 lg:flex-1 dark:border-zinc-700"
        />
      </div>
    </section>
  )
}
