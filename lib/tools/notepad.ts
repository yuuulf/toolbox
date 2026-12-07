import { readJson, writeJson } from '@/lib/storage'
import { randomUuid } from './id-generate'

export const NOTEPAD_KEY = 'toolbox:notepad:notes'
export const MAX_NOTES = 30
export const MAX_TITLE_LENGTH = 50
export const DEFAULT_NOTE_TITLE = '無題のメモ'
export const DEFAULT_FILE_NAME = 'memo'
export const MAX_FILE_NAME_LENGTH = 50

export type Note = {
  id: string
  title: string
  body: string
  /** 最終更新日時（Unix ミリ秒） */
  updatedAt: number
}

export type CreateNoteResult =
  { ok: true; notes: Note[]; created: Note } | { ok: false; reason: 'full' }

export type NotePatch = {
  title?: string
  body?: string
}

// Windows・macOS でファイル名に使えない文字と制御文字
const INVALID_FILE_NAME_CHARS = /[\\/:*?"<>|\u0000-\u001f\u007f]/g

// ---- メモの操作（すべて新しい配列を返す） ----

export function createNote(
  notes: readonly Note[],
  now = Date.now(),
): CreateNoteResult {
  if (notes.length >= MAX_NOTES) return { ok: false, reason: 'full' }
  const created: Note = {
    id: randomUuid(),
    title: '',
    body: '',
    updatedAt: now,
  }
  return { ok: true, notes: [created, ...notes], created }
}

export function updateNote(
  notes: Note[],
  id: string,
  patch: NotePatch,
  now = Date.now(),
): Note[] {
  const index = notes.findIndex((note) => note.id === id)
  if (index === -1) return notes
  const target = notes[index]
  const title =
    patch.title !== undefined
      ? patch.title.slice(0, MAX_TITLE_LENGTH)
      : target.title
  const body = patch.body ?? target.body
  const updated: Note = { ...target, title, body, updatedAt: now }
  // 編集したメモを一覧の先頭へ移し、更新日時の新しい順を保つ
  return [updated, ...notes.slice(0, index), ...notes.slice(index + 1)]
}

export function deleteNote(notes: readonly Note[], id: string): Note[] {
  return notes.filter((note) => note.id !== id)
}

export function filterNotes(notes: readonly Note[], query: string): Note[] {
  const normalized = query.trim().toLowerCase()
  if (normalized === '') return [...notes]
  return notes.filter(
    (note) =>
      note.title.toLowerCase().includes(normalized) ||
      note.body.toLowerCase().includes(normalized),
  )
}

// ---- 表示・ファイル名整形 ----

export function getNoteDisplayTitle(note: Pick<Note, 'title'>): string {
  return note.title.trim() === '' ? DEFAULT_NOTE_TITLE : note.title
}

/** 一覧の冒頭表示用に、本文から最初の空でない行を取り出す */
export function getNotePreview(note: Pick<Note, 'body'>): string {
  for (const line of note.body.split(/\r?\n/)) {
    const trimmed = line.trim()
    if (trimmed !== '') return trimmed
  }
  return ''
}

function pad2(value: number): string {
  return String(value).padStart(2, '0')
}

export function formatUpdatedAt(timestamp: number): string {
  const date = new Date(timestamp)
  return `${date.getFullYear()}/${pad2(date.getMonth() + 1)}/${pad2(date.getDate())} ${pad2(date.getHours())}:${pad2(date.getMinutes())}`
}

/** 前後の空白と末尾のピリオドを除く（末尾のピリオドは Windows で取り除かれるため） */
function trimFileName(name: string): string {
  return name.trim().replace(/[.\s]+$/, '')
}

/** ダウンロードする .txt のファイル名。タイトルから作り、空や無効文字のみなら memo.txt */
export function toNoteFileName(title: string): string {
  const cleaned = trimFileName(title.replace(INVALID_FILE_NAME_CHARS, ''))
  // 絵文字などのサロゲートペアを途中で切らないよう、コードポイント単位で数える
  const truncated = trimFileName(
    Array.from(cleaned).slice(0, MAX_FILE_NAME_LENGTH).join(''),
  )
  return `${truncated === '' ? DEFAULT_FILE_NAME : truncated}.txt`
}

// ---- 保存値の検証と読み書き（localStorage） ----

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === 'object' && value !== null && !Array.isArray(value)
}

export function isNoteList(value: unknown): value is Note[] {
  if (!Array.isArray(value) || value.length > MAX_NOTES) return false
  const seenIds = new Set<string>()
  for (const item of value) {
    if (
      !isRecord(item) ||
      typeof item.id !== 'string' ||
      item.id === '' ||
      seenIds.has(item.id) ||
      typeof item.title !== 'string' ||
      item.title.length > MAX_TITLE_LENGTH ||
      typeof item.body !== 'string' ||
      typeof item.updatedAt !== 'number' ||
      !Number.isFinite(item.updatedAt)
    ) {
      return false
    }
    seenIds.add(item.id)
  }
  return true
}

export function loadNotes(): Note[] {
  const notes = readJson(NOTEPAD_KEY, isNoteList, [])
  return [...notes].sort((a, b) => b.updatedAt - a.updatedAt)
}

export function saveNotes(notes: readonly Note[]): boolean {
  return writeJson(NOTEPAD_KEY, notes)
}
