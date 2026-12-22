import { describe, expect, it } from 'vitest'
import type { MaskOptions } from './pii-mask'
import {
  DEFAULT_MASK_OPTIONS,
  MAX_CUSTOM_KEYWORDS,
  formatMaskSummary,
  maskText,
  parseCustomKeywords,
} from './pii-mask'

function optionsWith(overrides: Partial<MaskOptions> = {}): MaskOptions {
  return {
    ...DEFAULT_MASK_OPTIONS,
    ...overrides,
    enabled: {
      ...DEFAULT_MASK_OPTIONS.enabled,
      ...overrides.enabled,
    },
  }
}

describe('maskText - 基本検出', () => {
  it('空文字のときは空の結果を返す', () => {
    const result = maskText('', DEFAULT_MASK_OPTIONS)
    expect(result.output).toBe('')
    expect(result.totalCount).toBe(0)
  })

  it('メールアドレスと日本の電話番号・国際電話番号を置換する', () => {
    const result = maskText(
      '連絡先: alice@example.com / 090-1234-5678 / 03-1234-5678 / 08012345678 / +81-90-1234-5678',
      DEFAULT_MASK_OPTIONS,
    )
    expect(result.output).toBe(
      '連絡先: [EMAIL_1] / [PHONE_1] / [PHONE_2] / [PHONE_3] / [PHONE_4]',
    )
    expect(result.counts.email).toBe(1)
    expect(result.counts.phone).toBe(4)
  })

  it('IPv4 と IPv6 を置換し、時刻・バージョン番号・不正な IP は残す', () => {
    const result = maskText(
      '192.168.1.10 / 2001:db8::1 / ::1 / 12:34:56 / 1.2.3.4.5 / 999.1.1.1 / 01.02.03.04',
      DEFAULT_MASK_OPTIONS,
    )
    expect(result.output).toBe(
      '[IP_1] / [IP_2] / [IP_3] / 12:34:56 / 1.2.3.4.5 / 999.1.1.1 / 01.02.03.04',
    )
    expect(result.counts.ip).toBe(3)
  })

  it('API キーのプレフィックス形式と代入の値部分を置換し、キー名は残す', () => {
    const result = maskText(
      'api_key=my_secret_value_1234\nkey: "another_secret"\nsk-1234567890abcdefghij\nghp_1234567890abcdefghij',
      DEFAULT_MASK_OPTIONS,
    )
    expect(result.output).toBe(
      'api_key=[API_KEY_1]\nkey: "another_secret"\n[API_KEY_2]\n[API_KEY_3]',
    )
    expect(result.counts.apiKey).toBe(3)
  })

  it('認証トークン・秘密鍵・認証付き URL の資格情報のみを置換する', () => {
    const jwt = 'eyJhbGciOiJIUzI1NiJ9.eyJzdWIiOiIxIn0.signature1234'
    const pem =
      '-----BEGIN RSA PRIVATE KEY-----\nMIIEowIBAAKCAQEA\n-----END RSA PRIVATE KEY-----'
    const result = maskText(
      `Authorization: Bearer ${jwt}\nhttps://alice:secret@example.com/path\n${pem}\npassword="myPassword123"`,
      DEFAULT_MASK_OPTIONS,
    )
    expect(result.output).toBe(
      'Authorization: Bearer [AUTH_1]\nhttps://[AUTH_2]@example.com/path\n[AUTH_3]\npassword="[AUTH_4]"',
    )
    expect(result.counts.auth).toBe(4)
  })

  it('クレジットカード番号を Luhn 検証付きで置換し、不正な番号は残す', () => {
    const validVisa = '4111-1111-1111-1111'
    const invalidNumber = '4111-1111-1111-1112'
    const result = maskText(
      `ok=${validVisa} ng=${invalidNumber}`,
      DEFAULT_MASK_OPTIONS,
    )
    expect(result.output).toBe(`ok=[CARD_1] ng=${invalidNumber}`)
    expect(result.counts.creditCard).toBe(1)
  })

  it('パス中のユーザー名だけを置換し、共有ディレクトリは除外する', () => {
    const result = maskText(
      '/Users/alice/app /home/bob/work C:\\Users\\carol\\file /Users/Shared/data /Users/Public/docs C:\\Users\\All Users\\cfg',
      DEFAULT_MASK_OPTIONS,
    )
    expect(result.output).toBe(
      '/Users/[USER_1]/app /home/[USER_2]/work C:\\Users\\[USER_3]\\file /Users/Shared/data /Users/Public/docs C:\\Users\\All Users\\cfg',
    )
    expect(result.counts.pathUser).toBe(3)
  })
})

