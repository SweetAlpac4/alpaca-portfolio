import { useEffect, useState } from 'react'
import { useQuery, useQueryClient } from '@tanstack/react-query'
import { fetchDiary } from '../../data/diary'
import { DIARY_KEY, MAX_DIARY_BODY, MAX_DIARY_PAGES, parseDiary, type DiaryPage } from '../../lib/diary'
import { saveSetting } from '../api'

export function DiaryEditor({ onDirtyChange }: { onDirtyChange: (dirty: boolean) => void }) {
  const client = useQueryClient()
  const query = useQuery({ queryKey: ['admin', 'diary'], queryFn: fetchDiary, refetchOnWindowFocus: false })
  const [pages, setPages] = useState<DiaryPage[] | null>(null)
  const [selected, setSelected] = useState(0)
  const [busy, setBusy] = useState(false)
  const [message, setMessage] = useState('')
  const [error, setError] = useState('')
  const current = pages ?? query.data?.pages ?? []
  const dirty = pages !== null
  useEffect(() => { onDirtyChange(dirty); return () => onDirtyChange(false) }, [dirty, onDirtyChange])
  useEffect(() => {
    if (!dirty) return
    const warn = (event: BeforeUnloadEvent) => { event.preventDefault(); event.returnValue = '' }
    window.addEventListener('beforeunload', warn)
    return () => window.removeEventListener('beforeunload', warn)
  }, [dirty])
  function edit(next: DiaryPage[]) { setPages(next); setMessage(''); setError('') }
  function move(offset: number) {
    const next = [...current], target = selected + offset
    if (target < 0 || target >= next.length) return
    ;[next[selected], next[target]] = [next[target], next[selected]]
    edit(next); setSelected(target)
  }
  async function save() {
    setBusy(true); setError(''); setMessage('')
    try {
      const diary = parseDiary({ pages: current })
      await saveSetting(DIARY_KEY, diary)
      client.setQueryData(['admin', 'diary'], diary)
      await client.invalidateQueries({ queryKey: ['room-diary'] })
      setPages(null); setMessage('Diary published. Visitors can read these pages.')
    } catch (cause) { setError(cause instanceof Error ? cause.message : 'Could not save diary. Your edits are still here.') }
    finally { setBusy(false) }
  }
  if (query.isLoading) return <p className="muted">Loading diary…</p>
  if (query.isError) return <div className="admin-card"><p role="alert">Could not load the diary.</p><button className="mc-btn" onClick={() => void query.refetch()}>Try again</button></div>
  const page = current[selected]
  return <section className="admin-card">
    <div className="admin-card__head"><h2>Room diary</h2></div>
    <p className="muted">Write in any language. Each entry is one diary page. Save &amp; publish makes all pages below visible to website visitors.</p>
    <fieldset disabled={busy} className="diary-editor__fields">
      <div className="admin-actions">
        <button type="button" className="mc-btn" disabled={current.length >= MAX_DIARY_PAGES} onClick={() => {
          edit([...current, { id: crypto.randomUUID(), title: '', body: '' }]); setSelected(current.length)
        }}>Add page</button>
        <span>{current.length} / {MAX_DIARY_PAGES} pages</span>
      </div>
      <div className="diary-editor">
        <nav className="diary-editor__pages" aria-label="Diary pages">
          {current.map((item, index) => <button key={item.id} type="button" aria-current={index === selected ? 'page' : undefined} onClick={() => setSelected(index)}>
            <span>{index + 1}.</span> {item.title || 'Untitled page'}
          </button>)}
        </nav>
        {page ? <div>
          <div className="field"><label htmlFor="diary-title">Page {selected + 1} title (optional)</label>
            <input id="diary-title" className="input" maxLength={120} value={page.title} onChange={e => edit(current.map((p,i) => i === selected ? { ...p, title:e.target.value } : p))} />
          </div>
          <div className="field"><label htmlFor="diary-body">Writing</label>
            <textarea id="diary-body" className="textarea diary-editor__writing" rows={16} maxLength={MAX_DIARY_BODY} value={page.body} onChange={e => edit(current.map((p,i) => i === selected ? { ...p, body:e.target.value } : p))} />
            <small className="muted">{page.body.length} / {MAX_DIARY_BODY} characters · Paragraph breaks are preserved.</small>
          </div>
          <div className="admin-actions">
            <button type="button" className="mc-btn mc-btn--small" disabled={selected === 0} onClick={() => move(-1)}>Move earlier</button>
            <button type="button" className="mc-btn mc-btn--small" disabled={selected === current.length - 1} onClick={() => move(1)}>Move later</button>
            <button type="button" className="mc-btn mc-btn--small mc-btn--ghost" onClick={() => {
              if (!window.confirm('Remove this page? Save & publish to apply the removal.')) return
              edit(current.filter((_,i) => i !== selected)); setSelected(Math.max(0,selected-1))
            }}>Remove page</button>
          </div>
        </div> : <p className="muted">The diary is empty. Add your first page when you are ready.</p>}
      </div>
      <div className="admin-actions"><button type="button" className="mc-btn" disabled={!dirty} onClick={() => void save()}>{busy ? 'Publishing…' : 'Save & publish'}</button>
        {dirty && <span className="muted">Unsaved changes</span>}
      </div>
    </fieldset>
    {message && <p className="status" role="status">{message}</p>}
    {error && <p className="status status--error" role="alert">{error}</p>}
  </section>
}
