'use client'
import React, { useState } from 'react'

import './dashboard.css'
import './sectionEditor.css'

export type ItemCard = { id: number | string; title: string; info: string; cover: string; hidden: boolean; draft: boolean }

/** Projects or tools as cards: find one, show or hide it, edit it, or add a new one. */
export function ItemCards(p: {
  page: 'work' | 'tools'; title: string; intro: string; tenantId: number | string; cards: ItemCard[]; services: { value: string; label: string }[]
  tabs: { id: string; name: string; draft: boolean }[]; note?: string
}) {
  const one = p.page === 'work' ? 'project' : 'tool'
  const [cards, setCards] = useState(p.cards)
  const [find, setFind] = useState('')
  const [open, setOpen] = useState(false)
  const [said, setSaid] = useState('')
  const [err, setErr] = useState('')
  const [busy, setBusy] = useState(false)
  const [ask, setAsk] = useState<ItemCard | null>(null)
  const [adding, setAdding] = useState(false)
  const here = `/admin/page-text/${p.page}`

  const call = async (action: string, body: object) => {
    setBusy(true); setErr('')
    try {
      const res = await fetch(`/api/page-editor/${action}`, { method: 'POST', credentials: 'include', headers: { 'content-type': 'application/json' }, body: JSON.stringify({ tenant: p.tenantId, page: p.page, ...body }) })
      const j = await res.json()
      if (res.ok) return j as { id?: number | string }
      setErr(j.errors?.[0]?.message ?? 'That did not work. Nothing was changed.')
    } catch { setErr('No connection. Nothing was changed. Please try again.') } finally { setBusy(false) }
    return null
  }
  const flip = async (c: ItemCard) => {
    setAsk(null)
    if (!(await call('visibility', { section: `item-${c.id}`, visible: c.hidden }))) return
    setCards((l) => l.map((x) => (x.id === c.id ? { ...x, hidden: !c.hidden } : x)))
    setSaid(c.hidden ? `“${c.title}” is now on your website.` : `“${c.title}” is now hidden. You can find it under the hidden ${one}s below.`)
  }
  const add = async (e: React.FormEvent<HTMLFormElement>) => {
    e.preventDefault()
    const r = await call('create', Object.fromEntries(new FormData(e.currentTarget)))
    if (r?.id != null) window.location.href = `${here}?section=item-${r.id}`
  }
  const live = cards.filter((c) => !c.hidden), hidden = cards.filter((c) => c.hidden)
  const drafts = hidden.filter((c) => c.draft).length
  const list = hidden.filter((c) => `${c.title} ${c.info}`.toLowerCase().includes(find.trim().toLowerCase()))

  const card = (c: ItemCard) => (
          <div className="boomwcard" key={String(c.id)}>
            {p.page === 'work' && (
              // eslint-disable-next-line @next/next/no-img-element
              <a className={`boomwcard__pic ${c.cover ? '' : 'is-empty'}`} href={`${here}?section=item-${c.id}`} tabIndex={-1} aria-hidden="true">{c.cover ? <img src={c.cover} alt="" loading="lazy" /> : <span>No picture yet</span>}</a>
            )}
            <div className="boomwcard__info">
              <b>{c.title || 'Untitled'}{c.draft && <em className="bse__d">Draft</em>}</b>
              <small>{c.info}</small>
              <div className="boomcard__row">
                <label className="boomswitch">
                  <input type="checkbox" checked={!c.hidden} disabled={busy} onChange={() => { setErr(''); setAsk(c) }} aria-label={`Show “${c.title}” on the website`} />
                  <span className="boomswitch__track" /><span>{c.hidden ? 'Hidden' : 'Shown'}</span>
                </label>
                <a className="bse__b" href={`${here}?section=item-${c.id}`} aria-label={`Edit “${c.title}”`}>Edit</a>
              </div>
              {ask?.id === c.id && (
                <div className="bse__mini" role="alertdialog" aria-label="Please confirm">
                  <b>{c.hidden ? 'Show it to visitors now?' : 'Hide it from visitors now?'}</b>
                  <button type="button" className="bse__b" onClick={() => setAsk(null)}>Cancel</button>
                  <button type="button" className="bse__b is-main" autoFocus onClick={() => flip(c)}>{c.hidden ? 'Yes, show it' : 'Yes, hide it'}</button>
                </div>
              )}
            </div>
          </div>
  )

  return (
    <div className="bse">
      <div className="bse__top"><div><h1>{p.title}</h1><p>{p.intro}</p></div></div>
      <nav className="bse__secs" aria-label="Parts of this page">
        <a href={here} aria-current="true">Your {one}s</a>
        {p.tabs.map((t) => <a key={t.id} href={`${here}?section=${t.id}`}>{t.name}{t.draft && <em>Draft</em>}</a>)}
      </nav>
      {p.note && <p className="bse__info">{p.note}</p>}
      {err && <div className="boomerr" role="alert">{err}</div>}
      <div className="bse__listh">
        <h2>On your website ({live.length})</h2>
        {!adding && <button type="button" className="bse__b is-main" onClick={() => setAdding(true)}>+ Add a {one}</button>}
      </div>
      <p role="status" className="bse__said">{said}</p>
      {adding && (
        <form className="bse__add" onSubmit={add}>
          <h2>New {one}</h2>
          <p>It starts hidden. You add the rest on the next screen, and publish when it is ready.</p>
          <label>{one === 'project' ? 'Project' : 'Tool'} name (English)<input name="title" required maxLength={300} autoFocus /></label>
          {p.page === 'work'
            ? <label>Service<select name="service" required defaultValue=""><option value="" disabled>Pick one</option>{p.services.map((s) => <option key={s.value} value={s.value}>{s.label}</option>)}</select></label>
            : <label>Short summary (English)<input name="summary" required maxLength={600} /></label>}
          {p.page === 'work' && <p>Is your service not in the list? <a href={`${here}?section=names`}>Add a new service</a> first.</p>}
          <div><button type="button" className="bse__b" onClick={() => setAdding(false)}>Cancel</button> <button className="bse__b is-main" disabled={busy}>{busy ? 'Adding…' : 'Add and continue'}</button></div>
        </form>
      )}
      {live.length ? <div className="boomwgrid">{live.map(card)}</div> : <p>{cards.length ? `None of your ${one}s are on the website yet. Open the hidden ones below and switch one on.` : `You have no ${one}s yet.`}</p>}
      {hidden.length > 0 && (
        <section className="bse__hidden">
          <button type="button" className="bse__b" aria-expanded={open} onClick={() => setOpen(!open)}>{open ? 'Close' : 'Show'} {hidden.length} hidden {one}{hidden.length === 1 ? '' : 's'}{drafts > 0 && <em className="bse__d">{drafts} with a draft</em>}</button>
          {open && <>
            <p className="bse__info">Visitors can’t see these. Hidden {one}s are kept safe, and you can show them whenever you like.</p>
            <div className="boomtoolbar"><label className="boomfilter">Find a hidden {one}<input type="search" value={find} onChange={(e) => setFind(e.target.value)} placeholder={p.page === 'work' ? 'Name, service or year' : 'Name'} /></label></div>
            {list.length ? <div className="boomwgrid">{list.map(card)}</div> : <p>Nothing matches. Try another word.</p>}
          </>}
        </section>
      )}
    </div>
  )
}
