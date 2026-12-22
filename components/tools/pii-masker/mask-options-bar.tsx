'use client'

import { useId } from 'react'
import type { BuiltInMaskCategory, MaskStyle } from '@/lib/tools/pii-mask'
import {
  BUILT_IN_CATEGORIES,
  MASK_STYLES,
  OPTION_LABELS,
} from '@/lib/tools/pii-mask'

const STYLE_LABELS: Record<MaskStyle, string> = {
  numbered: '連番ラベル（[EMAIL_1]）',
  label: '種別ラベル（[EMAIL]）',
  asterisks: '伏せ字（****）',
}

function isMaskStyle(value: string): value is MaskStyle {
  return MASK_STYLES.some((style) => style === value)
}

type Props = {
  enabled: Record<BuiltInMaskCategory, boolean>
  style: MaskStyle
  onToggleCategory: (category: BuiltInMaskCategory) => void
  onChangeStyle: (style: MaskStyle) => void
}

export function MaskOptionsBar({
  enabled,
  style,
  onToggleCategory,
  onChangeStyle,
}: Props) {
  const styleId = useId()

  return (
    <div className="flex flex-col gap-3 rounded-md border border-zinc-200 p-3 lg:flex-row lg:items-center lg:justify-between dark:border-zinc-800">
      <fieldset className="min-w-0">
        <legend className="sr-only">検出対象</legend>
        <div className="flex flex-wrap gap-x-4 gap-y-2">
          {BUILT_IN_CATEGORIES.map((category) => (
            <label
              key={category}
              className="flex items-center gap-1.5 text-sm whitespace-nowrap"
            >
              <input
                type="checkbox"
                checked={enabled[category]}
                onChange={() => onToggleCategory(category)}
              />
              <span>{OPTION_LABELS[category]}</span>
            </label>
          ))}
        </div>
      </fieldset>

      <div className="flex shrink-0 items-center gap-2">
        <label
          htmlFor={styleId}
          className="text-sm font-medium whitespace-nowrap"
        >
          置換形式
        </label>
        <select
          id={styleId}
          value={style}
          onChange={(e) => {
            if (isMaskStyle(e.target.value)) onChangeStyle(e.target.value)
          }}
          className="rounded-md border border-zinc-300 bg-transparent px-2 py-1 text-sm dark:border-zinc-700"
        >
          {MASK_STYLES.map((option) => (
            <option key={option} value={option}>
              {STYLE_LABELS[option]}
            </option>
          ))}
        </select>
      </div>
    </div>
  )
}
