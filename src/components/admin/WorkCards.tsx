'use client'
import Link from 'next/link'
import React, { useRef, useState } from 'react'

import { SUB_OPTIONS } from '@/lib/stations'

import { FilterSelect } from './FilterSelect'

export type WorkCard = { id: number | string; title: string; station: string; subs: string[]; year: string; cover: string; featured: boolean; hidden: boolean }

const cap = (s: string) => s.charAt(0).toUpperCase() + s.slice(1)

export function WorkCards(p: { cards: WorkCard[]; hasSite: boolean; tenantId: number | string | null }) {
  const [cards, setCards] = useState(p.cards)
  const [service, setService] = useState('')
  const [shown, setShown] = useState('')
  const [pics, setPics] = useState('')
  const [err, setErr] = useState('')
  const [busy, setBusy] = useState<number | string | null>(null)
  const fileRef = useRef<HTMLInputElement>(null)
  const target = useRef<WorkCard | null>(null)

  const patch = (c: WorkCard, body: Record<string, unknown>) =>
    fetch(`/api/work/${c.id}?depth=0`, { method: 'PATCH', credentials: 'include', headers: { 'content-type': 'application/json' }, body: JSON.stringify(body) })

  const toggle = async (c: WorkCard) => {
    const next = !c.hidden
    setCards((l) => l.map((x) => (x.id === c.id ? { ...x, hidden: next } : x)))
    setErr('')
    try {
      const res = await patch(c, { draft: next })
      if (!res.ok) throw new Error(String(res.status))
    } catch {
      setCards((l) => l.map((x) => (x.id === c.id ? { ...x, hidden: c.hidden } : x)))
      setErr('That change could not be saved (you may not have permission, or you were logged out). Nothing was changed.')
    }
  }

  const pickFile = (c: WorkCard) => {
    target.current = c
    fileRef.current?.click()
  }
  const onFile = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0]
    const c = target.current
    e.target.value = ''
    if (!file || !c) return
    setBusy(c.id)
    setErr('')
    try {
      // The picture goes into the Images library (described by the project's name), then becomes this project's cover.
      const fd = new FormData()
      fd.append('file', file)
      fd.append('_payload', JSON.stringify({ alt: c.title || 'Project cover', tenant: p.tenantId }))
      const up = await fetch('/api/media?depth=0', { method: 'POST', credentials: 'include', body: fd })
      const uj = await up.json()
      if (!up.ok || !uj.doc) throw new Error(uj?.errors?.[0]?.message ?? String(up.status))
      const res = await patch(c, { cover: uj.doc.id })
      if (!res.ok) throw new Error(String(res.status))
      setCards((l) => l.map((x) => (x.id === c.id ? { ...x, cover: uj.doc.url } : x)))
    } catch (ex) {
      setErr(`The picture could not be added to “${c.title}” (${(ex as Error).message}). Please check the file and try again.`)
    } finally {
      setBusy(null)
    }
  }

  const list = cards.filter(
    (c) =>
      (!service || c.subs.includes(service)) &&
      (!shown || (shown === 'shown') === !c.hidden) &&
      (!pics || (pics === 'with') === !!c.cover),
  )
  const live = cards.filter((c) => !c.hidden).length
  const noCover = cards.filter((c) => !c.cover).length

  return (
    <>
      <Link className="boomback" href="/admin">← Back to dashboard</Link>
      <h1>Your projects</h1>
      <p className="boomdash__sub">These are the cards on your Work page. Click <b>Add picture</b>, choose a file, done. Flip the switch to show or hide a project. {cards.length > 0 && <>({live} shown, {cards.length - live} hidden, {noCover} without a picture.)</>}</p>
      {!p.hasSite && <div className="boomerr">Pick a website in “Editing website” (top of the menu) first.</div>}
      <input ref={fileRef} type="file" accept="image/*" hidden onChange={onFile} />
      <div className="boomtoolbar">
        <FilterSelect label="Service" allLabel="All services" value={service} options={SUB_OPTIONS} onChange={setService} />
        <FilterSelect label="Status" allLabel="Shown + hidden" value={shown} options={[{ label: 'Shown on the website', value: 'shown' }, { label: 'Hidden', value: 'hidden' }]} onChange={setShown} />
        <FilterSelect label="Pictures" allLabel="All pictures" value={pics} options={[{ label: 'With a picture', value: 'with' }, { label: 'Needs a picture', value: 'without' }]} onChange={setPics} />
        <span style={{ flex: 1 }} />
        <Link className="boomdash__btn boomdash__btn--alt" style={{ margin: 0 }} href="/admin/page-text/work">✎ Edit the words on the Work page</Link>
        <Link className="boomdash__btn" style={{ margin: 0 }} href="/admin/collections/work/create">+ Add project</Link>
      </div>
      {err && <div className="boomerr">{err}</div>}
      {list.length === 0 ? (
        <div className="boomdash__done">{cards.length === 0 ? 'No projects yet. Click “+ Add project” to create the first card.' : 'No projects match these filters.'}</div>
      ) : (
        <div className="boomwgrid">
          {list.map((c) => (
            <div className="boomwcard" key={String(c.id)}>
              {c.cover ? (
                <Link className="boomwcard__pic" href={`/admin/collections/work/${c.id}`} title="Edit this project">
                  {/* eslint-disable-next-line @next/next/no-img-element */}
                  <img src={c.cover} alt="" />
                </Link>
              ) : (
                <div className="boomwcard__pic is-empty">
                  <button type="button" className="boomdash__btn" style={{ margin: 0 }} disabled={busy === c.id || !p.tenantId} onClick={() => pickFile(c)}>
                    {busy === c.id ? 'Uploading…' : '＋ Add picture'}
                  </button>
                </div>
              )}
              <div className="boomwcard__info">
                <b>{c.title || 'Untitled'}{c.featured && <span className="boomstar" title="Featured">★</span>}</b>
                <small>{[c.station && cap(c.station), c.subs.map(cap).join(', '), c.year].filter(Boolean).join(' · ')}</small>
                <div className="boomcard__row">
                  <label className="boomswitch">
                    <input type="checkbox" checked={!c.hidden} onChange={() => toggle(c)} aria-label={`Show “${c.title}” on the website`} />
                    <span className="boomswitch__track" />
                    <span>{c.hidden ? 'Hidden' : 'Shown'}</span>
                  </label>
                  <Link className="boomcard__edit" href={`/admin/collections/work/${c.id}`}>Edit</Link>
                </div>
              </div>
            </div>
          ))}
        </div>
      )}
    </>
  )
}
