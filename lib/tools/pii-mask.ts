export const BUILT_IN_CATEGORIES = [
  'email',
  'phone',
  'ip',
  'apiKey',
  'auth',
  'creditCard',
  'pathUser',
] as const

export const ALL_CATEGORIES = [...BUILT_IN_CATEGORIES, 'custom'] as const

export type BuiltInMaskCategory = (typeof BUILT_IN_CATEGORIES)[number]
export type MaskCategory = (typeof ALL_CATEGORIES)[number]

export const MASK_STYLES = ['numbered', 'label', 'asterisks'] as const
export type MaskStyle = (typeof MASK_STYLES)[number]

export const MAX_CUSTOM_KEYWORDS = 50

export const CATEGORY_LABELS: Record<MaskCategory, string> = {
  email: 'メール',
  phone: '電話番号',
  ip: 'IP',
  apiKey: 'API キー',
  auth: '認証情報',
  creditCard: 'カード番号',
  pathUser: 'ユーザー名',
  custom: 'カスタム',
}

export const OPTION_LABELS: Record<BuiltInMaskCategory, string> = {
  email: 'メールアドレス',
  phone: '電話番号',
  ip: 'IP アドレス',
  apiKey: 'API キー',
  auth: '認証トークン・秘密鍵',
  creditCard: 'クレジットカード番号',
  pathUser: 'パス中のユーザー名',
}

export const CATEGORY_TOKENS: Record<MaskCategory, string> = {
  email: 'EMAIL',
  phone: 'PHONE',
  ip: 'IP',
  apiKey: 'API_KEY',
  auth: 'AUTH',
  creditCard: 'CARD',
  pathUser: 'USER',
  custom: 'CUSTOM',
}

export type MaskOptions = {
  enabled: Record<BuiltInMaskCategory, boolean>
  style: MaskStyle
  customKeywords: string
}

export type MaskResult = {
  output: string
  totalCount: number
  counts: Record<MaskCategory, number>
}

export const DEFAULT_MASK_OPTIONS: MaskOptions = {
  enabled: {
    email: true,
    phone: true,
    ip: true,
    apiKey: true,
    auth: true,
    creditCard: true,
    pathUser: true,
  },
  style: 'numbered',
  customKeywords: '',
}

type MatchSpan = {
  start: number
  end: number
  category: MaskCategory
  rawValue: string
  priority: number
}

// 認証情報や URL 内の資格情報・API キーをメールや一般文字列より先に確定させる
const CATEGORY_PRIORITY: Record<MaskCategory, number> = {
  auth: 1,
  apiKey: 2,
  email: 3,
  creditCard: 4,
  ip: 5,
  phone: 6,
  pathUser: 7,
  custom: 8,
}

const EXCLUDED_PATH_USERS = new Set([
  'shared',
  'public',
  'default',
  'all users',
])

const PEM_PRIVATE_KEY_PATTERN =
  /-----BEGIN [A-Z0-9 ]*PRIVATE KEY-----[\s\S]*?-----END [A-Z0-9 ]*PRIVATE KEY-----/g
const AUTH_URL_PATTERN = /\b[a-z][a-z0-9+.-]*:\/\/([^/\s:@]+:[^/\s@]+)@/gi
const JWT_PATTERN =
  /(?<![A-Za-z0-9_-])eyJ[A-Za-z0-9_-]{4,}\.eyJ[A-Za-z0-9_-]{4,}\.[A-Za-z0-9_-]{4,}(?![A-Za-z0-9_-])/g
const BEARER_PATTERN = /\bBearer[ \t]+([A-Za-z0-9._~+/=-]{8,})/gi
const AUTH_ASSIGN_PATTERN =
  /\b(?:password|passwd|pwd|auth[_-]?token|access[_-]?token|refresh[_-]?token|secret|token)\b[ \t]*[:=][ \t]*(?:"([^"\r\n]{4,})"|'([^'\r\n]{4,})'|([^\s,"';\r\n]{4,}))/gi

const API_KEY_PREFIX_PATTERN =
  /(?<![A-Za-z0-9_-])(?:sk-[A-Za-z0-9_-]{16,}|(?:pk|rk)_(?:live|test)_[A-Za-z0-9]{16,}|gh[pousr]_[A-Za-z0-9]{20,}|github_pat_[A-Za-z0-9_]{20,}|AKIA[0-9A-Z]{16}|AIza[0-9A-Za-z_-]{35}|xox[baprs]-[0-9A-Za-z-]{10,})(?![A-Za-z0-9_-])/g