describe('maskText - 優先順位・表記形式・切り替え', () => {
  it('連番ラベルで同じ値に同じ番号を割り当て、別値には次の番号を振る', () => {
    const result = maskText(
      'a@example.com と b@example.com と a@example.com',
      DEFAULT_MASK_OPTIONS,
    )
    expect(result.output).toBe('[EMAIL_1] と [EMAIL_2] と [EMAIL_1]')
    expect(result.totalCount).toBe(3)
  })

  it('種別ラベル形式と伏せ字形式へ切り替えられる', () => {
    const input = 'a@example.com と b@example.com'
    expect(maskText(input, optionsWith({ style: 'label' })).output).toBe(
      '[EMAIL] と [EMAIL]',
    )
    expect(maskText(input, optionsWith({ style: 'asterisks' })).output).toBe(
      '**** と ****',
    )
  })

  it('一部の検出対象をオフにするとその種別は残る', () => {
    const result = maskText(
      'alice@example.com 192.168.1.1',
      optionsWith({ enabled: { ...DEFAULT_MASK_OPTIONS.enabled, ip: false } }),
    )
    expect(result.output).toBe('[EMAIL_1] 192.168.1.1')
    expect(result.counts.ip).toBe(0)
    expect(result.counts.email).toBe(1)
  })

  it('すべてオフでカスタム語句も空なら入力がそのまま出力される', () => {
    const input = 'alice@example.com 090-1234-5678 192.168.1.1'
    const result = maskText(
      input,
      optionsWith({
        enabled: {
          email: false,
          phone: false,
          ip: false,
          apiKey: false,
          auth: false,
          creditCard: false,
          pathUser: false,
        },
      }),
    )
    expect(result.output).toBe(input)
    expect(result.totalCount).toBe(0)
  })
})

describe('カスタム語句とサマリー表示', () => {
  it('空行・空白行を無視し重複を除いて先頭50件までを長い順に返す', () => {
    const many = Array.from({ length: 60 }, (_, i) => `word${i}`).join('\n')
    expect(parseCustomKeywords(many)).toHaveLength(MAX_CUSTOM_KEYWORDS)
    expect(
      parseCustomKeywords('  \n\nサンプル\nサンプル\nサンプル株式会社\n'),
    ).toEqual(['サンプル株式会社', 'サンプル'])
  })

  it('長いカスタム語句を優先して置換し、正規表現のメタ文字も安全に扱う', () => {
    const result = maskText(
      'サンプル株式会社と山田太郎（foo.bar+baz）',
      optionsWith({
        customKeywords:
          '\n\nサンプル\nサンプル株式会社\n山田太郎\nfoo.bar+baz\n',
      }),
    )
    expect(result.output).toBe('[CUSTOM_1]と[CUSTOM_2]（[CUSTOM_3]）')
    expect(result.counts.custom).toBe(3)
  })

  it('件数サマリーを仕様どおりに整形する', () => {
    expect(formatMaskSummary(maskText('', DEFAULT_MASK_OPTIONS), false)).toBe(
      '',
    )
    expect(
      formatMaskSummary(maskText('普通の文章です', DEFAULT_MASK_OPTIONS), true),
    ).toBe('検出された項目はありません。')
    const result = maskText(
      'a@example.com b@example.com 192.168.1.1',
      DEFAULT_MASK_OPTIONS,
    )
    expect(formatMaskSummary(result, true)).toBe('3件を置換（メール 2・IP 1）')
  })
})
