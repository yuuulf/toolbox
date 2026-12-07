# Design

## Context

- 動機と要件は `proposal.md` と `specs/` を参照する。
- アプリは static export（`output: 'export'`）で配信するため、ページはビルド時にプリレンダーされる。`localStorage` を使う既存ツール（カラー変換・チェックリスト・Markdownプレビュー）と同じく、`useSyncExternalStore` でクライアントでの読み込み完了を待ってから初期表示する。
- 1470×800 のデスクトップ画面でページ全体の縦スクロールなしで使えること（`toolbox-shell`）。`app/tools/[slug]/page.tsx` では `lg:min-h-dvh` の `main` の中に `lg:flex-1` のツール領域があり、高さが制限される欄は画面の高さに合わせて下端まで広がる。
- 再利用できる既存部品・ロジック:
  - `lib/storage.ts`: `readJson` / `writeJson`
  - `lib/tools/id-generate.ts`: `randomUuid()`
  - `lib/tools/char-count.ts`: `countText()`（書記素クラスタ単位の文字数と行数）
  - `components/copy-button.tsx`: `CopyButton`
  - `components/icon-button.tsx`・`components/icons.tsx`: `IconButton`・`PlusIcon`・`TrashIcon`・`DownloadIcon`
  - `components/mobile-menu.tsx`: `<dialog>` + `showModal()` によるモーダル実装パターン
  - `components/tools/markdown-preview/use-auto-save.ts`: 0.5 秒デバウンス + ページ離脱時即時保存フック

## Goals / Non-Goals

**Goals:**

- 追加の外部パッケージを入れず、ブラウザ標準 API と既存ロジック・共通 UI 部品だけで実装する
- `useAutoSave` を `hooks/` へ切り出してジェネリック化し、Markdownプレビューとメモ帳で保存タイミング・離脱時保存・エラー検知の振る舞いを統一する
- キーボード操作・スクリーンリーダー対応（`<dialog>`、`aria-current`、`aria-live="polite"`、アイコンボタンの名前）を他ツールと揃える

**Non-Goals:**

- 永続化ストレージの抽象化（`localStorage` 以外の保存先への対応）
- チェックリストへの `useAutoSave` 適用（チェックリストは操作単位の即時保存であり、本変更では対象外）

## Decisions

### D1. データ構造と純粋ロジック（`lib/tools/notepad.ts`）

- 型と定数:
  - `Note = { id: string; title: string; body: string; updatedAt: number }`（`updatedAt` は Unix ミリ秒）
  - `NOTEPAD_KEY = 'toolbox:notepad:notes'`
  - `MAX_NOTES = 30`、`MAX_TITLE_LENGTH = 50`
  - `DEFAULT_NOTE_TITLE = '無題のメモ'`、`DEFAULT_FILE_NAME = 'memo'`、`MAX_FILE_NAME_LENGTH = 50`
- 純粋関数:
  - `createNote(notes, now)`: 件数上限（`MAX_NOTES`）に達していれば `{ ok: false, reason: 'full' }` を返し、そうでなければ `randomUuid()` で新規 `Note`（`title: ''`, `body: ''`, `updatedAt: now`）を先頭に加えた配列と作成したメモを `{ ok: true, notes, created }` で返す。
  - `updateNote(notes, id, patch, now)`: 対象メモの `title`（`MAX_TITLE_LENGTH` でコードポイント単位または文字列長制限。入力欄の `maxLength` と整合させる）・`body`・`updatedAt: now` を更新し、一覧の先頭へ移動した新しい配列を返す。対象 ID が見つからない場合は元の配列をそのまま返す。
  - `deleteNote(notes, id)`: 対象を除いた新しい配列を返す。
  - `filterNotes(notes, query)`: `query.trim().toLowerCase()` が空なら全件、そうでなければ `title` または `body` を小文字化して部分一致で絞り込む。
  - `getNoteDisplayTitle(note)`: `note.title.trim() === ''` なら `DEFAULT_NOTE_TITLE`、それ以外は `note.title`。
  - `getNotePreview(note)`: `note.body` の最初の空でない行（先頭行が空なら最初の非空行、すべて空なら空文字列）を返す。一覧の項目内では CSS の `truncate` / `line-clamp` で 1 行に収める。
  - `formatUpdatedAt(timestamp)`: ローカル時刻で `YYYY/MM/DD HH:MM` に整形する。
  - `toNoteFileName(title)`: `lib/tools/markdown-preview.ts` の `toMarkdownFileName` と同じサニタイズ規則（禁止文字 `\ / : * ? " < > |` と制御文字の除去、前後の空白・末尾のピリオドの除去、先頭から 50 文字で切り詰め）を適用し、空なら `memo.txt`、そうでなければ `<name>.txt` を返す。
- 文字数・行数:
  - `lib/tools/char-count.ts` の `countText(body)` をそのまま呼び出す（ロジックを重複させず、「文字数カウント」ツールと数え方を一致させる）。