const API_KEY_ASSIGN_PATTERN =
  /\b(?:api[_-]?key|apikey|access[_-]?key|secret[_-]?key|client[_-]?secret|private[_-]?key)\b[ \t]*[:=][ \t]*(?:"([^"\r\n]{4,})"|'([^'\r\n]{4,})'|([^\s,"';\r\n]{4,}))/gi

const EMAIL_PATTERN =
  /(?<![A-Za-z0-9._%+-])[A-Za-z0-9._%+-]+@[A-Za-z0-9-]+(?:\.[A-Za-z0-9-]+)+(?![A-Za-z0-9._%+-])/g
const EMAIL_TLD_PATTERN = /\.[A-Za-z]{2,}$/

const CARD_PATTERN = /(?<!\d)\d(?:[ -]?\d){12,18}(?!\d)/g
const IPV4_PATTERN = /(?<![\d.])(\d{1,3}\.\d{1,3}\.\d{1,3}\.\d{1,3})(?![\d.])/g
const IPV6_PATTERN = /(?<![A-Fa-f0-9:])([A-Fa-f0-9:]{2,39})(?![A-Fa-f0-9:])/g
const HEX_GROUP_PATTERN = /^[A-Fa-f0-9]{1,4}$/

const INTL_PHONE_PATTERN = /(?<!\d)\+\d{1,3}(?:[-\s]?\d{1,4}){2,4}(?!\d)/g
const JP_HYPHEN_PHONE_PATTERN = /(?<!\d)0\d{1,4}-\d{1,4}-\d{3,4}(?!\d)/g
const JP_PLAIN_MOBILE_PATTERN = /(?<!\d)(?:070|080|090|050)\d{8}(?!\d)/g

