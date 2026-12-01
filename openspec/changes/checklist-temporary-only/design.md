# Design

## Context

- チェックリストは `components/tools/checklist/` にあり、`checklist.tsx` が `useSyncExternalStore` のモジュール内ストアで localStorage（`toolbox:checklist:data`）を読み書きし、`RecurringList`×3 と `TemporaryList` を xl で4列に並べている。各リストは `AddItemForm`（`<input type="text">` + `IconButton`）、`ItemList`、`CompletionCount` を組み合わせる
- 「今日」はプリレンダーで決められないため `useToday` でブラウザでだけ決め、決まるまで見出しだけの枠を出している。古いチェックの削除（`pruneChecks`）は保存のたびに行う
- 期間の計算は `lib/tools/checklist-period.ts` にあり、繰り返しのリストだけが使う
- 保存値の形は `{ monthly, weekly, daily: { items, checks }, temporary: { items: { id, text, checked }[] } }`
- 要求は specs/tool-checklist/spec.md を参照

## Goals / Non-Goals

**Goals:**
- 繰り返しのリストに関するコード（期間の計算・期間の選択・古い記録の削除・「今日」の扱い）をすべて取り除き、1つのリストの実装にする
- 並び替え・タグの正規化・期限の検証と表示・旧形式からの引き継ぎを `lib/tools/checklist.ts` の純粋関数にし、node 環境でテストする

**Non-Goals:**
- 既存の共通部品（`IconButton`・`CopyButton` など）の変更
- 保存値のバージョン番号の導入（形で見分けられるため。D2）

## Decisions

### D1. データの形

```ts
type ChecklistItem = {
  id: string
  text: string // 前後の空白を除いた本文。途中の改行（\n）を含みうる
  checked: boolean
  tag?: string // 前後の空白を除いた 1〜20 文字。タグなしはプロパティごと省く
  due?: string // 'YYYY-MM-DD'。期限なしはプロパティごと省く
}
type ChecklistData = { items: ChecklistItem[] }
type SortOrder = 'added' | 'tag' | 'due'
```

- 定数は `MAX_ITEMS = 100`、`MAX_TEXT_LENGTH = 500`、`MAX_TAG_LENGTH = 20`（文字数は既存と同じく `length` で数える）
- `addItem(data, { text, tag, due })` は結果型で `'empty' | 'too-long' | 'tag-too-long' | 'invalid-due' | 'full'` を返す。UI の `maxLength` で通常は起きないが、ロジック側でも検証する
- 改行は `<textarea>` の値どおり `\n` で持つ。`trim()` で前後の空白・改行を除く
- 代替案: タグなしを `tag: ''` や `null` で持つ → 保存値の検証と表示の分岐が増えるため、省略に統一する

### D2. 保存値は同じキーで形を変え、旧形式は読み込み時に引き継ぐ

- キーは `toolbox:checklist:data` のまま、新しい形 `{ items }` で保存する
- `loadChecklist()` は (1) 新しい形として正しければそれを使い、(2) そうでなく旧形式の `temporary.items` が旧の規則（`{ id, text, checked }`、100 文字・30 件以内）で正しければ、それをタグ・期限なしの項目に変換し、(3) どちらでもなければ空にする。旧形式は `temporary` だけを見て、月次・週次・日次の部分は検証もしない（そこが壊れていても一時の項目は引き継ぐ）
- 読み込みだけでは書き換えず、次に保存したときに新しい形で上書きされる（既存の方針と同じ）。これで繰り返しのリストのデータは消える
- 代替案: 新しいキー（`toolbox:checklist:items`）にして旧キーを削除 → 旧キーの削除処理が別に要り、移行の失敗時に二重に持つ状態が生まれるため採らない

### D3. 並び順は別のキーに保存する

- `toolbox:checklist:sort` に `'added' | 'tag' | 'due'` を保存し、不正なら `'added'`
- 項目と分けることで、片方の値が壊れても他方は失わない。パスワード生成の設定と同じく「設定」として扱う
- 代替案: `ChecklistData` に `sort` を含める → 並び順の保存値が不正なだけで項目まで捨てる検証になりやすいため採らない

### D4. 並び替えは表示時に純粋関数で行う

- `sortItems(items, order)` は新しい配列を返し、保存順（＝追加順）は変えない。各項目の元の位置をタイブレークに使って安定にする
- タグ順は `Intl.Collator('ja')` で比べ、タグなしを最後に置く。期限順は `'YYYY-MM-DD'` の文字列比較（同じ桁数なので日付順になる）で、期限なしを最後に置く
- チェック済みかどうかは並び順に関係させない（spec のとおり）

### D5. 期限の検証と表示

- `<input type="date">` の値をそのまま保存する。検証は `checklist-period.ts` の `parseDateInput` と同じ方法（ローカル時刻で `Date` を作り、元の文字列と一致するか）を `checklist.ts` に移して使う
- 表示は `formatDue('2026-12-05')` → `'2026/12/5（土）'`。年をまたぐ期限で月日だけだと紛らわしいため年も出す。UI では先頭に「期限 」を付ける
- 曜日を求めるのは端末のローカル時刻。サーバーのプリレンダーでは項目が空（`getServerSnapshot` が空のデータ）なので、日付の表示が HTML に入ることはなく、「今日」の扱い（`useToday`）は不要になる

### D6. 追加の操作

