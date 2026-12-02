# Tasks

> npm コマンドは mise の Node 24 で実行する。作業ブランチは `spec-cleanup`（main から作成する）。依存パッケージは追加しない。この PR にはほかの change（`json-keep-number-literals`・`diff-limit-and-a11y`）のファイルを含めない。

## 1. 仕様とテスト

- [x] 1.1 `specs/toolbox-shell/spec.md` の差分が、main の `openspec/specs/toolbox-shell/spec.md` の2つの要求の全文をもとに、design D1 の箇所（4つのリスト → 1つのリストに10件／30件、「各リスト」→「チェックリストの一覧」、お気に入りの削除ボタン → チェックリストの項目の削除ボタン、「#336699 を削除」→「請求書を送る を削除」）だけを変えていることを `diff` で確認し、`grep -n "4つのリスト\|お気に入りの削除\|#336699 を削除" openspec/changes/spec-cleanup/specs` で古い文言が残っていないことを確認する
- [x] 1.2 `lib/tools/markdown-preview.test.ts` の「markdown.md のとき」のケースに `['下線で書いた見出し', 'タイトル\n===\n\n本文']` を足し（design D2）、`npm test` が成功することを確認する
- [x] 1.3 `openspec validate spec-cleanup --strict` が成功することを確認する

## 2. 最終確認

- [x] 2.1 `npm run lint` / `npm run format:check` / `npm test` / `npm run build` がすべて成功することを確認する
- [x] 2.2 ユーザーの確認を取ってから、作業ブランチを push して PR を作り、CI（`verify`）が成功することを確認する

## Workflow follow-up

- レビューで spec と実装の整合を確認したら、PR に `archive` ラベルを付けてアーカイブし、承認待ちの CI を Approve and run で通してからマージする
- アーカイブ後、main の `openspec/specs/toolbox-shell/spec.md` と `openspec/specs/tool-markdown-preview/spec.md` に変更が反映されていることを確認する
