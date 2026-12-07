'use client'

import { useEffect, useId, useRef } from 'react'

type Props = {
  /** 確認対象のタイトル。null のときはダイアログを閉じる */
  noteTitle: string | null
  onConfirm: () => void
  onCancel: () => void
}

// 誤削除防止の確認ダイアログ。<dialog> の showModal() でフォーカスの閉じ込め・Esc キー・
// 閉じた後のフォーカス復帰をブラウザ標準の動作に任せる
export function DeleteConfirmDialog({ noteTitle, onConfirm, onCancel }: Props) {
  const titleId = useId()
  const descId = useId()
  const dialogRef = useRef<HTMLDialogElement>(null)

  useEffect(() => {
    const dialog = dialogRef.current
    if (!dialog) return
    if (noteTitle !== null) {
      if (!dialog.hasAttribute('open')) dialog.showModal()
    } else if (dialog.hasAttribute('open')) {
      dialog.close()
    }
  }, [noteTitle])

  return (
    <dialog
      ref={dialogRef}
      aria-labelledby={titleId}
      aria-describedby={descId}
      onClose={onCancel}
      className="m-auto w-full max-w-md rounded-lg border border-zinc-200 bg-white p-6 text-zinc-900 shadow-lg backdrop:bg-black/50 dark:border-zinc-800 dark:bg-zinc-950 dark:text-zinc-100"
    >
      {noteTitle !== null && (
        <>
          <h2 id={titleId} className="text-base font-semibold">
            メモを削除
          </h2>
          <p
            id={descId}
            className="mt-2 break-words text-sm text-zinc-600 dark:text-zinc-400"
          >
            「{noteTitle}」を削除しますか？この操作は取り消せません。
          </p>
          <div className="mt-6 flex justify-end gap-2">
            <button
              type="button"
              onClick={() => dialogRef.current?.close()}
              className="rounded-md border border-zinc-300 px-3 py-1.5 text-sm font-medium hover:bg-zinc-100 dark:border-zinc-700 dark:hover:bg-zinc-800"
            >
              キャンセル
            </button>
            <button
              type="button"
              onClick={onConfirm}
              className="rounded-md bg-red-600 px-3 py-1.5 text-sm font-semibold text-white hover:bg-red-700 dark:bg-red-700 dark:hover:bg-red-600"
            >
              削除する
            </button>
          </div>
        </>
      )}
    </dialog>
  )
}
