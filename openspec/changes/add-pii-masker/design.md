# Design

## Context

- 動機と要件は `proposal.md` および `specs/` を参照する。
- データ方針により、入力・出力・カスタム語句・設定のいずれも `localStorage` に保存せず、外部通信も行わない（`storage: 'none'`）。
- 依存パッケージは追加せず、ブラウザ標準の正規表現・文字列処理と既存共通部品（`OutputView`・`CopyButton`）だけで実装する。
- デスクトップ幅 `1470×800` でページ全体の縦スクロールなしに収まり、高い画面（`1470×1100`）では入力欄・出力欄を下端まで広げる（`toolbox-shell`）。

## Goals / Non-Goals

**Goals:**

- 順次置換による二重置換・ラベル再一致を防ぎ、同一値に一貫した連番ラベルを割り当てる
- 正規表現の誤検知（時刻・不正 IP・非カード数字列・OS 共有ディレクトリ）とバックトラッキング（ReDoS）を抑える
- 1470×800 の画面で操作・入力・カスタム語句・出力をすべて縦スクロールなしで扱える配置にする

**Non-Goals:**

- NLP / 形態素解析による固有名詞の自動推定
- 置換結果からの復元（対応表の保持・書き出し）

## Decisions

### D1. 1 パス・スパン解決方式の検出・置換エンジン（`lib/tools/pii-mask.ts`）

- 型定義と定数:
  - `MaskCategory = 'email' | 'phone' | 'ip' | 'apiKey' | 'auth' | 'creditCard' | 'pathUser' | 'custom'`
  - `BuiltInMaskCategory = Exclude<MaskCategory, 'custom'>`
  - `MaskStyle = 'numbered' | 'label' | 'asterisks'`
  - `MaskOptions = { enabled: Record<BuiltInMaskCategory, boolean>; style: MaskStyle; customKeywords: string }`
  - `MaskResult = { output: string; totalCount: number; counts: Record<MaskCategory, number> }`
  - `MAX_CUSTOM_KEYWORDS = 50`
  - `CATEGORY_LABELS`: 件数内訳表示用の日本語ラベル（メール・電話番号・IP・API キー・認証情報・カード番号・ユーザー名・カスタム）
  - `CATEGORY_TOKENS`: 置換ラベル用の大文字トークン（`EMAIL`・`PHONE`・`IP`・`API_KEY`・`AUTH`・`CARD`・`USER`・`CUSTOM`）
- 処理手順（順次 `.replace()` を使わない理由: 先に置換した `[EMAIL_1]` や `https://user:pass@host` に対して後続の検出器が再一致・重複するのを防ぐため）:
  1. 有効な検出器とカスタム語句（改行分割・`trim()`・空行除去・重複除去・先頭 `MAX_CUSTOM_KEYWORDS` 件・長さ降順）から候補スパン `{ start, end, category, rawValue, priority }` をすべて収集する。
  2. 優先順位（`auth` > `apiKey` > `email` > `creditCard` > `ip` > `phone` > `pathUser` > `custom`）、同一優先度では長さ降順・開始位置昇順に並べ、すでに採用したスパンと重ならない候補だけを採用する。
  3. 採用スパンを開始位置昇順に並べ、1 回の走査で `output` を組み立てつつ `counts` と `totalCount` を集計する。`style === 'numbered'` では種別ごとの `Map<string, number>` により同一 `rawValue` に同じ番号（1 始まり）を割り当てる。
- 各検出器の誤検知防止ルール:
  - **メールアドレス (`email`)**: 一般的な `local@domain.tld` 形式を英数字・記号境界付きで検出する。
  - **電話番号 (`phone`)**: 日本の固定・携帯（先頭 `0`・数字 10〜11 桁、ハイフン区切りまたは連続）と国際番号（`+` 付き・数字 10〜15 桁）に限定する。前後に数字が続く文字列（長い ID 等）は除外する。
  - **IPv4 (`ip`)**: 前後に数字・ドットが続かない 4 オクテットのドット区切りを拾い、各オクテットが `0..255` かつ余計な桁でないことを検証する（`1.2.3.4.5` や `999.1.1.1` を除外）。
  - **IPv6 (`ip`)**: コロン区切り候補を抽出し、純粋関数 `isValidIpv6` でグループ数・`::` 出現回数・16 進数 1〜4 桁を検証する（時刻 `12:34:56` を除外）。
  - **クレジットカード (`creditCard`)**: 先頭が `0` 以外・区切り除去後 13〜19 桁の数字列を抽出し、純粋関数 `isValidLuhn` で Luhn チェックサムが通るものだけを採用する。
  - **API キー (`apiKey`)**: 主要プロバイダのプレフィックス形式（`sk-`, `pk_live_`, `pk_test_`, `rk_live_`, `rk_test_`, `ghp_`/`gho_`/`ghu_`/`ghs_`/`ghr_`, `github_pat_`, `AKIA`, `AIza`, `xox[baprs]-`）および `api_key` / `apikey` / `access_key` / `secret_key` / `client_secret` などの代入（`=` または `:`）の値部分のみを置換する。キー名や引用符は残す。
  - **認証トークン・秘密鍵 (`auth`)**: PEM 秘密鍵ブロック（`-----BEGIN ... PRIVATE KEY-----`〜`-----END ... PRIVATE KEY-----` 全体）、JWT（`eyJ...` の 3 セグメント）、`Bearer <token>` のトークン値部分のみ、認証情報付き URL（`scheme://user:pass@` の `user:pass` 部分のみ）、`password` / `passwd` / `secret` / `token` の代入（`=` または `:`）の値部分のみ。ネストした量指定子を使わず線形時間で動作させる。
  - **パス中のユーザー名 (`pathUser`)**: `/Users/<name>`・`/home/<name>`・`[A-Za-z]:[\\/]Users[\\/]<name>` の `<name>` 部分のみをスパンとして抽出する。`Shared` / `Public` / `Default` / `All Users`（大小文字無視）は除外する。
  - **カスタム語句 (`custom`)**: 正規表現を使わず `indexOf` のループで完全一致検索する（メタ文字エスケープ漏れや ReDoS を防ぐ）。同一語句の長い順マッチと既存スパンとの重複判定により、`サンプル株式会社` が `サンプル` より優先される。
