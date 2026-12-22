# Tasks

## 1. ロジック

- [x] 1.1 `lib/tools/time-convert.ts`（主要 7 タイムゾーン定数、自動/秒/ミリ秒の判定、範囲検証、UTC オフセット付きフォーマット、日時＋TZ → UNIX タイムスタンプ 2 パス逆変換）と単体テスト `lib/tools/time-convert.test.ts`（秒・ミリ秒自動判定、DST 境界、範囲外・不正日付）を実装し、`npm test` が成功することを確認する
- [x] 1.2 `lib/tools/japanese-era.ts`（令和・平成・昭和の年月日ベース相互変換、元年表記・略記、暦の妥当性検証、`calculateAge` 満年齢計算・2 月 29 日ルール・未来生年月日エラー）と単体テスト `lib/tools/japanese-era.test.ts`（全改元境界、閏年・非閏年、範囲外）を実装し、`npm test` が成功することを確認する
- [x] 1.3 `npm run lint` を実行し、ロジック層にエラーがないことを確認する

## 2. UI

- [x] 2.1 `components/tools/time-converter/timestamp-pane.tsx`（UNIX タイムスタンプ入力、単位選択、「現在時刻」ボタン、日時＋入力 TZ 逆変換、主要 7 TZ と ISO 8601・秒・ミリ秒の結果表示と `CopyButton`、`aria-live="polite"` エラー表示）と `timestamp-pane.test.tsx` を実装し、`npm test` が成功することを確認する
- [x] 2.2 `components/tools/time-converter/era-age-pane.tsx`（西暦 ⇔ 和暦の相互変換と `CopyButton`、満年齢の生年月日・基準日入力と「今日」ボタン、`useSyncExternalStore` による Hydration 安全な初期基準日、`aria-live="polite"` エラー表示）と `era-age-pane.test.tsx` を実装し、`npm test` が成功することを確認する
- [x] 2.3 `components/tools/time-converter/time-converter.tsx`（デスクトップ 2 ペイン・モバイル縦並びレイアウト、`lg:min-h-160 lg:flex-1 lg:contain-size` 相当で縦スクロールを抑制）と `time-converter.test.tsx`（統合表示と `localStorage` 非書き込み確認）を実装し、`npm test` が成功することを確認する
- [x] 2.4 `npm run lint` を実行し、UI 層にエラーがないことを確認する

## 3. 登録とドキュメント

- [x] 3.1 `components/tools/registry.ts` の `color-tool` の直下（6 件目）に `time-converter`（名前「UNIX時間・和暦・TZ変換」、`storage: 'none'`）を追加し、`components/tools/registry.test.ts` の期待件数を 10 に更新して `npm test` が成功することを確認する
- [x] 3.2 `README.md` のツール一覧の「カラー変換/コントラスト」の直下に「UNIX時間・和暦・TZ変換」を追加し、`npm run format:check` が成功することを確認する

## 4. 最終確認

- [x] 4.1 `npm run lint`、`npm run format:check`、`npm test`、`mise exec -- npm run build` がすべて成功することを確認する
- [x] 4.2 開発サーバーで `/toolbox/tools/time-converter/` を開き、表示領域 `1470×800`（初期表示・変換後で縦スクロールなし）、`1470×1100`、`1470×700`、`360px`（縦並び・横スクロールなし）、Hydration エラーなし、コピー動作、および `localStorage` にキーが作られないことを確認する
- [x] 4.3 作業ブランチ `add-time-converter` で変更をコミット・push し、PR を作成して CI（`verify`）が成功することを確認する

## Workflow follow-up

- PR レビューで spec と実装の整合を確認した後、`archive` ラベルを付けて change をアーカイブする
- アーカイブコミットの CI（`verify`）を Approve and run で実行し、成功を確認してから `main` へマージする
- マージ後、GitHub Pages のデプロイ成功を確認する
