'use client'

import {
  useEffect,
  useMemo,
  useRef,
  useState,
  useSyncExternalStore,
} from 'react'
import { useAutoSave } from '@/hooks/use-auto-save'
import type { Note } from '@/lib/tools/notepad'
import {
  createNote,
  deleteNote,
  filterNotes,
  getNoteDisplayTitle,
  loadNotes,
  saveNotes,
  toNoteFileName,
  updateNote,
} from '@/lib/tools/notepad'
import { DeleteConfirmDialog } from './delete-confirm-dialog'
import { NoteEditorPane } from './note-editor-pane'
import { NoteListPane } from './note-list-pane'

const noopSubscribe = () => () => {}

const TEXT_MIME_TYPE = 'text/plain;charset=utf-8'

// ブラウザ内で .txt ファイルを作って保存させる（どこにも送信しない）
function downloadNote(note: Pick<Note, 'title' | 'body'>) {
  const url = URL.createObjectURL(
    new Blob([note.body], { type: TEXT_MIME_TYPE }),
  )
  const link = document.createElement('a')
  link.href = url
  link.download = toNoteFileName(note.title)
  link.click()
  URL.revokeObjectURL(url)
}

// 保存したメモはブラウザでだけ読める（ページはビルド時にプリレンダーされる）。
// サーバーとハイドレーション中は読み込み前として扱い、読めるようになったら保存値で作り直す
export function Notepad() {
  const ready = useSyncExternalStore(
    noopSubscribe,
    () => true,
    () => false,
  )
  const initialNotes = useMemo(() => (ready ? loadNotes() : []), [ready])
  return (
    <NotepadWorkspace
      key={ready ? 'client' : 'server'}
      initialNotes={initialNotes}
      ready={ready}
    />
  )
}

type WorkspaceProps = {
  initialNotes: Note[]
  ready: boolean
}

function NotepadWorkspace({ initialNotes, ready }: WorkspaceProps) {
  const [notes, setNotes] = useState<Note[]>(initialNotes)
  const [selectedId, setSelectedId] = useState<string | null>(
    initialNotes[0]?.id ?? null,
  )
  const [query, setQuery] = useState('')
  const [deleteTargetId, setDeleteTargetId] = useState<string | null>(null)
  const [focusRequest, setFocusRequest] = useState(0)
  const titleInputRef = useRef<HTMLInputElement>(null)
  const saveFailed = useAutoSave(notes, ready, saveNotes)

  useEffect(() => {
    if (focusRequest > 0) titleInputRef.current?.focus()
  }, [focusRequest])

  const visibleNotes = useMemo(() => filterNotes(notes, query), [notes, query])
  const selectedNote = notes.find((note) => note.id === selectedId) ?? null
  const deleteTarget = notes.find((note) => note.id === deleteTargetId) ?? null

  function handleCreate() {
    const result = createNote(notes, Date.now())
    if (!result.ok) return
    setNotes(result.notes)
    setQuery('')
    setSelectedId(result.created.id)
    setFocusRequest((n) => n + 1)
  }

  function handleConfirmDelete() {
    if (deleteTargetId === null) return
    const remaining = deleteNote(notes, deleteTargetId)
    const remainingVisible = filterNotes(remaining, query)
    setNotes(remaining)
    setDeleteTargetId(null)
    setSelectedId(remainingVisible[0]?.id ?? remaining[0]?.id ?? null)
  }

  return (
    <div className="flex flex-col gap-4 lg:min-h-160 lg:flex-1 lg:flex-row lg:gap-6 lg:contain-size">
      <NoteListPane
        notes={visibleNotes}
        totalCount={notes.length}
        selectedId={selectedId}
        query={query}
        ready={ready}
        onQueryChange={setQuery}
        onSelect={setSelectedId}
        onCreate={handleCreate}
      />
      <NoteEditorPane
        note={selectedNote}
        ready={ready}
        saveFailed={saveFailed}
        titleInputRef={titleInputRef}
        onChangeTitle={(title) => {
          if (selectedNote === null) return
          setNotes((prev) =>
            updateNote(prev, selectedNote.id, { title }, Date.now()),
          )
        }}
        onChangeBody={(body) => {
          if (selectedNote === null) return
          setNotes((prev) =>
            updateNote(prev, selectedNote.id, { body }, Date.now()),
          )
        }}
        onDownload={() => {
          if (selectedNote !== null) downloadNote(selectedNote)
        }}
        onRequestDelete={() => {
          if (selectedNote !== null) setDeleteTargetId(selectedNote.id)
        }}
      />
      <DeleteConfirmDialog
        noteTitle={deleteTarget ? getNoteDisplayTitle(deleteTarget) : null}
        onConfirm={handleConfirmDelete}
        onCancel={() => setDeleteTargetId(null)}
      />
    </div>
  )
}
