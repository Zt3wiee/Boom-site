'use client'
import Link from 'next/link'
import React, { useState } from 'react'

import { FilterSelect } from './FilterSelect'

export type ToolCard = { id: number | string; title: string; kicker: string; summary: string; kind: 'tool' | 'note'; station: string; pending: boolean; hidden: boolean }

const STATION_LABEL: Record<string, string> = { strategy: 'Strategy', design: 'Design', digital: 'Digital', campaigns: 'Campaigns' }

export function ToolCards(p: { cards: ToolCard[]; hasSite: boolean }) {
  const [cards, setCards] = useState(p.cards)
  const [type, setType] = useState('')
  const [station, setStation] = useState('')
  const [shown, setShown] = useState('')
  const [err, setErr] = useState('')

  const toggle = async (c: ToolCard) => {
    const next = !c.hidden
    setCards((l) => l.map((x) => (x.id === c.id ? { ...x, hidden: next } : x)))
    setErr('')
    try {
      const res = await fetch(`/api/tools/${c.id}?depth=0`, { method: 'PATCH', credentials: 'include', headers: { 'content-type': 'application/json' }, body: JSON.stringify({ draft: next }) })
      if (!res.ok) throw new Error(String(res.status))
    } catch {
      setCards((l) => l.map((x) => (x.id === c.id ? { ...x, hidden: c.hidden } : x)))
      setErr('That change could not be saved (you may not have permission, or you were logged out). Nothing was changed.')
    }
  }

  const list = cards.filter((c) => (!type || c.kind === type) && (!station || c.station === station) && (!shown || (shown === 'shown') === !c.hidden))

  return (
    <>
      <Link className="boomback" href="/admin">← Back to dashboard</Link>
      <h1>Your tools</h1>
      <p className="boomdash__sub">These are the cards on your Tools page. Click Edit to change one. The small icon on each card comes from its station and is built into the website.</p>
      {!p.hasSite && <div className="boomerr">Pick a website in “Editing website” (top of the menu) first.</div>}
      <div className="boomtoolbar">
        <FilterSelect label="Type" allLabel="All types" value={type} options={[{ label: 'Tools', value: 'tool' }, { label: 'Notes', value: 'note' }]} onChange={setType} />
        <FilterSelect label="Station" allLabel="All stations" value={station} options={Object.entries(STATION_LABEL).map(([value, label]) => ({ label, value }))} onChange={setStation} />
        <FilterSelect label="Status" allLabel="Shown + hidden" value={shown} options={[{ label: 'Shown on the website', value: 'shown' }, { label: 'Hidden', value: 'hidden' }]} onChange={setShown} />
        <span style={{ flex: 1 }} />
        <Link className="boomdash__btn boomdash__btn--alt" style={{ margin: 0 }} href="/admin/page-text/tools">✎ Edit the words on the Tools page</Link>
        <Link className="boomdash__btn" style={{ margin: 0 }} href="/admin/collections/tools/create">+ Add tool</Link>
      </div>
      {err && <div className="boomerr">{err}</div>}
      {list.length === 0 ? (
        <div className="boomdash__done">{cards.length === 0 ? 'No tools yet. Click “+ Add tool” to create the first card.' : 'No tools match these filters.'}</div>
      ) : (
        <div className="boomcards">
          {list.map((c) => (
            <div className="boomcard" key={String(c.id)}>
              <div className="boomcard__gl" aria-hidden>◆</div>
              <div>
                <span className={`boombadge ${c.kind === 'note' ? 'is-note' : ''}`}>{c.kind === 'note' ? 'Note' : 'Tool'}</span>
                {c.station && <span className="boomcard__k">{STATION_LABEL[c.station] ?? c.station}</span>}
              </div>
              <b className="boomcard__t">{c.title || 'Untitled'}</b>
              <p>{c.summary}</p>
              <div className="boomcard__row">
                <label className="boomswitch">
                  <input type="checkbox" checked={!c.hidden} onChange={() => toggle(c)} aria-label={`Show “${c.title}” on the website`} />
                  <span className="boomswitch__track" />
                  <span>{c.hidden ? 'Hidden' : 'Shown'}</span>
                </label>
                {c.pending && <span className="boombadge is-warn">Write-up coming</span>}
                <Link className="boomcard__edit" href={`/admin/collections/tools/${c.id}`}>Edit</Link>
              </div>
            </div>
          ))}
        </div>
      )}
    </>
  )
}
