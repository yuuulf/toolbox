# Tasks

> npm コマンドは mise の Node 24 で実行する（依存パッケージの追加は行わない）。

## 1. 検出・置換ロジック

- [x] 1.1 `lib/tools/pii-mask.ts` に型・定数・各検出器（メールアドレス・電話番号・IPv4/IPv6・API キー・認証トークン/秘密鍵/認証付き URL・クレジットカード〔Luhn 検証〕・パス中のユーザー名・カスタム語句）と 1 パス重複解決・3 種の置換形式・件数集計を実装する（design.md D1）。`lib/tools/pii-mask.test.ts` で全種別の正常検出・誤検知回避（時刻 `12:34:56`・不正 IP・非カード番号・`/Users/Shared/` 等）・優先順位による重複解決・同一値の連番一貫性・カスタム語句（長い語句優先・空行無視・50 件上限）・全 3 表記形式を検証し、`npm test` が成功することを確認
- [x] 1.2 `npm run lint` を実行し、エラーがないことを確認

## 2. UI（components/tools/pii-masker）

- [x] 2.1 `mask-options-bar.tsx`（`MaskOptionsBar`）を実装する（design.md D2）。`mask-options-bar.test.tsx` で 7 種の検出対象チェックボックス（既定すべて ON）と置換形式 `<select>`（連番ラベル・種別ラベル・伏せ字）の表示・切り替えコールバック・キーボード操作を検証し、`npm test` が成功することを確認
- [x] 2.2 `pii-masker.tsx`（`PiiMasker`）を実装する（design.md D2）。`pii-masker.test.tsx` で入力と同時の置換、`OutputView` 表示、検出対象 ON/OFF、カスタム語句、3 種の置換形式切り替え、置換件数内訳と 0 件メッセージの `aria-live="polite"`、`CopyButton`、クリアボタン、および `localStorage` へ一切書き込まず外部通信もしないことを検証し、`npm test` が成功することを確認
- [x] 2.3 `npm run lint` を実行し、エラーがないことを確認

## 3. 登録とドキュメント

- [x] 3.1 `components/tools/registry.ts` に `pii-masker`（名前「個人情報マスキング」、説明「AI やチャットに貼る前に、メール・電話番号・IP・API キー・認証情報などをブラウザ内で伏せ字に置換します。」、`storage: 'none'`）を追加し、`components/tools/registry.test.ts` の登録済みツール検証を 9 件に更新して `npm test` が成功することを確認
- [x] 3.2 `README.md` の「ツール一覧」に個人情報マスキングの行を追加し、`npm run format:check` が通ることを確認

## 4. 最終確認

- [x] 4.1 `npm run lint` / `npm run format:check` / `npm test` / `mise exec -- npm run build` をすべて実行し、エラーなく成功することを確認する
- [x] 4.2 開発サーバーで `/toolbox/tools/pii-masker/` を開き、ライト・ダーク両モードで全 7 種＋カスタム語句の検出、ON/OFF 切り替え、3 種の表記形式切り替え、コピー、クリア、外部通信が発生しないこと、再読み込みで状態が残らないこと、表示領域 1470×800 / 1470×1100 / 1470×700 / 幅 360px でのレイアウトとスクロールを確認する
- [ ] 4.3 作業ブランチ（`add-pii-masker`）を push して PR を作成し、CI（`verify`）が成功することを確認する

## Workflow follow-up

- レビューで spec と実装の整合を確認したら、PR に `archive` ラベルを付けてアーカイブし、承認待ちの CI を Approve and run で通してからマージする
- マージ後、GitHub Pages へのデプロイが成功し、公開版で個人情報マスキングが動作することを確認する
