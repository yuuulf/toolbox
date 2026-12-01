import { IconButton } from '@/components/icon-button'
import { TrashIcon } from '@/components/icons'
import type { ChecklistItem } from '@/lib/tools/checklist'
import { firstLine, formatDue } from '@/lib/tools/checklist'

type Props = {
  items: ChecklistItem[]
  onToggle: (id: string) => void
  onRemove: (id: string) => void
}

export function ItemList({ items, onToggle, onRemove }: Props) {
  if (items.length === 0) {
    return (
      <p className="text-sm text-zinc-600 dark:text-zinc-400">
        項目はまだありません。
      </p>
    )
  }

  // 項目が多いときは一覧の中でスクロールさせ、上の入力欄が見えたままになるようにする。
  // 広い画面では、中身の高さのまま、ツールの領域の残りの高さまで伸びる。
  // 幅 1024px 以上では2列にし、グリッドが DOM の順に埋まるので左→右・上→下の順（Tab の順も同じ）になる
  return (
    <ul className="grid max-h-112 content-start gap-2 overflow-y-auto lg:max-h-none lg:min-h-0 lg:grid-cols-2 lg:gap-x-4">
      {items.map((item) => (
        <li
          key={item.id}
          className="flex items-start gap-2 rounded-md border border-zinc-200 p-3 dark:border-zinc-800"
        >
          <label className="flex min-w-0 flex-1 items-start gap-2 py-0.5 text-sm">
            <input
              type="checkbox"
              checked={item.checked}
              onChange={() => onToggle(item.id)}
              className="mt-0.5 shrink-0"
            />
            <span className="flex min-w-0 flex-col gap-0.5">
              <span
                className={
                  item.checked
                    ? 'break-words whitespace-pre-wrap text-zinc-500 line-through dark:text-zinc-400'
                    : 'break-words whitespace-pre-wrap'
                }
              >
                {item.text}
              </span>
              {(item.tag !== undefined || item.due !== undefined) && (
                <span className="flex flex-wrap items-center gap-2 text-xs text-zinc-600 dark:text-zinc-400">
                  {item.tag !== undefined && (
                    <span className="rounded bg-zinc-100 px-1.5 py-0.5 text-zinc-700 dark:bg-zinc-800 dark:text-zinc-300">
                      {item.tag}
                    </span>
                  )}
                  {item.due !== undefined && (
                    <span>期限 {formatDue(item.due)}</span>
                  )}
                </span>
              )}
            </span>
          </label>
          <IconButton
            label={`${firstLine(item.text)} を削除`}
            icon={<TrashIcon />}
            onClick={() => onRemove(item.id)}
            variant="subtle"
          />
        </li>
      ))}
    </ul>
  )
}
