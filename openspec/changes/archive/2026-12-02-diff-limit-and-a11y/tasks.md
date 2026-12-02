# Tasks

> npm コマンドは mise の Node 24 で実行する。作業ブランチは `diff-limit-and-a11y`（`json-keep-number-literals` のマージ後の main から作成する）。依存パッケージは追加しない。この PR にはほかの change のファイルを含めない。

## 1. テキスト差分の文字数の上限

- [x] 1.1 `lib/tools/text-diff.ts` に `MAX_PAIR_GRAPHEMES_TOTAL = 20000` を足し、`compareTexts` を design D1 のとおり2段にする（組の書記素の数の合計を数え、上限以下なら各組で文字単位の比較、超えたらすべての組を行全体の変更にする）。成功の結果に `charDiffSkipped` を足す。`text-diff.test.ts` に、合計が上限ちょうどでは強調し `charDiffSkipped` が false になること、1 文字超えるとすべての組が行全体の変更になり true になること、1行 1,000 文字超えの組だけでは false のままであること、組にならない削除・追加の行は合計に数えないこと、既存のテストが変わらず通ることを追加・確認し、`npm test` が成功することを確認する
- [x] 1.2 1.1 の実装で、1,000 文字の組 200 組（仕様のシナリオ「長い行の組が多い」）の `compareTexts` が手元で 0.2 秒以内に終わることを、リポジトリの外に置いた計測用のスクリプトで確認し、結果を記録する（計測結果〈Node 24、手元の Mac〉: 1,000 文字の組 200 組 9 ms〈変更前 約 2 秒〉、1,000 組 11 ms〈変更前 約 10 秒〉、上限ちょうどのまったく違う 10 組 111 ms）
- [x] 1.3 `components/tools/text-diff/text-diff.tsx` の `resultMessage` で、`charDiffSkipped` のとき「行が長いため、変わった文字の強調を省略しました。」を出す（design D2）。`text-diff.test.tsx` に、長い行の組が多い入力で案内が見出しの行の読み上げ領域に出て比較結果も表示されること、`価格は100円です` → `価格は120円です` では案内が出ないことのテストを追加し、`npm test` が成功することを確認する
- [x] 1.4 `npm run lint` を実行し、エラーがないことを確認する

## 2. 表示の切り替えの矢印キー

- [x] 2.1 `components/tools/markdown-preview/view-mode-switch.tsx` を design D3 のとおり roving tabindex にし、← ↑ で前、→ ↓ で次を選ぶ（端では反対側へ戻る、ページはスクロールしない）。`view-mode-switch.test.tsx` の「キーボード（Tab と Enter / Space）で選べる」を、Tab で選んでいるボタンにだけ止まること、→ ↓ ← ↑ で選び直して `onChange` が呼ばれること、端で反対側へ戻ること、Enter / Space がフォーカス中のボタンで効くことのテストに書き換え、`npm test` が成功することを確認する
- [x] 2.2 `markdown-preview.tsx` で、切り替えの中にフォーカスがある状態で表示を選び直したとき、切り替えの置き場所が変わっても選んだ表示のボタンへフォーカスを移す（design D3）。`markdown-preview.test.tsx` に、「並べて表示」→ → キーで「入力のみ」→ → キーで「プレビューのみ」→ → キーで「並べて表示」と続けて選べること（置き場所が変わってもフォーカスが切り替えの中に残ること）、Tab で切り替えの次の要素へ移ることのテストを追加し、`npm test` が成功することを確認する
- [x] 2.3 `npm run lint` を実行し、エラーがないことを確認する

## 3. UUID/パスワード生成の判定を lib へ

- [x] 3.1 `lib/tools/id-generate.ts` に `parseUuidCount` / `parsePasswordLength` を足し、範囲の判定を既存の関数と共有する（design D4）。`id-generate.test.ts` に、`'1'`・`'100'`・`'4'`・`'128'` を数に、`''`・`'  '`・`'0'`・`'101'`・`'1.5'`・`'abc'`・`'3'`・`'129'` を `null` にするテストを追加し、`npm test` が成功することを確認する
- [x] 3.2 `components/tools/id-generator.tsx` の個数・長さの判定を 3.1 の関数に置き換える。`id-generator.test.tsx` を変えずに通ること（画面の振る舞いが変わらないこと）を `npm test` で確認する
- [x] 3.3 `npm run lint` を実行し、エラーがないことを確認する

## 4. 最終確認

- [x] 4.1 `npm run lint` / `npm run format:check` / `npm test` / `npm run build` がすべて成功することを確認する
- [x] 4.2 開発サーバー（`http://localhost:3000/toolbox`）を Chrome と Safari で開き、次を確認する: テキスト差分で長い行の組が多いテキストを貼り付けても入力が止まらず案内が出ること（Chrome の CPU の速度制限 4 倍でも確認）、短い変更では今までどおり文字が強調されること、Markdownプレビューの表示の切り替えを Tab と矢印キーだけで3つとも選べてフォーカスが見失われないこと、VoiceOver で切り替えがラジオボタンとして読み上げられること、UUID/パスワード生成の範囲外の入力で今までどおり案内が出てボタンが押せないこと
- [x] 4.3 ユーザーの確認を取ってから、作業ブランチを push して PR を作り、CI（`verify`）が成功することを確認する

## Workflow follow-up

- レビューで spec と実装の整合を確認したら、PR に `archive` ラベルを付けてアーカイブし、承認待ちの CI を Approve and run で通してからマージする
- マージ後、公開版でテキスト差分の案内と、Markdownプレビューの矢印キーの操作を確認する
