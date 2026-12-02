# Design

## Context

- テキスト差分（`lib/tools/text-diff.ts`）: `compareTexts` は行単位の差分（Myers）を取り、連続した削除と追加の塊を先頭から組にして、組ごとにすぐ `diffLine`（書記素単位の Myers）を呼ぶ。1行が `MAX_LINE_GRAPHEMES = 1000` を超える組だけは強調しない。計算は `text-diff.tsx` の `useMemo` の中で同期的に行い、`useDeferredValue` でも1回の計算は中断できない
- 計測（Node、レビュー時）: 行単位の比較は 5,000 行どうしでも約 0.2 秒以内。1,000 文字の組 200 組で約 2 秒、1,000 組で約 10 秒。時間の大半は文字単位の比較
- 表示の切り替え（`components/tools/markdown-preview/view-mode-switch.tsx`）: `role="radiogroup"` の中の3つの `<button role="radio">`。どれも Tab で止まり、矢印キーは効かない。置き場所は表示によって変わる（「入力のみ」では入力欄の見出しの行、それ以外ではプレビューの見出しの行。`markdown-preview.tsx`）
- UUID/パスワード生成（`components/tools/id-generator.tsx`）: 入力欄の文字列を `Number()` にして、空でない・整数・範囲内かをコンポーネントの中で判定している。lib の `generateUuids` / `generatePassword` / `isPasswordOptions` にも同じ範囲の判定がある

## Goals / Non-Goals

**Goals:**
- 文字単位の比較にかかる時間に、入力の内容によらない上限を設ける
- 表示の切り替えを、WAI-ARIA のラジオグループの一般的なキーボード操作にそろえる
- UUID/パスワード生成の入力の判定を lib にまとめ、node 環境でテストする

**Non-Goals:**
- 差分のアルゴリズムの変更、Web Worker の導入
- UUID/パスワード生成の画面・文言の変更

## Decisions

### D1. 文字単位の比較は、組の書記素の数の合計で一括して可否を決める

- `compareTexts` を2段にする。まず行単位の差分から行の並び（共通・組・削除だけ・追加だけ）を作り、組の書記素の数（変更前と変更後の合計）を数える。合計が `MAX_PAIR_GRAPHEMES_TOTAL = 20000` 以下なら各組で `diffLine` を呼び、超えたらすべての組を行全体の変更（今の 1,000 文字超えと同じ形）にする
- 書記素は組ごとに1回だけ分割し、数えるときと `diffLine` で使い回す。合計が上限を超えた時点で数えるのをやめる
- 結果型の成功側に `charDiffSkipped: boolean` を足す。1行 1,000 文字を超えて個別に強調しない組では立てない（今までどおり案内は出さない）
- 上限の根拠: 1つの組の比較は最悪で（長さの合計）×（違いの数）に比例する。合計 20,000 文字なら、最悪の 1,000 文字どうしの組 10 組で、計測から約 0.1 秒の見込み。短い組がたくさんある場合はさらに軽い
- 代替案:
  - 上限までの組だけ強調し、残りは強調しない → 強調のない組を「中が変わっていない」と誤解しやすい（proposal で決定）
  - 組の数の上限 → 短い行が多いだけの入力まで強調をやめてしまう。重さは文字数で決まるので文字数で切る
  - Web Worker → 構成が大きく変わる（Out of scope）

### D2. 案内は比較結果の見出しの行の既存の読み上げ領域に出す

- `text-diff.tsx` の `resultMessage` で、`ok && !identical && charDiffSkipped` のとき「行が長いため、変わった文字の強調を省略しました。」を返す。見出しの行の `aria-live="polite"` の `<p>` にそのまま出るので、新しい行や領域は作らない

### D3. 表示の切り替えは roving tabindex にし、矢印キーで選ぶ

- 選んでいるボタンだけ `tabIndex={0}`、ほかは `-1` にする。グループの `onKeyDown` で、`ArrowRight` / `ArrowDown` は次、`ArrowLeft` / `ArrowUp` は前（端では反対側へ戻る）を `onChange` し、`preventDefault` でページのスクロールを止める。Enter / Space は今までどおりボタンのクリックとして効く
- 選んだ表示のボタンへフォーカスを移す。「入力のみ」との間の切り替えでは、切り替えの部品の置き場所が変わって作り直されるため、`markdown-preview.tsx` で「切り替えの中にフォーカスがある状態で選び直した」ことを覚えておき、作り直された部品が表示されたときに、選んでいるボタンへフォーカスを移す。マウスで選んだときも同じ扱いにする（今は置き場所が変わるとフォーカスが `<body>` に落ちている）
- 代替案: `<input type="radio">` に置き換える → 矢印キーはブラウザが扱うが、今のボタンの見た目を作り直す必要があり、置き場所が変わるときのフォーカスの問題は残る

### D4. 入力欄の文字列の判定を lib の関数にする

- `lib/tools/id-generate.ts` に `parseUuidCount(text: string): number | null` と `parsePasswordLength(text: string): number | null` を足す。空・空白だけ・整数でない・範囲外は `null`。範囲の判定は既存の `isValidLength` と、UUID の個数の判定（`generateUuids` の中のもの）を関数にして共有する
- `id-generator.tsx` の `isValidCount` / `isValidLength` の計算と `handleLengthChange` の判定を、これらの関数に置き換える。表示・文言・保存の振る舞いは変えない

## Risks / Trade-offs

- [上限 20,000 文字は、行の長い文章の比較では強調が消えやすい] → 案内を出すので、強調がないことは誤解されない。必要なら、比べる範囲を分けて入力すればよい
- [20,000 文字でも端末によっては遅い] → 計測で約 0.1 秒の見込み。手動確認で、遅い端末を想定して確かめる（Chrome の CPU の速度制限）
- [置き場所が変わるときのフォーカスの移し方が、ほかの操作のフォーカスを奪う] → 切り替えの中にフォーカスがあったときだけ移す。テストで、入力欄にフォーカスがあるときは移さないことを確かめる