- `localStorage` の検証と読み書き:
  - `isNoteList(value)`: 配列かつ `length <= MAX_NOTES`、全要素が有効な `Note`（`id` が非空文字列かつ重複なし、`title` が文字列かつ `length <= MAX_TITLE_LENGTH`、`body` が文字列、`updatedAt` が有限数値）であるかを検証し、不正なら `loadNotes()` は空配列 `[]` を返す。
  - `loadNotes()` 時は `updatedAt` の降順に整列して返す（破損や古い順序が残っていた場合でも一覧順を保証する）。
- 検討した他の方法: `localStorage` のキーをメタデータ一覧と本文ごとに分ける案。最大 30 件のメモ帳規模では読み書きの整合性管理が複雑になるため、単一キー `toolbox:notepad:notes` に配列で保存する案を採る。

### D2. 自動保存フックの共通化（`hooks/use-auto-save.ts`）

- `components/tools/markdown-preview/use-auto-save.ts` とそのテストを `hooks/use-auto-save.ts` / `hooks/use-auto-save.test.tsx` へ移し、型パラメータ `<T>` を受け取る汎用フック `useAutoSave<T>(value: T, ready: boolean, save: (value: T) => boolean): boolean` にする（`AGENTS.md` の共有フック配置規約「共有するなら `hooks/` に置く」に準拠）。
- これまで `pendingRef` の「未保留」表現に `null` を使っていた箇所を、シンボル `const NO_PENDING = Symbol()` に置き換え、`T` が `null` や空配列などの値を取り得る場合でも安全に判別できるようにする。
- 比較は `value === savedRef.current` の参照比較（React の不変更新では値が変われば新しい配列参照になり、変わらなければ同じ参照になるため、不要な保存は発生しない）。
- `markdown-preview.tsx` の import 先を `@/hooks/use-auto-save` に切り替える。
- メモ帳の復元手順:
  - `Notepad` は `useSyncExternalStore(noopSubscribe, loadNotes, () => null)` を使い、サーバーおよびハイドレーション中は `null` を返して `ready={false}` とし、クライアントで読み込み後に `key="client"` で `NotepadWorkspace` をマウントする（`markdown-preview.tsx` と同じパターン）。これにより、読み込み前の空配列が保存データを上書きする事故を防ぐ。
  - 初期選択メモは、読み込んだ `notes` が 1 件以上あれば先頭（`notes[0].id`）、0 件なら `null` とする。検索語と選択中のメモ ID は `useState` のみで持ち、`localStorage` には保存しない。

### D3. 確認ダイアログ（`components/tools/notepad/delete-confirm-dialog.tsx`）

- ブラウザ標準の `<dialog>` 要素と `showModal()` / `close()` を使う（`components/mobile-menu.tsx` と同じ実装方式）。
- `showModal()` により、フォーカスの閉じ込め・背景の操作無効化・Esc キーで閉じる動作・閉じた後に元の削除ボタンへフォーカスを戻す動作をブラウザ標準機能で満たす。
- 構成要素:
  - 見出し（`<h2>`）: `メモを削除`（`<dialog aria-labelledby={...}>` で関連付け）
  - 確認文（`<p>`）: `「${title}」を削除しますか？この操作は取り消せません。`（`<dialog aria-describedby={...}>` で関連付け）
  - ボタン: 「キャンセル」（`<button type="button">`）と「削除する」（危険操作として明確な見た目にする）
- `onClose` イベントでダイアログの開閉状態を親と同期させ、Esc キーで閉じた場合も「キャンセル」と同じくメモを残す。
- テスト（jsdom）: jsdom は `HTMLDialogElement.prototype.showModal` / `close` を持たないため、`mobile-menu.test.tsx` と同様にテスト内で `open` 属性と `close` イベントを模倣して検証し、実際の Esc キーとフォーカス復帰は開発サーバーのブラウザで確認する。

### D4. コンポーネント分割とレイアウト（`components/tools/notepad/`）

1 ファイル 1 コンポーネントおよび約 150 行以下の規約に従い、以下の 4 ファイル（barrel `index.ts` は作らない）に分ける:

- `notepad.tsx`（`Notepad` / 内部の `NotepadWorkspace`）:
  - 状態（`notes`, `selectedId`, `query`, `deleteTargetId`）と `useAutoSave` を管理する。
  - 新規作成時: `createNote(notes, Date.now())` が成功したら `query` を `''` に戻し、`selectedId` を新メモの ID にして、タイトル入力欄の ref にフォーカスを移す（DOM 反映後にフォーカスが当たるよう `flushSync` または `requestAnimationFrame` / `useEffect` で制御し、テストでも即座に検証できるよう制御する）。
  - 削除確定時: 対象を削除した上で、残りのうち現在の絞り込み表示中の先頭（空なら全体の先頭、0 件なら `null`）へ `selectedId` を移す。
  - `.txt` ダウンロード: `Blob`（`text/plain;charset=utf-8`）+ `URL.createObjectURL` + 一時 `<a download>` でブラウザ内生成する（`markdown-preview.tsx` の `downloadMarkdown` と同じ方式）。
