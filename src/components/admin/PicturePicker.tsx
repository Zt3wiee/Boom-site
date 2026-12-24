'use client'
import React, { useEffect, useRef, useState } from 'react'

export type Picked = { id: number | string; url: string; alt: string }

/** "Change picture" window: pick a picture from the Images library, or upload a new one (it is added to the same library). */
export function PicturePicker(p: { tenantId: number | string; onPick: (m: Picked) => void; onClose: () => void }) {
  const [items, setItems] = useState<Picked[] | null>(null)
  const [tab, setTab] = useState<'library' | 'upload'>('library')
  const [file, setFile] = useState<File | null>(null)
  const [alt, setAlt] = useState('')
  const [busy, setBusy] = useState(false)
  const [err, setErr] = useState('')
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

  const upload = async () => {
    if (!file || !alt.trim()) return
    setBusy(true)
    setErr('')
    try {
      const fd = new FormData()
      fd.append('file', file)
      fd.append('_payload', JSON.stringify({ alt: alt.trim(), tenant: p.tenantId }))
      const res = await fetch('/api/media?depth=0', { method: 'POST', credentials: 'include', body: fd })
      const j = await res.json()
      if (!res.ok || !j.doc) throw new Error(j?.errors?.[0]?.message ?? `${res.status}`)
      p.onPick({ id: j.doc.id, url: j.doc.url, alt: j.doc.alt ?? alt.trim() })
    } catch (e) {
      setErr(`The picture could not be uploaded (${(e as Error).message}). Please check the file and try again.`)
      setBusy(false)
    }
  }

  return (
    <div className="boommodal" role="dialog" aria-modal="true" aria-label="Change picture" onMouseDown={(e) => e.target === e.currentTarget && p.onClose()}>
      <div className="boommodal__box">
        <div className="boommodal__head">
          <h3>Change picture</h3>
          <button type="button" className="boommodal__x" onClick={p.onClose} aria-label="Close">×</button>
        </div>
        <div className="boommodal__tabs">
          <button type="button" className={tab === 'library' ? 'is-on' : ''} onClick={() => setTab('library')}>Pick from my images</button>
          <button type="button" className={tab === 'upload' ? 'is-on' : ''} onClick={() => setTab('upload')}>Upload a new picture</button>
        </div>
        {tab === 'library' && (
          <div className="boommodal__body">
            {items === null && <p className="boomhint">Loading…</p>}
            {items?.length === 0 && <p className="boomhint">You have no pictures yet. Use “Upload a new picture”.</p>}
            <div className="boompicgrid">
              {items?.map((m) => (
                <button type="button" key={String(m.id)} className="boompicgrid__item" onClick={() => p.onPick(m)} title={m.alt}>
                  {/* eslint-disable-next-line @next/next/no-img-element */}
                  <img src={m.url} alt={m.alt} />
                  <span>{m.alt || 'No description'}</span>
                </button>
              ))}
            </div>
          </div>
        )}
        {tab === 'upload' && (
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