- 項目の欄は `<textarea>`（`rows` は 3 程度、`resize-y`）。`onKeyDown` で `(e.ctrlKey || e.metaKey) && e.key === 'Enter'` かつ IME の変換中でない（`e.nativeEvent.isComposing` が偽）ときに `e.currentTarget.form?.requestSubmit()` を呼ぶ。Enter だけのときは何もしない（既定の改行）
- タグの欄は `<input type="text" list=...>` と `<datalist>`。候補はすでにある項目のタグを重複なしで `Intl.Collator('ja')` の順に並べる（`lib` の `collectTags(items)`）。テキスト入力なので Enter で form が submit され追加される
- 期限の欄は `<input type="date">`。各欄に見える `<label>`（「項目」「タグ」「期限」）を付ける。リストの見出しがなくなるため、`sr-only` ではなく見えるラベルにする
- 追加ボタンは既存どおり `IconButton`（`PlusIcon`、`type="submit"`、名前「追加」）。上限・エラーの文言は `aria-live="polite"` の欄に出す
- ブラウザ標準の `<datalist>`・`<input type="date">` を使い、依存パッケージは追加しない

### D7. コンポーネントの構成

- `checklist.tsx`: ストア（項目と並び順）と操作のつなぎ込み、上から「追加の入力欄（チェック済みを削除を含む） → 並び替え（`<select>`、ラベル「並び替え」）と完了数 → 一覧」を並べる
- `add-item-form.tsx`: D6 の入力欄。独立した入力状態を持つので別ファイルのまま
- `item-list.tsx`: 本文（`whitespace-pre-wrap break-words`）、タグ（小さなバッジ）、期限の表示を追加。削除ボタンの名前は `firstLine(text)`（`lib`）+「 を削除」
- 並び替えの `<select>` は小さいので `checklist.tsx` 内に置く。150 行を超えたら `sort-select.tsx` に分ける
- `recurring-list.tsx`・`temporary-list.tsx`（とテスト）、`lib/tools/checklist-period.ts`（とテスト）は削除する。`TemporaryList` が持っていた「チェック済みを削除」は D8 のとおり入力欄の中に移す

### D8. レイアウト（入力欄 2:1、一覧は左→右の2列、一覧の中のスクロール）

- 入力欄は幅 768px（`md`）以上で `grid-cols-3` にし、左の2列分に項目の `<textarea>`（右の列の高さまで伸ばす）、右の1列にタグ・期限・追加ボタン・「チェック済みを削除」を縦に並べる。768px 未満では今と同じく縦に積む。比は利用者と相談して 2:1 にした（1:1 は右に余白が出て、3:1 は項目の欄が広すぎる）
- 「チェック済みを削除」は `AddItemForm` の中に `type="button"` で置き、`checkedCount` と `onRemoveChecked` を props で受ける（form の submit には関わらない）
- 一覧は1つの `<ul>` のまま、`grid lg:grid-cols-2` にする。グリッドは DOM の順に左→右・上→下に埋まるので、並び順・Tab の移動順（DOM の順）を追加の計算なしで満たせる。同じ行の2件は高さがそろう（複数行の項目の隣には余白が出る）
  - 代替案: 上→下の順（CSS の段組み） → 比較ページで見比べ、一覧の中でスクロールすると右の列の先頭が先に見えなくなるため、利用者が左→右を選んだ
- 各項目は枠と内側の余白（`rounded-md border p-3`）で区切り、項目の間を `gap-2`、列の間を `gap-x-4` にして、以前より間隔を広げる
- スクロールは、以前と同じく一覧の中だけにする（利用者が選んだ）。狭い画面では一覧を `max-h-112` で区切り、広い画面ではツールの枠（`lg:min-h-159 lg:flex-1 lg:contain-size`）の残りの高さまで一覧を伸ばして、その中でスクロールさせる。入力欄と並び替えは一覧の上に見えたまま

## Risks / Trade-offs

- [繰り返しのリストの項目とチェックの記録が消える] → 利用者の判断で破棄と決めた。README とツールの説明から繰り返しのリストの記述をなくし、proposal に BREAKING として残す
- [デプロイを戻すと、新しい形の保存値を旧コードが不正とみなし、項目のない状態になる（次の保存で上書きされ失われる）] → 戻す場合はこの点を承知のうえで行う。戻す必要が出たら、旧コード側に新形式の読み込みを足す修正を先に検討する
- [Ctrl+Enter を知らない利用者は Enter で追加できず戸惑う] → 項目の欄のプレースホルダーに「Ctrl/⌘+Enter で追加」と出す（OS の判定はしない）
- [項目数 100 件・500 文字で一覧が長くなる] → 一覧の中でスクロールさせ、入力欄は一覧の上に見えたままにする
- [入力欄を 2:1 にしても、高さの低い画面では一覧に使える高さが減る] → 広い画面では `lg:min-h-159` で最低の高さを確保し、足りなければページ全体が伸びる

## Migration Plan

1. 新しいコードをデプロイする。利用者がツールを開くと、旧形式の一時の項目が表示され、最初の操作（追加・チェックなど）で新しい形で保存される
2. ロールバックは Risks の2点目のとおり、新しい形で保存済みの利用者は項目を失う

## Open Questions

- なし（main spec の Purpose は delta では変わらないため、実装の PR で `openspec/specs/tool-checklist/spec.md` の Purpose を直接書き換える。tasks に含める）
