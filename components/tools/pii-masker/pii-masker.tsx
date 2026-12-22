'use client'

import { useDeferredValue, useId, useMemo, useState } from 'react'
import { CopyButton } from '@/components/copy-button'
import { OutputView } from '@/components/output-view'
import type { BuiltInMaskCategory, MaskOptions } from '@/lib/tools/pii-mask'
import {
  DEFAULT_MASK_OPTIONS,
  MAX_CUSTOM_KEYWORDS,
  formatMaskSummary,
  maskText,
} from '@/lib/tools/pii-mask'
import { MaskOptionsBar } from './mask-options-bar'

export function PiiMasker() {
  const inputId = useId()
  const customId = useId()
  const outputId = useId()
  const [input, setInput] = useState('')
  const [options, setOptions] = useState<MaskOptions>(DEFAULT_MASK_OPTIONS)

  // 大きなログを貼り付けたときも入力欄の反応を落とさないよう、置換計算を後回しにできるようにする
  const deferredInput = useDeferredValue(input)
  const deferredOptions = useDeferredValue(options)

  const result = useMemo(
    () => maskText(deferredInput, deferredOptions),
    [deferredInput, deferredOptions],
  )
  const summary = useMemo(
    () => formatMaskSummary(result, deferredInput !== ''),
    [result, deferredInput],
  )

  function handleToggleCategory(category: BuiltInMaskCategory) {
    setOptions((prev) => ({
      ...prev,
      enabled: {
        ...prev.enabled,
        [category]: !prev.enabled[category],
      },
    }))
  }

  return (
    <div className="flex flex-col gap-3 lg:min-h-160 lg:flex-1 lg:contain-size">
      <MaskOptionsBar
        enabled={options.enabled}
        style={options.style}
        onToggleCategory={handleToggleCategory}
        onChangeStyle={(style) => setOptions((prev) => ({ ...prev, style }))}
      />

      <div className="flex flex-col gap-4 lg:grid lg:min-h-0 lg:flex-1 lg:grid-cols-2 lg:gap-x-6">
        <div className="flex min-w-0 flex-col gap-2 lg:min-h-0">
          <div className="flex min-h-9 flex-wrap items-center justify-between gap-2">
            <label htmlFor={inputId} className="text-sm font-medium">
              入力
            </label>
            <button
              type="button"
              onClick={() => setInput('')}
              disabled={input === ''}
              className="rounded-md border border-zinc-300 px-3 py-1 text-sm font-semibold hover:bg-zinc-100 disabled:cursor-not-allowed disabled:opacity-50 dark:border-zinc-700 dark:hover:bg-zinc-800"
            >
              クリア
            </button>
          </div>
          <textarea
            id={inputId}
            value={input}
            onChange={(e) => setInput(e.target.value)}
            spellCheck={false}
            className="h-72 w-full resize-none rounded-md border border-zinc-300 bg-transparent p-2 font-mono text-sm lg:h-auto lg:min-h-0 lg:flex-1 dark:border-zinc-700"
          />

          <div className="flex flex-col gap-1">
            <label htmlFor={customId} className="text-sm font-medium">
              カスタム語句（1行1語句・最大{MAX_CUSTOM_KEYWORDS}件）
            </label>
            <textarea
              id={customId}
              value={options.customKeywords}
              onChange={(e) =>
                setOptions((prev) => ({
                  ...prev,
                  customKeywords: e.target.value,
                }))
              }
              rows={2}
              spellCheck={false}
              className="w-full resize-none rounded-md border border-zinc-300 bg-transparent p-2 font-mono text-sm dark:border-zinc-700"
            />
          </div>
        </div>

        <div className="flex min-w-0 flex-col gap-1 lg:min-h-0">
          <div className="flex min-h-9 flex-wrap items-center justify-between gap-x-3 gap-y-1">
            <div className="flex flex-wrap items-center gap-x-3 gap-y-1">
              <h2 id={outputId} className="text-sm font-medium">
                出力
              </h2>
              <p
                aria-live="polite"
                className="text-sm text-zinc-600 dark:text-zinc-400"
              >
                {summary}
              </p>
            </div>
            <CopyButton text={result.output} label="マスキング結果をコピー" />
          </div>
          <OutputView
            value={result.output}
            labelId={outputId}
            className="h-96 lg:h-auto lg:min-h-0 lg:flex-1"
          />
        </div>
      </div>
    </div>
  )
}