- 検討した他の方法: `string.replace` を種別ごとに連続適用する方法。URL 内のメール・認証情報や、置換後のラベル文字列に後続パターンが誤反応しやすいため採らない。

### D2. コンポーネント分割とレイアウト（`components/tools/pii-masker/`）

1 ファイル 1 コンポーネントおよび約 150 行以下の規約に従い、以下の 2 ファイルに分ける（barrel `index.ts` は作らない）:

- `mask-options-bar.tsx`（`MaskOptionsBar`）:
  - 7 種の検出対象チェックボックス群（`<fieldset>` + `<legend>`）と、置換形式 `<select>`（`連番ラベル` / `種別ラベル` / `伏せ字`）をコンパクトに並べる。
  - 値は親から受け取り、変更時はコールバックで即座に通知する。
- `pii-masker.tsx`（`PiiMasker`）:
  - 状態は `input`、`options`（既定は 7 種すべて ON、`style: 'numbered'`、`customKeywords: ''`）を `useState` のみで持つ。`localStorage` へは一切読み書きしない。
  - 大きなログ入力時の打鍵遅延を防ぐため、`useDeferredValue` を経由した値で `maskText` を `useMemo` 計算する。
  - 件数表示テキストは `aria-live="polite"` で読み上げられるようにし、置換 1 件以上なら `N件を置換（種別 件数・…）`、入力ありで 0 件なら `検出された項目はありません。`、入力空なら空文字列とする。
  - 出力欄には既存の `OutputView`、コピーには `CopyButton`（`label="マスキング結果をコピー"`）を使う。
  - 入力見出しの行に「クリア」ボタン（`disabled={input === ''}`）を置く。

**画面の収まりとレスポンシブ配置（1470×800 対応）:**

- 全体枠: `flex flex-col gap-3 lg:min-h-160 lg:flex-1 lg:contain-size`（上段にコンパクトな `MaskOptionsBar`、下段に 2 列エリア `flex flex-col gap-4 lg:grid lg:min-h-0 lg:flex-1 lg:grid-cols-2 lg:gap-x-6`）。
- 左列（入力 + カスタム語句）: `flex min-w-0 flex-col gap-2 lg:min-h-0`
  - 入力 `<textarea>`: `h-72 w-full resize-none font-mono text-sm lg:h-auto lg:min-h-0 lg:flex-1`
  - カスタム語句 `<textarea>`: `rows={2}` の固定高さ（`resize-none`）で左列の下部に置く（説明は簡潔なラベル「カスタム語句（1行1語句・最大50件）」で示す）。
- 右列（出力）: `flex min-w-0 flex-col gap-1 lg:min-h-0`
  - 見出し行（`min-h-9`）に「出力」、件数サマリー（`aria-live="polite"`）、`CopyButton`。
  - `OutputView`: `className="h-96 lg:h-auto lg:min-h-0 lg:flex-1"`。
- 幅 1024px 未満では縦 1 列に並び、横スクロールを発生させない。

### D3. ツールレジストリ登録

- 既存の登録手順どおり、`components/tools/registry.ts` の `tools` 配列の `id-generator` の直後に 1 エントリ（`slug: 'pii-masker'`, `name: '個人情報マスキング'`, `storage: 'none'`, `component: PiiMasker`）を追加するだけにする。
- トップページの一覧・サイドバー・モバイルメニュー・`/tools/pii-masker` ページ・`generateStaticParams` はすべて登録情報から自動導出される。

## Risks / Trade-offs

- [正規表現による検出には取りこぼし（日本語氏名・住所・独自形式トークン等）や稀な誤検知が残る] → カスタム語句欄と種別ごとの ON/OFF・件数内訳表示で補完し、ユーザーが貼り付け前に目視確認できるよう元テキストと結果を左右に並べて見比べる構成にする。
- [巨大テキストでの再計算コスト] → 線形時間正規表現・`indexOf` 検索・`useDeferredValue` を組み合わせ、入力操作の応答性を維持する。
- [PEM 秘密鍵ブロックなど複数行にまたがる要素の連番] → 単一スパンとして扱うため、同一秘密鍵が複数回出現しても同じ `[AUTH_1]` が割り当てられる。

## Migration Plan

- 新規ツールの追加のみであり、既存ツールや `localStorage` の既存データへの影響はない。
- ロールバックが必要な場合は PR の revert で安全に元に戻せる。
