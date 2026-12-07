# Tasks

> npm コマンドは mise の Node 24 で実行する（mise が未有効な環境では `mise exec -- npm ...`）。依存パッケージの追加は行わない。

## 1. 共通フックとロジック

- [x] 1.1 `components/tools/markdown-preview/use-auto-save.ts` とそのテストを `hooks/use-auto-save.ts` / `hooks/use-auto-save.test.tsx` へ移してジェネリック型 `useAutoSave<T>` に一般化し、`components/tools/markdown-preview/markdown-preview.tsx` の import を `@/hooks/use-auto-save` に更新する（design.md D2）。`hooks/use-auto-save.test.tsx` で文字列と配列/オブジェクトの両方に対するデバウンス保存・ページ離脱時即時保存・失敗時の戻りを検証し、`npm test` が成功することを確認
- [x] 1.2 `lib/tools/notepad.ts` に `Note` 型・定数（`NOTEPAD_KEY`, `MAX_NOTES`, `MAX_TITLE_LENGTH` 等）・作成/更新/削除・検索・表示タイトル/冒頭/更新日時整形・`.txt` ファイル名生成・`localStorage` 読み書きと検証を実装する（design.md D1）。`lib/tools/notepad.test.ts` で全操作と境界値（タイトル 50 文字・メモ 30 件上限・検索の大小文字無視/前後空白・禁止文字除去/`memo.txt` フォールバック・壊れた JSON/重複 ID/上限超過/例外時）を検証し、`npm test` が成功することを確認
- [x] 1.3 `npm run lint` を実行し、エラーがないことを確認

## 2. UI（components/tools/notepad）

- [x] 2.1 `delete-confirm-dialog.tsx`（`DeleteConfirmDialog`）を実装する（design.md D3）。`delete-confirm-dialog.test.tsx` で `<dialog>` のモックを用いて開閉・見出しと確認文（無題のメモを含む）・「削除する」「キャンセル」・`close` イベント（Esc 相当）を検証し、`npm test` が成功することを確認
- [x] 2.2 `note-list-pane.tsx`（`NoteListPane`）を実装する（design.md D4）。`note-list-pane.test.tsx` で検索入力・新規作成ボタン・30 件上限時の無効化と案内・0 件時の「メモはまだありません。」・一致なし時の「一致するメモはありません。」・選択中項目の `aria-current="true"`・クリックでの切り替えを検証し、`npm test` が成功することを確認
- [x] 2.3 `note-editor-pane.tsx`（`NoteEditorPane`）を実装する（design.md D4）。`note-editor-pane.test.tsx` で未選択時の案内（「新しいメモを作成してください。」）・タイトルと本文の編集・書記素単位の文字数と行数表示・`CopyButton`・ダウンロードボタン・削除ボタン・自動保存失敗表示の `aria-live="polite"` を検証し、`npm test` が成功することを確認
- [x] 2.4 `notepad.tsx`（`Notepad`）を実装する（design.md D2・D4）。`notepad.test.tsx` で `localStorage` からの復元と 0.5 秒後の自動保存、離脱時保存、保存ボタンがないこと、新規作成時の検索クリアとタイトル欄へのフォーカス移動、検索中の選択中メモ維持、削除確認から削除実行・キャンセル後の状態遷移、`.txt` ダウンロード、保存例外時の警告表示と回復を検証し、`npm test` が成功することを確認
- [x] 2.5 `npm run lint` を実行し、エラーがないことを確認

## 3. 登録とドキュメント

- [x] 3.1 `components/tools/registry.ts` に `notepad`（名前「メモ帳」、説明「タイトル付きの複数のメモを書き留めて検索できます。ブラウザに自動保存され、.txt ファイルとしてダウンロードできます。」、`storage: 'localStorage'`）を追加し、`components/tools/registry.test.ts` の登録済みツール検証を 8 件に更新して `npm test` が成功することを確認
- [x] 3.2 `README.md` の「ツール一覧」と「データの扱い」にメモ帳を追加し、`AGENTS.md` のディレクトリ構成に `hooks/` を追記して、`npm run format:check` が通ることを確認

## 4. 最終確認

- [x] 4.1 `npm run lint` / `npm run format:check` / `npm test` / `npm run build` をすべて実行し、エラーなく成功することを確認する
- [x] 4.2 開発サーバーで `/toolbox/tools/notepad/` を開き、ライト・ダーク両モードで新規作成・編集・検索・コピー・`.txt` ダウンロード・削除確認ダイアログ（Esc キーとフォーカス復帰を含む）・自動保存と再読み込み復元・外部通信が発生しないこと・表示領域 1470×800 / 1470×1100 / 1470×700 / 幅 360px でのレイアウトとスクロールを確認する
- [ ] 4.3 作業ブランチを push して PR を作成し、CI（`verify`）が成功することを確認する

## Workflow follow-up

- レビューで spec と実装の整合を確認したら、PR に `archive` ラベルを付けてアーカイブし、承認待ちの CI を Approve and run で通してからマージする
- マージ後、GitHub Pages へのデプロイが成功し、公開版でメモ帳が動作することを確認する
