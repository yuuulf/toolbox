# Tasks

> npm コマンドは mise の Node 24 で実行する。作業ブランチは `checklist-temporary-only`（main から作成する）。依存パッケージは追加しない。

## 1. データとロジック（`lib/tools/checklist.ts`）

- [x] 1.1 `lib/tools/checklist.ts` を1つのリストのデータ（design D1）に書き換える: 型 `ChecklistItem` / `ChecklistData` / `SortOrder`、定数 `MAX_ITEMS = 100`・`MAX_TEXT_LENGTH = 500`・`MAX_TAG_LENGTH = 20`、`addItem(data, { text, tag, due })`（結果型。本文とタグの trim、途中の改行は残す、空のタグは省く、期限の検証）、`removeItem`、`toggleItem`、`removeChecked`、`firstLine(text)`。繰り返しのリストの関数（`toggleCheck`・`pruneChecks`・`isChecked` など）は削除する。`checklist.test.ts` を書き換え、追加（タグ・期限あり／なし、前後の空白と改行の除去、途中の改行の保持、空・500 文字超・タグ 20 文字超・不正な期限 `2026-02-30`・101 件目の拒否）、削除、チェックの切り替え、チェック済みの削除、`firstLine` のテストを書いて `npm test` が成功することを確認する
- [x] 1.2 `checklist.ts` に `sortItems(items, order)`・`collectTags(items)`・`formatDue(due)` を追加する（design D4・D5）。`checklist.test.ts` に、期限順（早い順・期限なしは最後・同じ期限は追加順）、タグ順（日本語の順・タグなしは最後・同じタグは追加順）、追加順で元の配列を変えないこと、チェック済みも同じ規則で並ぶこと、タグの候補が重複なしで並ぶこと、`formatDue('2026-12-05')` が `2026/12/5（土）` になることのテストを追加し、`npm test` が成功することを確認する
- [x] 1.3 `checklist.ts` の保存値の検証と読み書きを書き換える（design D2・D3）: `loadChecklist()`（新しい形 → 旧形式の `temporary.items` をタグ・期限なしで引き継ぎ → 空）、`saveChecklist()`、`CHECKLIST_SORT_KEY = 'toolbox:checklist:sort'` と `loadSortOrder()` / `saveSortOrder()`（不正なら `'added'`）。`checklist.test.ts` に、新しい形の復元、不正なタグ・期限・件数超過の保存値を空として扱うこと、旧形式の一時の項目がチェック状態ごと引き継がれ月次・週次・日次の項目が捨てられること、旧形式の月次の部分が壊れていても一時の項目は引き継ぐこと、壊れた JSON・localStorage の例外で空になること、並び順の保存・復元・不正値のテストを追加し、`npm test` が成功することを確認する
- [x] 1.4 `lib/tools/checklist-period.ts` と `checklist-period.test.ts` を削除し、`grep -rn checklist-period` で参照が残っていないことを確認する（コンポーネント側の参照は 2 で消すため、このグループの終わりでは型エラーが残ってよい。`npm test` のうち `lib/` のテストが成功することを確認する）

## 2. UI（`components/tools/checklist/`）

- [x] 2.1 `add-item-form.tsx` を design D6 のとおり書き換える: 見えるラベル付きの項目（`<textarea>`、プレースホルダー「Ctrl/⌘+Enter で追加」）・タグ（`<input type="text">` + `<datalist>`、`maxLength` 20）・期限（`<input type="date">`）と追加の `IconButton`。Ctrl/⌘+Enter で追加（IME 変換中は除く）、Enter は改行、タグの欄の Enter で追加、追加後に3つの欄を空にする、上限の文言を `aria-live="polite"` で出す。`add-item-form.test.tsx` を書き換え、各操作・空のとき押せない・100 件で押せず文言が出る・タグの候補が datalist に並ぶことのテストを書いて `npm test` が成功することを確認する
- [x] 2.2 `item-list.tsx` に本文の改行の表示（`whitespace-pre-wrap`）、タグのバッジ、「期限 2026/12/5（土）」の表示を追加し、削除ボタンの名前を `firstLine(text)` + 「 を削除」にする（design D7）。`item-list.test.tsx` に、タグと期限の表示、タグも期限もないときは出ないこと、2行の本文が改行付きで表示されること、2行の項目の削除ボタンが「買い物 を削除」になることのテストを追加し、`npm test` が成功することを確認する
- [x] 2.3 `checklist.tsx` を1つのリストにする（design D7）: ストアを項目と並び順の2つの保存先に対応させ、`useToday`・`pruneChecks`・見出しだけの枠・4列のグリッドを削除し、上から「追加の入力欄 → 並び替え（ラベル「並び替え」の `<select>`: 追加順／タグ順／期限順）と完了数 → `sortItems` で並べた一覧 → チェック済みを削除」を1列に並べる。広い画面では一覧を残りの高さまで伸ばして中でスクロールさせる。`recurring-list.tsx`・`temporary-list.tsx` とそのテストを削除する。`checklist.test.tsx` を書き換え、「一時」「月次」「週次」「日次」の見出しが出ないこと、入力欄が一覧より前にあること、追加・チェック・完了数 `1/3`・チェック済みを削除、期限順・タグ順・追加順の並び、再読み込みで項目と並び順が復元されること、旧形式の保存値の引き継ぎ、壊れた保存値で空になること、キーボード（Tab・Space・Ctrl+Enter）だけで追加・チェック・削除・並び替えができることのテストを書いて `npm test` が成功することを確認する
- [x] 2.4 `components/tools/registry.ts` のチェックリストの説明文を「タグと期限を付けて並び替えられるチェックリストです。」に変え、README.md のツール一覧の説明を同じ文言に、データの扱いの節を「チェックリストの項目（本文・タグ・期限）とチェックの状態、並び順」に更新し、繰り返しのリストの記録の削除の行を消す。`openspec/specs/tool-checklist/spec.md` の Purpose を「タグと期限を付けられるチェックリストを提供するツール。項目・チェックの状態・並び順はブラウザの localStorage にだけ保存する。」の趣旨に書き換える。AGENTS.md に食い違いがないか確認する。`npm test` と `npm run format:check` が成功することを確認する（2.3 と同じコミットに含める）
- [x] 2.5 `npm run lint` を実行し、エラーがないことを確認する

