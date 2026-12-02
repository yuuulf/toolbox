# Tasks

> npm コマンドは mise の Node 24 で実行する。作業ブランチは `json-keep-number-literals`（`spec-cleanup` のマージ後の main から作成する）。依存パッケージは追加しない。この PR にはほかの change のファイルを含めない。

## 1. ロジック（`lib/tools/json-format.ts`）

- [x] 1.1 `json-format.ts` に、入力を文字列・記号・値の字句に区切る `tokenize` と、字句を整形（インデントあり）または圧縮（なし）で書き出す `writeTokens` を追加し（design D1〜D3）、`transform` を「空の判定 → `JSON.parse` で構文を確かめる → `writeTokens(tokenize(input), …)`」に変える。`formatJson` / `minifyJson` の名前・引数・結果型は変えない。`json-format.test.ts` に、仕様のシナリオ（大きな整数、`[1.0, 1e2, -0.50]`、`"\u3042\/"`、`{"a":1,"a":2}`、空の `[]`・`{}` と入れ子の整形の見た目）と、エスケープした `"` と `\\` を含む文字列、最上位が数値・文字列だけの入力、`JSON.stringify` で作った期待値と2・4スペース・タブの整形が一致すること、整形・圧縮の出力を `JSON.parse` した値が元の値と等しいことのテストを追加する。既存のテスト（エラーと位置、空の入力）が変わらず通り、`npm test` が成功することを確認する
- [x] 1.2 `npm run lint` を実行し、エラーがないことを確認する

## 2. UI のテスト（`components/tools/json-formatter.test.tsx`）

- [x] 2.1 `json-formatter.test.tsx` に、`{"id":12345678901234567890}` を入力して「整形」を押すと出力の表示欄に `12345678901234567890` がそのまま表示されるテストを追加し、`npm test` が成功することを確認する（コンポーネント本体は変えない）

## 3. 最終確認

- [x] 3.1 `npm run lint` / `npm run format:check` / `npm test` / `npm run build` がすべて成功することを確認する
- [x] 3.2 開発サーバー（`http://localhost:3000/toolbox`）を Chrome と Safari で開き、大きな整数・`1.0`・`\u3042` を含む JSON を整形と圧縮の両方で試して値が変わらないこと、不正な JSON で今までどおりエラー（Chrome では行と列）が出ること、ネットワークに通信が出ないことを確認する
- [x] 3.3 ユーザーの確認を取ってから、作業ブランチを push して PR を作り、CI（`verify`）が成功することを確認する

## Workflow follow-up

- レビューで spec と実装の整合を確認したら、PR に `archive` ラベルを付けてアーカイブし、承認待ちの CI を Approve and run で通してからマージする
- マージ後、公開版の JSON整形/検証で大きな整数が変わらないことを確認する
