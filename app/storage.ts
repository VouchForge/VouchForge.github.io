'use client'
import { useRef, useState, useEffect } from 'react'
import { initial, bookSchema, type Book } from '../lib/book'
const storageKey = 'vouchforge.workspace.v1'
const legacyStorageKey = 'pactlaunch.workspace.v1'
export function readLocalWorkspace(storage: Pick<Storage, 'getItem'>) {
  return storage.getItem(storageKey) ?? storage.getItem(legacyStorageKey)
}
export function useBook() {
  const [book, setBook] = useState<Book>(initial),
    [mode, setMode] = useState(''),
    [status, set] = useState('Loading workspace')
  const revision = useRef(0),
    latest = useRef(book),
    saved = useRef(book),
    pending = useRef(false),
    conflict = useRef(false)
  useEffect(() => {
    let alive = true
    async function load() {
      try {
        const portable = document.documentElement.dataset.portable
        const r = portable
          ? null
          : await fetch('/api/workspace', { cache: 'no-store', signal: AbortSignal.timeout(5500) })
        const local = portable || r?.status === 401
        if (!local && !r?.ok) throw Error()
        const res: any = local
          ? { book: JSON.parse(readLocalWorkspace(localStorage) ?? 'null'), version: 0 }
          : await r!.json()
        const b = res.book ? bookSchema.parse(res.book) : initial
        if (!alive) return
        saved.current = latest.current = b
        revision.current = res.version
        setBook(b)
        setMode(local ? 'local' : 'cloud')
        set(local ? 'Saved on this device' : 'Workspace synced')
      } catch {
        if (alive) {
          setMode('offline')
          set('Offline · unsaved')
        }
      }
    }
    load()
    return () => {
      alive = false
    }
  }, [])
  useEffect(() => {
    if (!mode || mode === 'offline' || conflict.current) return
    latest.current = book
    async function save() {
      if (pending.current || conflict.current || saved.current === latest.current) return
      pending.current = true
      try {
        while (saved.current !== latest.current) {
          const current = latest.current
          if (!bookSchema.safeParse(current).success || JSON.stringify(current).length > 479000) {
            set('Limit reached · unsaved')
            break
          }
          if (mode === 'local') {
            localStorage.setItem(storageKey, JSON.stringify(current))
            set('Saved on this device')
          } else {
            set('Saving changes…')
            const r = await fetch('/api/workspace', {
              method: 'PUT',
              headers: { 'content-type': 'application/json' },
              body: JSON.stringify({ book: current, version: revision.current }),
              signal: AbortSignal.timeout(8500),
            })
            if (r.status === 409) {
              conflict.current = true
              set('Conflict · reload to sync')
              break
            }
            if (!r.ok) throw Error()
            revision.current = ((await r.json()) as { version: number }).version
            set('Workspace synced')
          }
          saved.current = current
        }
      } catch {
        set('Save failed · retrying')
      } finally {
        pending.current = false
      }
    }
    save()
    const id = window.setInterval(save, 15000)
    return () => window.clearInterval(id)
  }, [book, mode])
  useEffect(() => {
    function warn(e: BeforeUnloadEvent) {
      if (saved.current !== latest.current) {
        e.preventDefault()
        e.returnValue = true
      }
    }
    window.addEventListener('beforeunload', warn)
    return () => window.removeEventListener('beforeunload', warn)
  }, [])
  return { book, setBook, status, ready: !!mode }
}
