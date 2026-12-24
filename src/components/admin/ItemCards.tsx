'use client'
import React, { useState } from 'react'

import { FilterSelect } from './FilterSelect'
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
  const [shown, setShown] = useState('')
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
    if (await call('visibility', { section: `item-${c.id}`, visible: c.hidden })) setCards((l) => l.map((x) => (x.id === c.id ? { ...x, hidden: !c.hidden } : x)))
  }
  const add = async (e: React.FormEvent<HTMLFormElement>) => {
    e.preventDefault()
    const r = await call('create', Object.fromEntries(new FormData(e.currentTarget)))
    if (r?.id != null) window.location.href = `${here}?section=item-${r.id}`
  }
  const list = cards.filter((c) => (!find || `${c.title} ${c.info}`.toLowerCase().includes(find.toLowerCase())) && (!shown || (shown === 'draft' ? c.draft : (shown === 'shown') === !c.hidden)))
  const live = cards.filter((c) => !c.hidden).length

  return (
    <div className="bse">
      <div className="bse__top"><div><h1>{p.title}</h1><p>{p.intro}</p></div></div>
      <nav className="bse__secs" aria-label="Parts of this page">
        <a href={here} aria-current="true">Your {one}s</a>
        {p.tabs.map((t) => <a key={t.id} href={`${here}?section=${t.id}`}>{t.name}{t.draft && <em>Draft</em>}</a>)}
      </nav>
      <p className="bse__info">{cards.length ? `${live} shown on the website, ${cards.length - live} hidden. Open one to change it. Hiding keeps everything safe, so you can show it again later.` : `You have no ${one}s yet.`} {p.note}</p>
      {err && <div className="boomerr" role="alert">{err}</div>}
      <div className="boomtoolbar">
        {cards.length > 0 && <>
          <label className="boomfilter">Find<input type="search" value={find} onChange={(e) => setFind(e.target.value)} placeholder="Name, service or year" /></label>
          <FilterSelect label="Show" allLabel={`All ${one}s`} value={shown} options={[{ label: 'Shown on the website', value: 'shown' }, { label: 'Hidden', value: 'hidden' }, { label: 'With a draft', value: 'draft' }]} onChange={setShown} />
          <span style={{ flex: 1 }} />
        </>}
        {!adding && <button type="button" className="bse__b is-main" onClick={() => setAdding(true)}>Add a {one}</button>}
      </div>
      {adding && (
        <form className="bse__add" onSubmit={add}>
          <h2>New {one}</h2>
          <p>It starts hidden. You add the rest on the next screen, and publish when it is ready.</p>
          <label>{one === 'project' ? 'Project' : 'Tool'} name (English)<input name="title" required maxLength={300} autoFocus /></label>
          {p.page === 'work'
            ? <label>Service<select name="service" required defaultValue=""><option value="" disabled>Pick one</option>{p.services.map((s) => <option key={s.value} value={s.value}>{s.label}</option>)}</select></label>
            : <label>Short summary (English)<input name="summary" required maxLength={600} /></label>}
          <div><button type="button" className="bse__b" onClick={() => setAdding(false)}>Cancel</button> <button className="bse__b is-main" disabled={busy}>{busy ? 'Adding…' : 'Add and continue'}</button></div>
        </form>
      )}
      {cards.length > 0 && !list.length && <p>Nothing matches. Try another word.</p>}
      <div className="boomwgrid">
        {list.map((c) => (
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
        ))}
      </div>
    </div>
  )
}
