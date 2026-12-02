import type { KeyboardEvent } from 'react'
import { useEffect, useRef } from 'react'

export type ViewMode = 'split' | 'editor' | 'preview'

export const VIEW_MODES: { value: ViewMode; label: string }[] = [
  { value: 'split', label: '並べて表示' },
  { value: 'editor', label: '入力のみ' },
  { value: 'preview', label: 'プレビューのみ' },
]

// ラジオグループの一般的な操作にそろえ、← ↑ で前、→ ↓ で次の表示を選ぶ
const KEY_STEPS: Record<string, number> = {
  ArrowLeft: -1,
  ArrowUp: -1,
  ArrowRight: 1,
  ArrowDown: 1,
}

type Props = {
  value: ViewMode
  onChange: (mode: ViewMode) => void
  /**
   * 表示されたときに、選んでいる表示のボタンへフォーカスを移すか。
   * 表示によってこの部品の置き場所が変わり作り直されるため、選び直した直後にフォーカスを引き継ぐのに使う
   */
  focusOnMount?: boolean
}

// 3つから1つを選ぶ切り替え。Tab では選んでいる表示にだけ止まり（roving tabindex）、矢印キーで選び直す
export function ViewModeSwitch({
  value,
  onChange,
  focusOnMount = false,
}: Props) {
  const groupRef = useRef<HTMLDivElement>(null)
  const buttonRefs = useRef(new Map<ViewMode, HTMLButtonElement>())

  // 置き場所が変わらないまま選び直したときは、フォーカスが切り替えの中にあれば選んだボタンへ移す
  useEffect(() => {
    if (groupRef.current?.contains(document.activeElement)) {
      buttonRefs.current.get(value)?.focus()
    }
  }, [value])

  // 作り直されたときは、親から頼まれたときだけフォーカスを移す（ほかの操作のフォーカスを奪わない）
  useEffect(() => {
    if (focusOnMount) buttonRefs.current.get(value)?.focus()
    // 表示されたときに1回だけ行う
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [])

  function handleKeyDown(e: KeyboardEvent<HTMLDivElement>) {
    const step = KEY_STEPS[e.key]
    if (step === undefined) return
    // 矢印キーでページがスクロールしないようにする
    e.preventDefault()
    const index = VIEW_MODES.findIndex((mode) => mode.value === value)
    const next = (index + step + VIEW_MODES.length) % VIEW_MODES.length
    onChange(VIEW_MODES[next].value)
  }

  return (
    <div
      ref={groupRef}
      role="radiogroup"
      aria-label="表示"
      onKeyDown={handleKeyDown}
      className="inline-flex rounded-md border border-zinc-300 dark:border-zinc-700"
    >
      {VIEW_MODES.map((mode) => {
        const selected = mode.value === value
        return (
          <button
            key={mode.value}
            ref={(element) => {
              if (element) buttonRefs.current.set(mode.value, element)
              else buttonRefs.current.delete(mode.value)
            }}
            type="button"
            role="radio"
            aria-checked={selected}
            tabIndex={selected ? 0 : -1}
            onClick={() => onChange(mode.value)}
            // 選択中は塗りつぶしで示す（色だけでなく、背景の有無で分かるようにする）
            className={
              selected
                ? 'bg-zinc-900 px-3 py-1 text-sm font-semibold text-white first:rounded-l-md last:rounded-r-md dark:bg-zinc-100 dark:text-zinc-900'
                : 'px-3 py-1 text-sm first:rounded-l-md last:rounded-r-md hover:bg-zinc-100 dark:hover:bg-zinc-800'
            }
          >
            {mode.label}
          </button>
        )
      })}
    </div>
  )
}
