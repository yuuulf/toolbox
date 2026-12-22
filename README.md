# toolbox

ブラウザ内で完結する便利ツール集です。Next.js（App Router）+ Tailwind CSS で作っています。

公開版: https://yuuulf.github.io/toolbox/

## ツール一覧

| ツール                  | パス                      | 内容                                                                                                                               | ブラウザへの保存                               |
| ----------------------- | ------------------------- | ---------------------------------------------------------------------------------------------------------------------------------- | ---------------------------------------------- |
| JSON整形/検証           | `/tools/json-formatter`   | JSON を整形・圧縮し、構文エラーの位置を表示します。                                                                                | なし                                           |
| 文字数カウント          | `/tools/char-counter`     | 文字数・空白を除いた文字数・行数・バイト数を数えます。                                                                             | なし                                           |
| UUID/パスワード生成     | `/tools/id-generator`     | UUID v4 とランダムなパスワードを生成します。                                                                                       | localStorage（パスワード生成の設定のみ）       |
| 個人情報マスキング      | `/tools/pii-masker`       | AI やチャットに貼る前に、メール・電話番号・IP・API キー・認証情報などをブラウザ内で伏せ字に置換します。                            | なし                                           |
| カラー変換/コントラスト | `/tools/color-tool`       | HEX・RGB・HSL を相互に変換し、文字色と背景色のコントラスト比を確かめます。                                                         | localStorage（お気に入りの色のみ）             |
| UNIX時間・和暦・TZ変換  | `/tools/time-converter`   | UNIX タイムスタンプと主要タイムゾーンの日時を相互変換し、西暦・和暦（令和・平成・昭和）と満年齢も計算できます。                    | なし                                           |
| チェックリスト          | `/tools/checklist`        | タグと期限を付けて並び替えられるチェックリストです。                                                                               | localStorage（項目・チェックの状態・並び順）   |
| テキスト差分比較        | `/tools/text-diff`        | 2つのテキストを行ごとに比べ、追加・削除された行と変わった文字を左右に並べて表示します。                                            | なし                                           |
| Markdownプレビュー      | `/tools/markdown-preview` | Markdown を入力と同時にプレビューします。表・タスクリストと Mermaid の図に対応しています。.md ファイルとしてダウンロードできます。 | localStorage（入力した Markdown を自動で1件）  |
| メモ帳                  | `/tools/notepad`          | タイトル付きの複数のメモを書き留めて検索できます。ブラウザに自動保存され、.txt ファイルとしてダウンロードできます。                | localStorage（メモのタイトル・本文・更新日時） |

## データの扱い

- 入力した内容や生成した結果は、サーバーや外部サービスに送信しません。処理はすべてブラウザ内で行います。
- 保存するのは一部ツールの設定、カラー変換/コントラストで自分で登録したお気に入りの色、チェックリストの項目（本文・タグ・期限）とチェックの状態・並び順、Markdownプレビューで入力した Markdown（自動で1件）、メモ帳のメモ（タイトル・本文・更新日時）だけで、保存先はブラウザの localStorage です。それ以外の入力内容や生成した値は保存しません。
- Markdownプレビューは、Markdown 中の画像を読み込みません（外部のサーバーへ通信が発生するため）。代わりに代替テキストと URL を表示します。図（Mermaid）の描画もブラウザ内で行います。.md / .txt ファイルのダウンロードも、ファイルをブラウザ内で作るだけで、どこにも送信しません。
- localStorage はサイトごとに分かれるため、公開版とローカルの開発サーバーで保存した内容は共有されません。
- localStorage が使えない環境（プライベートモードなど）でも、設定・お気に入り・チェックリスト・Markdown・メモが保存されないだけでツールは動きます。

## セットアップ

Node.js は [mise](https://mise.jdx.dev/) で管理しています（バージョンは `mise.toml`）。

```sh
mise install
npm install
npm run dev
```

http://localhost:3000/toolbox を開きます（公開先に合わせて、すべてのパスが `/toolbox` の下にあります）。mise をシェルで有効化していない場合は、`mise exec -- npm run dev` のようにコマンドの前に `mise exec --` を付けます。

## コマンド

| コマンド               | 内容                                               |
| ---------------------- | -------------------------------------------------- |
| `npm run dev`          | 開発サーバーを起動                                 |
| `npm run build`        | 本番用にビルド（静的ファイルを `out/` に書き出す） |
| `npm run lint`         | ESLint を実行                                      |
| `npm run format`       | Prettier で整形                                    |
| `npm run format:check` | 整形されているか確認（ファイルは変更しない）       |
| `npm test`             | テストを実行（Vitest）                             |
| `npm run test:watch`   | テストをウォッチモードで実行                       |

## CI・デプロイと OpenSpec のアーカイブ

GitHub Actions で次の3つを自動化しています（`.github/workflows/`）。

- **CI**：PR の作成・更新のたびに `npm run lint` / `npm run format:check` / `npm test` / `npm run build` を実行します。
- **デプロイ**：main にマージされるたびに、CI と同じ4つのコマンドを実行し、すべて成功したときだけ `npm run build` が書き出した静的ファイルを GitHub Pages（https://yuuulf.github.io/toolbox/）に公開します。失敗した場合は公開せず、前の版がそのまま残ります。Actions の画面から「デプロイ」を手動で実行して公開し直すこともできます。
- **アーカイブ**：PR に `archive` ラベルを付けると、その PR が変更している OpenSpec の change をアーカイブします。spec への反映と `openspec/changes/archive/` への移動をコミットとして PR に追加し、結果を PR にコメントします。ラベルは成否に関わらず外れるので、付け直せば再実行します。

main は保護されていて、PR を通し、CI（`verify`）が成功したときだけマージできます（直接 push・force push・削除は不可。管理者も同じ）。アーカイブのコミットに対する CI は承認待ちになるので、PR の Checks か Actions で **Approve and run** を押して承認し、`verify` が成功してからマージしてください。承認の画面が出ない場合は、PR を閉じて開き直すと CI が走ります。

アーカイブするには次の条件を満たす必要があります。満たさない場合はアーカイブせず、理由をコメントします。

- `tasks.md` のタスクがすべて完了している
- PR が変更している change が1つだけ（1つの PR では1つの change を扱う）
- `openspec validate --strict` と、CI と同じ4つのコマンドが通る
- fork からの PR ではない（fork のブランチには push できないため）

spec と実装が合っているかは自動では確かめないので、ラベルを付ける前にレビューで確認してください。

## ツールの追加手順

1. `lib/tools/<name>.ts` にロジックを書き、同じ場所に `<name>.test.ts` でテストを書く
2. `components/tools/<tool-slug>.tsx` に画面を書き、同じ場所に `<tool-slug>.test.tsx` でテストを書く
3. `components/tools/registry.ts` の `tools` に1エントリ追加する

トップの一覧・ナビゲーション・`/tools/<tool-slug>` のページは登録情報から自動で作られます。追加したら、このファイルの「ツール一覧」も更新してください。

ディレクトリ構成やコードスタイルなどの規約は [AGENTS.md](./AGENTS.md) を参照してください。
