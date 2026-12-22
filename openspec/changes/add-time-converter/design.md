# Design

## Context

動機と要件は [proposal.md](./proposal.md) および [specs/tool-time-converter/spec.md](./specs/tool-time-converter/spec.md) を参照。

- toolbox は Next.js（App Router）を `output: 'export'`（静的書き出し）で運用し、環境変数・サーバー処理・外部 API を使用しない。
- 新規 npm パッケージは追加せず、ブラウザ標準 API（`Intl.DateTimeFormat`）と純粋関数のみで実装する。
- 初期描画時は静的 HTML とクライアント描画で Hydration 不一致を起こさない設計が必要。

## Goals / Non-Goals

**Goals:**
- タイムスタンプ・タイムゾーン変換ロジックと和暦・満年齢ロジックを React 非依存の純粋関数として分離し、単体テストで境界値を網羅する
- 夏時間（DST）切替を含む海外タイムゾーンとの相互変換を標準 `Intl.DateTimeFormat` で正確に扱う
- デスクトップ（`1470×800`）で縦スクロールなし・モバイル（`360px`）で横スクロールなしの 2 ペイン／縦並び UI を実現する
- 既存のツール登録パターン（`components/tools/registry.ts`）と UI 規約（`CopyButton`・`OutputView`・`aria-live="polite"`・日本語メッセージ）をそのまま維持する

**Non-Goals:**
- 任意の IANA タイムゾーンへの動的拡張やサマータイム切替時の曖昧な 1 時間の二重解 UI
- 大正以前や未来の未確定元号の定義
- 値の `localStorage` 保存

## Decisions

### D1: タイムスタンプ・TZ 変換ロジック（`lib/tools/time-convert.ts`）

- 主要 7 タイムゾーンを定数 `TIME_ZONES` として定義する（`Asia/Tokyo`、`UTC`、`America/New_York`、`America/Los_Angeles`、`Europe/London`、`Europe/Berlin`、`Asia/Singapore`）。
- **単位判定**: 入力文字列を検証したうえで、`unit === 'auto'` のときは `|n| >= 1e11`（12 桁以上）を `'ms'`、それ未満を `'s'` と判定する。許容範囲は JavaScript `Date` の有効範囲 `|ms| <= 8_640_000_000_000_000` とする。
- **TZ フォーマットとオフセット算出**: `Intl.DateTimeFormat('ja-JP', { timeZone, hourCycle: 'h23', year: 'numeric', month: '2-digit', day: '2-digit', hour: '2-digit', minute: '2-digit', second: '2-digit' }).formatToParts(date)` を使い、取得したローカル各要素を `Date.UTC(...)` へ戻した値と実際の `epochMs` の差分からオフセット分を算出し、`UTC+09:00` / `UTC-04:00` 形式で統一表記する。`timeZoneName: 'shortOffset'` は実行環境によって `GMT+9` 等の表記揺れが出るため採用しない。
- **日時＋TZ → UNIX タイムスタンプ逆変換**: 入力された年月日時分秒をいったん `Date.UTC(...)` とみなして仮の `epochMs` を求め、その時点での対象 TZ のオフセット分を引く処理を 2 パス繰り返す。夏時間の開始・終了付近で 1 パス目のオフセットがずれても、2 パス目で正しいオフセットに収束させるためである。
- **戻り値**: 想定内の失敗（空・非数値・範囲外・実在しない日付）は例外を投げず `{ ok: true, ... } | { ok: false, error: string }` で返す。

*検討した代替案*: `dayjs` や `date-fns-tz` の導入は、依存ゼロ方針（`AGENTS.md`）に反し静的バンドルも増えるため不採用。

### D2: 和暦・満年齢ロジック（`lib/tools/japanese-era.ts`）

- 元号定義テーブルを降順（新しい元号から）で持つ:
  - 令和（`R`）: `2019-05-01` 以降
  - 平成（`H`）: `1989-01-08` 〜 `2019-04-30`
  - 昭和（`S`）: `1926-12-25` 〜 `1989-01-07`
