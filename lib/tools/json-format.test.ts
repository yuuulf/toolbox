import { afterEach, describe, expect, it, vi } from 'vitest'
import { formatJson, minifyJson } from './json-format'

const SAMPLE = '{"a":1,"b":[true,null]}'

afterEach(() => {
  vi.restoreAllMocks()
})

describe('formatJson', () => {
  it('2スペースで整形する', () => {
    expect(formatJson(SAMPLE, 2)).toEqual({
      ok: true,
      output: '{\n  "a": 1,\n  "b": [\n    true,\n    null\n  ]\n}',
    })
  })

  it('4スペースで整形する', () => {
    const result = formatJson(SAMPLE, 4)
    expect(result.ok && result.output.split('\n')[1]).toBe('    "a": 1,')
  })

  it('タブで整形する', () => {
    const result = formatJson(SAMPLE, 'tab')
    expect(result.ok && result.output.split('\n')[1]).toBe('\t"a": 1,')
    expect(result.ok && result.output.split('\n')[3]).toBe('\t\ttrue,')
  })
})

describe('minifyJson', () => {
  it('空白と改行を除いた1行にする', () => {
    expect(minifyJson('{\n  "a": 1,\n  "b": [ true, null ]\n}\n')).toEqual({
      ok: true,
      output: SAMPLE,
    })
  })
})

describe('値の表記を変えない', () => {
  it('大きな整数の桁を変えない', () => {
    expect(formatJson('{"id":12345678901234567890}', 2)).toEqual({
      ok: true,
      output: '{\n  "id": 12345678901234567890\n}',
    })
  })

  it('小数と指数の表記を変えない', () => {
    expect(minifyJson('[1.0, 1e2, -0.50]')).toEqual({
      ok: true,
      output: '[1.0,1e2,-0.50]',
    })
  })

  it('文字列のエスケープを書き換えない', () => {
    expect(minifyJson('{"a":"\\u3042\\/"}')).toEqual({
      ok: true,
      output: '{"a":"\\u3042\\/"}',
    })
  })

  it('同じキーが重なっても両方残す', () => {
    expect(minifyJson('{"a":1,"a":2}')).toEqual({
      ok: true,
      output: '{"a":1,"a":2}',
    })
  })

  it('エスケープした " と \\ や、空白・記号を含む文字列をそのまま残す', () => {
    const input = '{ "k": "a \\" b \\\\", "s": "[x]: {y}, z" }'
    expect(minifyJson(input)).toEqual({
      ok: true,
      output: '{"k":"a \\" b \\\\","s":"[x]: {y}, z"}',
    })
  })

  it('最上位が数値・文字列・リテラルだけでも出力する', () => {
    expect(formatJson(' 12345678901234567890 ', 2)).toEqual({
      ok: true,
      output: '12345678901234567890',
    })
    expect(minifyJson('"a b"')).toEqual({ ok: true, output: '"a b"' })
    expect(minifyJson('null')).toEqual({ ok: true, output: 'null' })
  })

  it('空の配列とオブジェクトは続けて書き、入れ子は字下げする', () => {
    expect(formatJson('{"a":[],"b":{},"c":[1,{"d":null}]}', 2)).toEqual({
      ok: true,
      output:
        '{\n  "a": [],\n  "b": {},\n  "c": [\n    1,\n    {\n      "d": null\n    }\n  ]\n}',
    })
  })
})

describe('JSON.stringify と同じ見た目', () => {
  const INPUTS = [
    SAMPLE,
    '{"a":{"b":{"c":[1,2,{"d":[]}]}},"e":"日本語","f":-1.5,"g":{}}',
    '[[],[[]],{"x":[{}]}]',
    '[ 1 , "two" , false , null , { "k" : [ ] } ]',
  ]

  it.each([2, 4, 'tab'] as const)(
    'インデント %s の整形が一致する',
    (indent) => {
      for (const input of INPUTS) {
        const expected = JSON.stringify(
          JSON.parse(input),
          null,
          indent === 'tab' ? '\t' : indent,
        )
        expect(formatJson(input, indent)).toEqual({
          ok: true,
          output: expected,
        })
      }
    },
  )

  it('圧縮が一致し、整形・圧縮の出力を読み直すと元の値になる', () => {
    for (const input of INPUTS) {
      const value: unknown = JSON.parse(input)
      expect(minifyJson(input)).toEqual({
        ok: true,
        output: JSON.stringify(value),
      })
      for (const result of [formatJson(input, 2), minifyJson(input)]) {
        expect(result.ok && JSON.parse(result.output)).toEqual(value)
      }
    }
  })
})

describe('不正な入力', () => {
  it('構文エラーではエラーと位置を返す', () => {
    const result = formatJson('{"a":1,}', 2)
    expect(result).toMatchObject({
      ok: false,
      kind: 'syntax',
      line: 1,
      column: 8,
    })
    expect(
      result.ok === false && result.kind === 'syntax' && result.error,
    ).not.toBe('')
  })

  it('複数行の入力では行と列を返す', () => {
    expect(minifyJson('{\n  "a": 1,\n}')).toMatchObject({
      ok: false,
      kind: 'syntax',
      line: 3,
      column: 1,
    })
  })

  it('position だけのメッセージ（古い V8）からも行と列を求める', () => {
    vi.spyOn(JSON, 'parse').mockImplementation(() => {
      throw new SyntaxError('Unexpected token } in JSON at position 12')
    })
    expect(formatJson('{\n  "a": 1,\n}', 2)).toMatchObject({
      line: 3,
      column: 1,
    })
  })

  it('位置が取れないメッセージ（Safari など）では行と列を返さない', () => {
    vi.spyOn(JSON, 'parse').mockImplementation(() => {
      throw new SyntaxError("JSON Parse error: Expected '}'")
    })
    const result = formatJson('{"a":1,}', 2)
    expect(result).toMatchObject({ ok: false, kind: 'syntax' })
    expect(result).not.toHaveProperty('line')
  })

  it('空入力はエラーではなく empty として返す', () => {
    expect(formatJson('', 2)).toEqual({ ok: false, kind: 'empty' })
    expect(minifyJson('  \n\t ')).toEqual({ ok: false, kind: 'empty' })
  })
})