## 2.9 最終確認（レイアウト変更前・済み）

- [x] 3.1 `npm run lint` / `npm run format:check` / `npm test` / `npm run build` がすべて成功することを確認する
- [x] 3.2 開発サーバーまたはビルド版を Chrome と Safari で開き、ライト・ダークそれぞれで、幅 390px と 1280px で入力欄が一番上にあり崩れないこと、「一時」などの見出しが出ないこと、改行を含む項目をタグ・期限付きで追加でき（Mac の ⌘+Enter、日本語入力の変換確定の Enter で追加されないこと）、タグの候補が出ること、並び替えが効き再読み込み後も保たれること、100 件近い項目で一覧が中でスクロールし入力欄が見えたままであること、旧形式の保存値（開発者ツールで設定）の一時の項目が引き継がれること、ネットワークに通信が出ないことを確認し、スクリーンショットで記録する（確認用のツールはリポジトリの外に置く）
- 3.3（4.3 に移動）ユーザーの確認を取ってから、作業ブランチを push して PR を作り、CI（`verify`）が成功することを確認する

## 3. レイアウトの調整（手動確認のあとの相談で決定）

- [x] 3.1 `add-item-form.tsx` を design D8 のとおり、幅 768px 以上で左に項目（2）・右にタグ・期限・追加・「チェック済みを削除」（1）の 2:1 にし、「チェック済みを削除」を `checkedCount` / `onRemoveChecked` で受けて追加ボタンの下に置く（`checklist.tsx` の一覧の下のボタンは削除）。`add-item-form.test.tsx` に、「チェック済みを削除」が追加ボタンより後にあること・チェック済みが 0 件で押せないこと・押すと `onRemoveChecked` が呼ばれ `onAdd` は呼ばれないこと、のテストを追加し、`checklist.test.tsx` の該当テストを新しい位置に合わせて、`npm test` が成功することを確認する
- [x] 3.2 一覧を design D8 のとおり、1つの `<ul>` のまま `grid lg:grid-cols-2`（左→右の順）にし、項目を枠と余白で区切って間隔を広げる。一覧の中のスクロール（狭い画面は `max-h-112`、広い画面はツールの枠の残りの高さ）は今のまま保つ。`item-list.test.tsx` に、一覧が1つのリストで項目が並び順どおりの DOM の順（＝Tab の順）に並ぶことのテストを追加し、`npm test` が成功することを確認する
- [x] 3.3 `npm run lint` を実行し、エラーがないことを確認する
- [x] 3.4 「チェック済みを削除」を `AddItemForm` から `checklist.tsx` の並び替えの行の右端（完了数の右）に移し、`AddItemForm` の `checkedCount` / `onRemoveChecked` を削除する（design D8）。3.1 で追加した `add-item-form.test.tsx` のテストを `checklist.test.tsx` に移し、「チェック済みを削除」が並び替えと完了数より後・一覧より前にあること、0 件で押せないこと、押してもフォームの入力が残ることを確認して、`npm test` と `npm run lint` が成功することを確認する
- [x] 3.5 追加ボタンを右寄せにする（design D8）。`npm test`・`npm run lint` が成功し、headless Chrome の 1280px・390px で右端にそろうことを確認する

## 4. 最終確認

- [x] 4.1 `npm run lint` / `npm run format:check` / `npm test` / `npm run build` がすべて成功することを確認する
- [x] 4.2 開発サーバー（`http://localhost:3000/toolbox`）またはビルド版を Chrome と Safari で開き、ライト・ダークそれぞれで、幅 390px・800px・1280px で、入力欄が 768px 以上で 2:1 になり「チェック済みを削除」が並び替えの行の右端にあること、1024px 以上で一覧が2列になり左→右・上→下の順に並ぶこと、複数行の項目があっても横にはみ出さないこと、項目の間隔が以前より広いこと、100 件近い項目で一覧の中だけがスクロールし入力欄と並び替えが見えたままであること、を確認する（前回の 3.2 で確認済みの入力・並び替え・引き継ぎは、レイアウトの変更で壊れていないことだけ見る）
- [ ] 4.3 ユーザーの確認を取ってから、作業ブランチを push して PR を作り、CI（`verify`）が成功することを確認する

## Workflow follow-up

- レビューで spec と実装の整合を確認したら、PR に `archive` ラベルを付けてアーカイブし、承認待ちの CI を Approve and run で通してからマージする
- マージ後、デプロイが成功し、公開版のチェックリストで以前の一時の項目が引き継がれていることを確認する