- `note-list-pane.tsx`（`NoteListPane`）:
  - 検索入力欄（`<label>`「メモを検索」付き、`placeholder="検索"` または空でも可）と「新しいメモを作成」`IconButton`（`<PlusIcon />`, `variant="primary"`）。
  - 30 件上限時は「メモは 30 件まで作成できます。」を表示し作成ボタンを `disabled` にする。
  - 一覧（`<ul>`）: 各項目はメモを選択する `<button type="button">` とし、`aria-current={isSelected ? 'true' : undefined}` と選択中の強調スタイルを付ける。メモ 0 件時は「メモはまだありません。」、検索結果 0 件時は「一致するメモはありません。」を表示する。
- `note-editor-pane.tsx`（`NoteEditorPane`）:
  - 未選択（0 件）時は「新しいメモを作成してください。」のみ表示し、タイトル・本文の入力欄を出さない。
  - 選択中ヘッダー行: 左側に文字数・行数（「`<N>`文字・`<M>`行」）と自動保存エラー領域（`<p aria-live="polite" className="text-sm text-red-700 dark:text-red-400">`，失敗時のみ「自動保存できません。再読み込みすると入力が消えます。」を表示）、右側に `CopyButton`（`label="本文をコピー"`）・ダウンロード `IconButton`（`label="テキストをダウンロード"`, `<DownloadIcon />`, `variant="outline"`）・削除 `IconButton`（`label={`「${displayTitle}」を削除`}`, `<TrashIcon />`, `variant="outline"`）。
  - タイトル入力欄（`<label>`「タイトル」、`maxLength={MAX_TITLE_LENGTH}`）と本文入力欄（`<label>`「本文」、`<textarea>`）。
- `delete-confirm-dialog.tsx`（`DeleteConfirmDialog`）: D3 の確認ダイアログ。

**画面の収まりとレスポンシブ配置（1470×800 対応）:**

- 外枠: `flex flex-col gap-4 lg:min-h-160 lg:flex-1 lg:flex-row lg:gap-6 lg:contain-size`
  - `markdown-preview.tsx` と同じ `lg:min-h-160`（640px）と `lg:contain-size` を使い、`1470×800` でページ全体の縦スクロールを防ぎ、高い画面（`1470×1100`）では下端まで伸び、低い画面（`1470×700`）では最低高さを保つ。
- 左ペイン（一覧）: `flex flex-col gap-2 lg:w-72 lg:shrink-0 lg:min-h-0`
  - 一覧 `<ul>`: `max-h-56 overflow-y-auto lg:max-h-none lg:min-h-0 lg:flex-1`（狭い画面では高さを抑えて縦並びを使いやすくし、広い画面では残りの高さいっぱいに広げて内部スクロール）。
- 右ペイン（編集）: `flex min-w-0 flex-1 flex-col gap-2 lg:min-h-0`
  - 本文 `<textarea>`: `h-80 w-full resize-none lg:h-auto lg:min-h-0 lg:flex-1`（狭い画面では固定高さ、広い画面では下端まで伸ばして内部スクロール）。

### D5. ツール登録手順の維持

- ツール登録は `components/tools/registry.ts` の `tools` 配列末尾に 1 エントリ（`slug: 'notepad'`, `name: 'メモ帳'`, `description: '...'`, `storage: 'localStorage'`, `component: Notepad`）を追加するのみで完結させる。
- トップページのカード一覧・サイドバー・モバイルメニュー・`/tools/notepad` ページ・静的エクスポートの `generateStaticParams` は既存の仕組みから自動で生成される。

## Risks / Trade-offs

- [`localStorage` の容量上限超過により保存が失敗する可能性] → `useAutoSave` が `writeJson` の戻り値 `false` を検知して `aria-live="polite"` で警告を表示し、メモリ上の編集・コピー・`.txt` ダウンロード・不要メモの削除はそのまま継続できる。
- [`useAutoSave` の移動で既存ツール（Markdownプレビュー）が影響を受ける可能性] → インターフェースの互換性を保ったまま型をジェネリック化し、移動後の `use-auto-save.test.tsx` と既存の `markdown-preview.test.tsx` の両方で動作を検証する。
- [jsdom では `<dialog>` の Esc キーやフォーカス復帰がブラウザと完全に同じには動かない] → テストでは `showModal` / `close` をモックして開閉と状態遷移を検証し、実ブラウザ（開発サーバー）で Esc キーによる閉じ・フォーカス復帰を手動確認する。

## Migration Plan

- 新規ツールの追加と内部フック `useAutoSave` の移動のみであり、既存ツールの `localStorage` キー（`toolbox:markdown-preview:draft` 等）や保存形式は一切変更しない。
- ロールバックが必要な場合は PR の revert で安全に元に戻せる。
