'use client'

import { EraAgePane } from './era-age-pane'
import { TimestampPane } from './timestamp-pane'

export function TimeConverter() {
  // デスクトップ幅では左に UNIX 時間・TZ、右に和暦・満年齢を並べて縦スクロールなしで収める
  return (
    <div className="flex flex-col gap-6 lg:grid lg:grid-cols-2 lg:items-start lg:gap-x-6">
      <TimestampPane />
      <EraAgePane />
    </div>
  )
}
