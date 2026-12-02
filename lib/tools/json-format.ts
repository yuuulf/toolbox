export type JsonIndent = 2 | 4 | 'tab'

export type JsonResult =
  | { ok: true; output: string }
  | { ok: false; kind: 'empty' }
  | {
      ok: false
      kind: 'syntax'
      /** ブラウザ（JS エンジン）が返したエラーメッセージ */
      error: string
      /** 1 始まり。エラーメッセージから位置が取れたときだけ入る */
      line?: number
      column?: number
    }

export function formatJson(input: string, indent: JsonIndent): JsonResult {
  return transform(input, indent === 'tab' ? '\t' : ' '.repeat(indent))
}

export function minifyJson(input: string): JsonResult {
  return transform(input, null)
}

// 構文の確認とエラーの位置は JSON.parse に任せ、出力は入力の字句を並べ直して作る。
// 値に変換してから書き出すと、大きな整数の桁・1.0 などの表記・文字列のエスケープ・重なったキーが変わってしまうため
function transform(input: string, indent: string | null): JsonResult {
  if (input.trim() === '') return { ok: false, kind: 'empty' }
  try {
    JSON.parse(input)
  } catch (e) {
    const error = e instanceof Error ? e.message : String(e)
    return { ok: false, kind: 'syntax', error, ...findPosition(error, input) }
  }
  return { ok: true, output: writeTokens(tokenize(input), indent) }
}

const WHITESPACE = new Set([' ', '\t', '\n', '\r'])
const PUNCTUATION = new Set(['{', '}', '[', ']', ',', ':'])

/**
 * JSON.parse が通った入力を、文字列・記号・それ以外の値（数値・true・false・null）の字句に区切る。
 * 長い文字列で正規表現のバックトラックが起きないよう、1文字ずつ進める
 */
function tokenize(input: string): string[] {
  const tokens: string[] = []
  let i = 0
  while (i < input.length) {
    const char = input[i]
    if (WHITESPACE.has(char)) {
      i++
    } else if (PUNCTUATION.has(char)) {
      tokens.push(char)
      i++
    } else if (char === '"') {
      let end = i + 1
      while (input[end] !== '"') end += input[end] === '\\' ? 2 : 1
      tokens.push(input.slice(i, end + 1))
      i = end + 1
    } else {
      let end = i + 1
      while (
        end < input.length &&
        !WHITESPACE.has(input[end]) &&
        !PUNCTUATION.has(input[end])
      ) {
        end++
      }
      tokens.push(input.slice(i, end))
      i = end
    }
  }
  return tokens
}

/** 字句を書き出す。indent が null なら圧縮、それ以外は JSON.stringify と同じ形で整形する */
function writeTokens(tokens: string[], indent: string | null): string {
  if (indent === null) return tokens.join('')
  let output = ''
  let depth = 0
  const newline = () => '\n' + indent.repeat(depth)
  for (let i = 0; i < tokens.length; i++) {
    const token = tokens[i]
    if (token === '{' || token === '[') {
      const next = tokens[i + 1]
      // 空の {} / [] は改行せずに続けて書く
      if (next === (token === '{' ? '}' : ']')) {
        output += token + next
        i++
      } else {
        depth++
        output += token + newline()
      }
    } else if (token === '}' || token === ']') {
      depth--
      output += newline() + token
    } else if (token === ',') {
      output += ',' + newline()
    } else if (token === ':') {
      output += ': '
    } else {
      output += token
    }
  }
  return output
}

// JSON.parse のエラーメッセージはエンジンごとに形式が違うため、取れる場合だけ位置を返す。
//   V8:      "... at position 7 (line 1 column 8)"（古い版は position のみ）
//   Firefox: "... at line 1 column 8 of the JSON data"
//   Safari:  位置情報なし
function findPosition(
  message: string,
  input: string,
): { line?: number; column?: number } {
  const lineColumn = /line (\d+) column (\d+)/.exec(message)
  if (lineColumn) {
    return { line: Number(lineColumn[1]), column: Number(lineColumn[2]) }
  }
  const position = /position (\d+)/.exec(message)
  if (position) {
    return toLineColumn(input, Number(position[1]))
  }
  return {}
}

function toLineColumn(
  input: string,
  offset: number,
): { line: number; column: number } {
  const before = input.slice(0, offset).split('\n')
  return { line: before.length, column: before[before.length - 1].length + 1 }
}