const UNIX_PATH_USER_PATTERN =
  /(?:\/Users\/|\/home\/)([^/\s\\"'`<>|:,;()[\]{}]+)/g
const WIN_PATH_USER_PATTERN =
  /(?:[A-Za-z]:[\\/]Users[\\/])([^/\s\\"'`<>|:,;()[\]{}]+)/gi

function createEmptyCounts(): Record<MaskCategory, number> {
  return {
    email: 0,
    phone: 0,
    ip: 0,
    apiKey: 0,
    auth: 0,
    creditCard: 0,
    pathUser: 0,
    custom: 0,
  }
}

function pushSpan(
  spans: MatchSpan[],
  start: number,
  end: number,
  category: MaskCategory,
  text: string,
) {
  if (end <= start) return
  spans.push({
    start,
    end,
    category,
    rawValue: text.slice(start, end),
    priority: CATEGORY_PRIORITY[category],
  })
}

function collectWholeMatches(
  text: string,
  pattern: RegExp,
  category: MaskCategory,
  spans: MatchSpan[],
  predicate?: (value: string) => boolean,
) {
  pattern.lastIndex = 0
  let match: RegExpExecArray | null
  while ((match = pattern.exec(text)) !== null) {
    const value = match[0]
    if (!predicate || predicate(value)) {
      pushSpan(spans, match.index, match.index + value.length, category, text)
    }
  }
}

function collectAssignmentValues(
  text: string,
  pattern: RegExp,
  category: MaskCategory,
  spans: MatchSpan[],
) {
  pattern.lastIndex = 0
  let match: RegExpExecArray | null
  while ((match = pattern.exec(text)) !== null) {
    const quotedDouble = match[1]
    const quotedSingle = match[2]
    const bare = match[3]
    const value = quotedDouble ?? quotedSingle ?? bare
    if (!value) continue
    const trailingQuote =
      quotedDouble !== undefined || quotedSingle !== undefined ? 1 : 0
    const end = match.index + match[0].length - trailingQuote
    pushSpan(spans, end - value.length, end, category, text)
  }
}

function isValidIpv4(candidate: string): boolean {
  const parts = candidate.split('.')
  if (parts.length !== 4) return false
  return parts.every((part) => {
    if (part.length === 0 || part.length > 3) return false
    if (part.length > 1 && part.startsWith('0')) return false
    const num = Number(part)
    return num >= 0 && num <= 255
  })
}

function isValidIpv6(candidate: string): boolean {
  if (!/[A-Fa-f0-9]/.test(candidate)) return false
  const colonCount = (candidate.match(/:/g) ?? []).length
  if (colonCount < 2) return false
  const doubleColonParts = candidate.split('::')
  if (doubleColonParts.length > 2) return false

  if (doubleColonParts.length === 1) {
    const groups = candidate.split(':')
    return (
      groups.length === 8 &&
      groups.every((group) => HEX_GROUP_PATTERN.test(group))
    )
  }

  const [leftRaw, rightRaw] = doubleColonParts
  const left = leftRaw === '' ? [] : leftRaw.split(':')
  const right = rightRaw === '' ? [] : rightRaw.split(':')
  if (left.length + right.length > 7) return false
  return (
    left.every((group) => HEX_GROUP_PATTERN.test(group)) &&
    right.every((group) => HEX_GROUP_PATTERN.test(group))
  )
}

function isValidLuhn(digits: string): boolean {
  let sum = 0
  let shouldDouble = false
  for (let i = digits.length - 1; i >= 0; i--) {
    let digit = digits.charCodeAt(i) - 48
    if (digit < 0 || digit > 9) return false
    if (shouldDouble) {
      digit *= 2
      if (digit > 9) digit -= 9
    }
    sum += digit
    shouldDouble = !shouldDouble
  }
  return sum % 10 === 0
}

function isValidCreditCard(candidate: string): boolean {
  const digits = candidate.replace(/[ -]/g, '')
  if (digits.length < 13 || digits.length > 19) return false
  if (digits.startsWith('0')) return false
  return isValidLuhn(digits)
}

function countDigits(value: string): number {
  let count = 0
  for (let i = 0; i < value.length; i++) {
    const code = value.charCodeAt(i)
    if (code >= 48 && code <= 57) count++
  }
  return count
}

function collectPathUsers(text: string, pattern: RegExp, spans: MatchSpan[]) {
  pattern.lastIndex = 0
  let match: RegExpExecArray | null
  while ((match = pattern.exec(text)) !== null) {
    const user = match[1]
    if (!user) continue
    const start = match.index + match[0].length - user.length
    const lower = user.toLowerCase()
    if (EXCLUDED_PATH_USERS.has(lower)) continue
    // Windows の既定ディレクトリ「All Users」は空白区切りなので先頭語だけでなく後続も確認する
    if (
      lower === 'all' &&
      text.slice(start, start + 9).toLowerCase() === 'all users'
    ) {
      continue
    }
    pushSpan(spans, start, start + user.length, 'pathUser', text)
  }
}

export function parseCustomKeywords(raw: string): string[] {
  const unique = new Set<string>()
  for (const line of raw.split(/\r?\n/)) {
    const keyword = line.trim()
    if (keyword === '') continue
    unique.add(keyword)
    if (unique.size >= MAX_CUSTOM_KEYWORDS) break
  }
  return [...unique].sort((a, b) => b.length - a.length)
}

function collectCustomMatches(
  text: string,
  customKeywords: string,
  spans: MatchSpan[],
) {
  const keywords = parseCustomKeywords(customKeywords)
  for (const keyword of keywords) {
    let from = 0
    while (from <= text.length - keyword.length) {
      const index = text.indexOf(keyword, from)
      if (index === -1) break
      pushSpan(spans, index, index + keyword.length, 'custom', text)
      from = index + keyword.length
    }
  }
}

function resolveOverlaps(candidates: MatchSpan[]): MatchSpan[] {
  const sorted = [...candidates].sort(
    (a, b) =>
      a.priority - b.priority ||
      b.end - b.start - (a.end - a.start) ||
      a.start - b.start,
  )
  const accepted: MatchSpan[] = []
  for (const candidate of sorted) {
    const overlaps = accepted.some(
      (existing) =>
        candidate.start < existing.end && candidate.end > existing.start,
    )
    if (!overlaps) accepted.push(candidate)
  }
  return accepted.sort((a, b) => a.start - b.start)
}

function formatReplacement(
  span: MatchSpan,
  style: MaskStyle,
  counters: Map<MaskCategory, Map<string, number>>,
): string {
  if (style === 'asterisks') return '****'
  const token = CATEGORY_TOKENS[span.category]
  if (style === 'label') return `[${token}]`

  let categoryMap = counters.get(span.category)
  if (!categoryMap) {
    categoryMap = new Map<string, number>()
    counters.set(span.category, categoryMap)
  }
  let number = categoryMap.get(span.rawValue)
  if (number === undefined) {
    number = categoryMap.size + 1
    categoryMap.set(span.rawValue, number)
  }
  return `[${token}_${number}]`
}

export function maskText(text: string, options: MaskOptions): MaskResult {
  const counts = createEmptyCounts()
  if (text === '') return { output: '', totalCount: 0, counts }

  const spans: MatchSpan[] = []

  if (options.enabled.auth) {
    collectWholeMatches(text, PEM_PRIVATE_KEY_PATTERN, 'auth', spans)
    AUTH_URL_PATTERN.lastIndex = 0
    let match: RegExpExecArray | null
    while ((match = AUTH_URL_PATTERN.exec(text)) !== null) {
      const credentials = match[1]
      if (!credentials) continue
      const end = match.index + match[0].length - 1
      pushSpan(spans, end - credentials.length, end, 'auth', text)
    }
    collectWholeMatches(text, JWT_PATTERN, 'auth', spans)
    BEARER_PATTERN.lastIndex = 0
    while ((match = BEARER_PATTERN.exec(text)) !== null) {
      const token = match[1]
      if (!token) continue
      const end = match.index + match[0].length
      pushSpan(spans, end - token.length, end, 'auth', text)
    }
    collectAssignmentValues(text, AUTH_ASSIGN_PATTERN, 'auth', spans)
  }

  if (options.enabled.apiKey) {
    collectWholeMatches(text, API_KEY_PREFIX_PATTERN, 'apiKey', spans)
    collectAssignmentValues(text, API_KEY_ASSIGN_PATTERN, 'apiKey', spans)
  }

  if (options.enabled.email) {
    collectWholeMatches(text, EMAIL_PATTERN, 'email', spans, (v) =>
      EMAIL_TLD_PATTERN.test(v),
    )
  }

  if (options.enabled.creditCard) {
    collectWholeMatches(
      text,
      CARD_PATTERN,
      'creditCard',
      spans,
      isValidCreditCard,
    )
  }

  if (options.enabled.ip) {
    collectWholeMatches(text, IPV4_PATTERN, 'ip', spans, isValidIpv4)
    collectWholeMatches(text, IPV6_PATTERN, 'ip', spans, isValidIpv6)
  }

  if (options.enabled.phone) {
    collectWholeMatches(text, INTL_PHONE_PATTERN, 'phone', spans, (v) => {
      const digits = countDigits(v)
      return digits >= 10 && digits <= 15
    })
    collectWholeMatches(text, JP_HYPHEN_PHONE_PATTERN, 'phone', spans, (v) => {
      const digits = countDigits(v)
      return digits >= 10 && digits <= 11
    })
    collectWholeMatches(text, JP_PLAIN_MOBILE_PATTERN, 'phone', spans)
  }

  if (options.enabled.pathUser) {
    collectPathUsers(text, UNIX_PATH_USER_PATTERN, spans)
    collectPathUsers(text, WIN_PATH_USER_PATTERN, spans)
  }

  if (options.customKeywords.trim() !== '') {
    collectCustomMatches(text, options.customKeywords, spans)
  }

  const resolved = resolveOverlaps(spans)
  if (resolved.length === 0) return { output: text, totalCount: 0, counts }

  const counters = new Map<MaskCategory, Map<string, number>>()
  let cursor = 0
  let output = ''
  for (const span of resolved) {
    output += text.slice(cursor, span.start)
    output += formatReplacement(span, options.style, counters)
    counts[span.category] += 1
    cursor = span.end
  }
  output += text.slice(cursor)

  return { output, totalCount: resolved.length, counts }
}

export function formatMaskSummary(
  result: MaskResult,
  hasInput: boolean,
): string {
  if (!hasInput) return ''
  if (result.totalCount === 0) return '検出された項目はありません。'
  const breakdown = ALL_CATEGORIES.filter((cat) => result.counts[cat] > 0)
    .map((cat) => `${CATEGORY_LABELS[cat]} ${result.counts[cat]}`)
    .join('・')
  return `${result.totalCount}件を置換（${breakdown}）`
}
