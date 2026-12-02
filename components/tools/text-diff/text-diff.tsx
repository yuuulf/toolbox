'use client'

import { useDeferredValue, useId, useMemo, useState } from 'react'
import type { CompareResult } from '@/lib/tools/text-diff'
import { MAX_LINES, compareTexts } from '@/lib/tools/text-diff'
import { DiffView } from './diff-view'

export function TextDiff() {
  const beforeId = useId()
  const afterId = useId()
  const [before, setBefore] = useState('')
  const [after, setAfter] = useState('')
  // 入力欄への反映は即時にし、差分の計算と描画は後回しにできるようにする（大きな入力でも打鍵を止めない）
  const deferredBefore = useDeferredValue(before)
  const deferredAfter = useDeferredValue(after)
  const result = useMemo(
    () => compareTexts(deferredBefore, deferredAfter),
    [deferredBefore, deferredAfter],
  )
  const message = resultMessage(result)

  return (
    <div className="flex flex-col gap-4 lg:min-h-0 lg:flex-1">
      <div className="flex flex-col gap-4 lg:grid lg:grid-cols-2 lg:gap-x-6">
        <TextInput
          id={beforeId}
          label="変更前"
          value={before}
          onChange={setBefore}
        />
        <TextInput
          id={afterId}
          label="変更後"
          value={after}
          onChange={setAfter}
        />
      </div>
      {/* 広い画面では、この枠を画面の下端まで広げ、比較結果は中身の高さのまま枠の高さまで伸ばす。
          最低の高さ（見出しの行 + max-h-88）は枠に付ける。欄に付けると短い結果でも欄が大きくなるため */}
      <div className="flex flex-col gap-2 lg:min-h-95 lg:flex-1 lg:contain-size">
        {/* 案内は見出しと同じ行に出し、結果欄の上に空の行を作らない */}
        <div className="flex flex-wrap items-baseline gap-x-3">
          <h2 className="text-sm font-medium">比較結果</h2>
          <p
            aria-live="polite"
            className="text-sm text-zinc-600 dark:text-zinc-400"
          >
            {message}
          </p>
        </div>
        {result.ok && !result.identical && (
          // 結果が長いときはページではなくこの欄の中でスクロールする（1470×800 に収めるため）。
          // キーボードでもスクロールできるようフォーカス可能にする。
          // relative は、読み上げ用の sr-only（position: absolute）がこの欄の外へはみ出してページを伸ばさないため
          <div
            role="region"
            aria-label="比較結果"
            tabIndex={0}
            className="relative max-h-88 overflow-y-auto rounded-md lg:max-h-none lg:min-h-0 border border-zinc-300 dark:border-zinc-700"
          >
            <DiffView rows={result.rows} />
          </div>
        )}
      </div>
    </div>
  )
}

function resultMessage(result: CompareResult): string {
  if (!result.ok) {
    return result.reason === 'empty'
      ? '比較するテキストを入力してください。'
      : `比較できるのは ${MAX_LINES.toLocaleString('ja-JP')} 行までです。`
  }
  if (result.identical) return '差分はありません。'
  // 強調がない組を「中が変わっていない」と誤解しないよう、省いたことを知らせる
  return result.charDiffSkipped
    ? '行が長いため、変わった文字の強調を省略しました。'
    : ''
}

type TextInputProps = {
  id: string
  label: string
  value: string
  onChange: (value: string) => void
}

function TextInput({ id, label, value, onChange }: TextInputProps) {
  return (
    <div className="flex flex-col gap-1">
      <label htmlFor={id} className="text-sm font-medium">
        {label}
      </label>
      <textarea
        id={id}
        value={value}
        onChange={(e) => onChange(e.target.value)}
        rows={10}
        spellCheck={false}
        className="w-full rounded-md border border-zinc-300 bg-transparent p-2 font-mono text-sm dark:border-zinc-700"
      />
    </div>
  )
}
