'use client'
import React, { useState } from 'react'

/** “+ Add service”: a name in each language, and one of the four groups. */
export function AddService(p: {
  locales: { code: string; label: string }[]; stations: { value: string; label: string }[]; blocked: boolean
  onAdd: (names: Record<string, string>, station: string) => void
}) {
  const [open, setOpen] = useState(false)
  const [names, setNames] = useState<Record<string, string>>({})
  const [station, setStation] = useState('')
  if (!open)
    return <p><button type="button" className="bse__b is-main" disabled={p.blocked} title={p.blocked ? 'Save your draft first' : undefined} onClick={() => setOpen(true)}>+ Add service</button></p>
  return (
    <form className="bse__add" onSubmit={(e) => { e.preventDefault(); p.onAdd(names, station) }}>
      <h2>New service</h2>
      <p>You can choose it in your projects right away. Visitors see it once a project on your website uses it.</p>
      {p.locales.map((l, i) => (
        <label key={l.code}>Name ({l.label}){l.code !== 'en' && ', optional'}
          <input value={names[l.code] ?? ''} required={l.code === 'en'} maxLength={60} autoFocus={i === 0} lang={l.code === 'zh' ? 'zh-Hant' : l.code} onChange={(e) => setNames({ ...names, [l.code]: e.target.value })} />
        </label>
      ))}
      <fieldset className="bse__radios">
        <legend>Group: the filter button it belongs to</legend>
        {p.stations.map((s) => <label key={s.value}><input type="radio" name="station" required value={s.value} checked={station === s.value} onChange={() => setStation(s.value)} /> {s.label}</label>)}
      </fieldset>
      <div><button type="button" className="bse__b" onClick={() => setOpen(false)}>Cancel</button> <button className="bse__b is-main" disabled={p.blocked}>Add service</button></div>
    </form>
  )
}
