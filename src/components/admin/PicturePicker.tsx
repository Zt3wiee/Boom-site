'use client'
import React, { useEffect, useRef, useState } from 'react'

export type Picked = { id: number | string; url: string; alt: string }

/** "Change picture" window: pick a picture from the Images library, or upload a new one (it is added to the same library). */
export function PicturePicker(p: { tenantId: number | string; onPick: (m: Picked) => void; onClose: () => void
  /** Pick or upload several at once. `taken` = ids already used here; `name` starts the suggested descriptions. */
  many?: { taken: string[]; name: string; onPick: (list: Picked[]) => void }
}) {
  const [items, setItems] = useState<Picked[] | null>(null)
  const [tab, setTab] = useState<'library' | 'upload'>('library')
  const [file, setFile] = useState<File | null>(null)
  const [alt, setAlt] = useState('')
  const [busy, setBusy] = useState(false)
  const [err, setErr] = useState('')
  const [picked, setPicked] = useState<Picked[]>([])
  const [queue, setQueue] = useState<{ file: File; alt: string; thumb: string; err?: string }[]>([])
  const fileRef = useRef<HTMLInputElement>(null)

  useEffect(() => {
    let live = true
    fetch(`/api/media?where[tenant][equals]=${encodeURIComponent(String(p.tenantId))}&sort=-createdAt&limit=100&depth=0`, { credentials: 'include' })
      .then((r) => r.json())
      .then((j) => {
        if (!live) return
        const docs = (j.docs ?? []) as { id: number | string; url?: string; alt?: string; mimeType?: string }[]
        setItems(docs.filter((d) => d.url && (d.mimeType ?? '').startsWith('image/')).map((d) => ({ id: d.id, url: d.url as string, alt: d.alt ?? '' })))
      })
      .catch(() => live && setItems([]))
    return () => { live = false }
  }, [p.tenantId])

  const send = async (f: File, text: string): Promise<Picked> => {
    const fd = new FormData()
    fd.append('file', f)
    fd.append('_payload', JSON.stringify({ alt: text.trim(), tenant: p.tenantId }))
    const res = await fetch('/api/media?depth=0', { method: 'POST', credentials: 'include', body: fd })
    const j = await res.json()
    if (!res.ok || !j.doc) throw new Error(j?.errors?.[0]?.message ?? `${res.status}`)
    return { id: j.doc.id, url: j.doc.url, alt: j.doc.alt ?? text.trim() }
  }
  const choose = (files: File[]) => {
    const n = (p.many?.taken.length ?? 0) + queue.length
    setQueue((q) => [...q, ...files.map((f, i) => ({ file: f, alt: `${p.many?.name}, picture ${n + i + 1}`, thumb: URL.createObjectURL(f) }))])
  }
  /** One after another, so the order is kept. Pictures that fail stay in the list with the reason. */
  const uploadMany = async () => {
    setBusy(true); setErr('')
    const done: Picked[] = [], left: typeof queue = []
    for (const q of queue) {
      try { done.push(await send(q.file, q.alt)) } catch (e) { left.push({ ...q, err: (e as Error).message }) }
      setQueue([...left, ...queue.slice(done.length + left.length)])
    }
    if (done.length) p.many?.onPick(done)
    setBusy(false)
    if (left.length) setErr(`${done.length ? `${done.length} added. ` : ''}${left.length} could not be uploaded. Remove ${left.length === 1 ? 'it' : 'them'}, or try again.`)
    else p.onClose()
  }
  const close = () => { if (!busy) p.onClose() }

  const upload = async () => {
    if (!file || !alt.trim()) return
    setBusy(true)
    setErr('')
    try {
      p.onPick(await send(file, alt))
    } catch (e) {
      setErr(`The picture could not be uploaded (${(e as Error).message}). Please check the file and try again.`)
      setBusy(false)
    }
  }

  return (
    <div className="boommodal" role="dialog" aria-modal="true" aria-label={p.many ? 'Add pictures' : 'Change picture'} onMouseDown={(e) => e.target === e.currentTarget && close()}>
      <div className="boommodal__box">
        <div className="boommodal__head">
          <h3>{p.many ? 'Add pictures' : 'Change picture'}</h3>
          <button type="button" className="boommodal__x" onClick={close} disabled={busy} aria-label="Close">×</button>
        </div>
        <div className="boommodal__tabs">
          <button type="button" className={tab === 'library' ? 'is-on' : ''} onClick={() => setTab('library')}>Pick from my images</button>
          <button type="button" className={tab === 'upload' ? 'is-on' : ''} onClick={() => setTab('upload')}>{p.many ? 'Upload new pictures' : 'Upload a new picture'}</button>
        </div>
        {tab === 'library' && (
          <div className="boommodal__body">
            {items === null && <p className="boomhint">Loading…</p>}
            {items?.length === 0 && <p className="boomhint">You have no pictures yet. Use “Upload a new picture”.</p>}
            <div className="boompicgrid">
              {items?.map((m) => {
                const on = picked.some((x) => x.id === m.id), taken = !!p.many?.taken.includes(String(m.id))
                return (
                <button type="button" key={String(m.id)} className={`boompicgrid__item ${on ? 'is-on' : ''}`} disabled={taken} aria-pressed={p.many ? on : undefined} title={m.alt}
                  onClick={() => (p.many ? setPicked((l) => (on ? l.filter((x) => x.id !== m.id) : [...l, m])) : p.onPick(m))}>
                  {/* eslint-disable-next-line @next/next/no-img-element */}
                  <img src={m.url} alt={m.alt} />
                  <span>{taken ? 'Already in this project' : `${on ? '✓ ' : ''}${m.alt || 'No description'}`}</span>
                </button>
                )
              })}
            </div>
            {p.many && !!items?.length && <button type="button" className="boomdash__btn boommodal__go" disabled={!picked.length} onClick={() => { p.many?.onPick(picked); p.onClose() }}>{picked.length ? `Add ${picked.length} picture${picked.length === 1 ? '' : 's'}` : 'Click the pictures you want'}</button>}
          </div>
        )}
        {tab === 'upload' && p.many && (
          <div className="boommodal__body">
            <input ref={fileRef} type="file" accept="image/*" multiple hidden onChange={(e) => { choose([...(e.target.files ?? [])]); e.target.value = '' }} />
            <button type="button" className="boomdrop" disabled={busy} onClick={() => fileRef.current?.click()}>
              <b>{queue.length ? 'Choose more pictures' : 'Click to choose pictures from your computer'}</b>
              <span>You can select several at once. JPG, PNG or WebP</span>
            </button>
            {queue.length > 0 && <p className="boomhint">Say in a few words what each picture shows. This helps people who cannot see it.</p>}
            {queue.map((q) => (
              <div className="boomqueue" key={q.thumb}>
                {/* eslint-disable-next-line @next/next/no-img-element */}
                <img src={q.thumb} alt="" />
                <label className="boomfield">Description<input type="text" value={q.alt} disabled={busy} onChange={(e) => setQueue((l) => l.map((x) => (x.thumb === q.thumb ? { ...x, alt: e.target.value } : x)))} />
                  {q.err && <span className="bse__miss">Could not be uploaded: {q.err}</span>}
                </label>
                <button type="button" className="bse__b" disabled={busy} aria-label={`Remove ${q.file.name}`} onClick={() => setQueue((l) => l.filter((x) => x.thumb !== q.thumb))}>Remove</button>
              </div>
            ))}
            {err && <div className="boomerr" role="alert">{err}</div>}
            {queue.length > 0 && <button type="button" className="boomdash__btn boommodal__go" disabled={busy || queue.some((q) => !q.alt.trim())} onClick={uploadMany}>{busy ? `Uploading… ${queue.length} left` : `Upload and add ${queue.length} picture${queue.length === 1 ? '' : 's'}`}</button>}
          </div>
        )}
        {tab === 'upload' && !p.many && (
          <div className="boommodal__body">
            <input ref={fileRef} type="file" accept="image/*" hidden onChange={(e) => setFile(e.target.files?.[0] ?? null)} />
            <button type="button" className="boomdrop" onClick={() => fileRef.current?.click()}>
              <b>{file ? file.name : 'Click to choose a picture from your computer'}</b>
              <span>JPG, PNG or WebP</span>
            </button>
            <label className="boomfield">Short description of the picture <span>(required — helps people who cannot see it)</span>
              <input type="text" value={alt} onChange={(e) => setAlt(e.target.value)} placeholder="For example: Jason giving a lecture" />
            </label>
            {err && <div className="boomerr">{err}</div>}
            <button type="button" className="boomdash__btn" disabled={!file || !alt.trim() || busy} onClick={upload}>{busy ? 'Uploading…' : 'Upload and use this picture'}</button>
          </div>
        )}
      </div>
    </div>
  )
}