- **カレンダー妥当性**: `Date.UTC(year, month - 1, day)` を生成し、年月日を再取得して一致するかで存在しない日付（2 月 30 日、非閏年の 2 月 29 日など）を弾く。
- **表記形式**: 元年（和暦年 `1`）は和文表記で「令和元年」のように `元年` とし、略記では `R1/05/01` のように数字で統一する。和暦→西暦変換では元年（年 `1`）と各元号の有効開始・終了日の境界を同じテーブルで検証する。
- **満年齢計算**: `calculateAge(birthDate, baseDate)` を純粋関数として提供する。基本は `baseYear - birthYear` から「まだその年の誕生日に達していなければ 1 を引く」。2 月 29 日生まれは非閏年の場合、3 月 1 日以降（`month > 2` または `month === 2` にならない）で加齢する。`baseDate < birthDate` の場合は負の年齢を返さず `{ ok: false, error }` で案内を返す。

### D3: UI 構成と Hydration 対策（`components/tools/time-converter/`）

`AGENTS.md` のコンポーネント分割規約（おおむね 150 行超・独立状態は分割、barrel `index.ts` なし）に従い、以下の 3 ファイル構成とする。

- `time-converter.tsx`: 全体レイアウト（`grid gap-6 lg:grid-cols-2 lg:min-h-160 lg:flex-1 lg:contain-size` 相当でデスクトップ 2 ペイン・モバイル縦並びを構成し、`1470×800` でページ縦スクロールが発生しないように収める）
- `timestamp-pane.tsx`: 左ペイン。UNIX タイムスタンプ入力（単位選択: 自動 / 秒 / ミリ秒、「現在時刻」ボタン）、日時＋入力 TZ 逆変換入力、結果表示（秒・ミリ秒・ISO 8601 (UTC / 選択TZ)、各行に `CopyButton`）、エラーの `aria-live="polite"` 表示
- `era-age-pane.tsx`: 右ペイン。西暦 ⇔ 和暦の相互変換（元号・年・月・日、結果に `CopyButton`）と、満年齢計算（生年月日・基準日・「今日」リセットボタン、結果表示）

- **SSR / Hydration 不一致の防止**:
  - `new Date()` をレンダリング中に直接初期値として使わない。
  - タイムスタンプ入力欄の初期値は空文字 `''` とし、利用者が入力するか「現在時刻」ボタンを押したタイミングで変換結果を表示する。
  - 満年齢の基準日（既定はローカルの今日）は `useSyncExternalStore` を用い、サーバースナップショットでは `''`、クライアントスナップショットではローカルの `YYYY-MM-DD` を返す（利用者が手動変更した値がある場合はそちらを優先し、「今日」ボタンでクリアして現在日に戻す）。
- **操作性・アクセシビリティ**:
  - すべての入力要素に `<label>` を紐付け、編集できない出力表示やエラーには `OutputView` や `aria-live="polite"` を用いる。
  - コピーボタンはアイコンのみの `CopyButton` を使用し、`label` でコピー対象を明示する。

*検討した代替案*: `useEffect` でマウント後に `setState` して今日の日付を入れる案は React 19 / `eslint-plugin-react-hooks` のルールに抵触しやすいため、`useSyncExternalStore` を採用する。

### D4: ツール登録手順の維持

- `components/tools/registry.ts` の「カラー変換/コントラスト」（`color-tool`）の直下（6 件目）に以下のエントリを追加する:
  - `slug: 'time-converter'`
  - `name: 'UNIX時間・和暦・TZ変換'`
  - `storage: 'none'`
  - `component: TimeConverter`
- 一覧・ナビゲーション・`/tools/time-converter` ルートの生成は既存の `registry.ts` 連携に任せ、`app/` 配下は変更しない。

## Risks / Trade-offs

- [実行環境ごとの `Intl.DateTimeFormat` 出力差] → `hourCycle: 'h23'` と `formatToParts` を使い、ロケール固有の区切り文字や `AM/PM`・`24:00` 表記を排除して `YYYY-MM-DD HH:mm:ss` と `UTC±HH:MM` を自前で組み立てる。
- [夏時間終了時の存在が重複する時刻（フォールバックの 1 時間）や開始時の存在しない時刻（ギャップの 1 時間）] → 2 パス収束で代表的な有効時刻へ変換する。本ツールではどちらのオフセットかを選択する UI は持たず、シンプルな変換に留める（必要に応じて将来拡張）。
- [2 ペイン内に情報量が多く `1470×800` で縦に溢れるリスク] → 入力行のコンパクトな配置・余白調整を行い、ブラウザ確認で `1470×800` / `1470×1100` / `1470×700` / `360px` のすべてを実測確認する。

## Migration Plan

新規ツールの追加のみで既存データや設定への影響はない。`localStorage` も使用しないため、ロールバック時は追加ファイルの削除と `registry.ts` / `README.md` の該当行の取り消しのみで完結する。
