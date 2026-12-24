'use client'
import React, { useEffect, useMemo, useRef, useState } from 'react'

import { PicturePicker, type Picked } from './PicturePicker'

export type EditorRow = { id: number | string; key: string; group: string; label: string; rank: number; texts: Record<string, string> }
type Loc = { code: string; label: string }
/** A picture that already exists at this spot on the website. `field` is the field of the website's pictures record. */
export type PictureSlot = {
  field: string
  group: string
  rank: number
  label: string
  hint: string
  defaultUrl: string
  defaultName: string
  current: Picked | null
}

const cellKey = (id: number | string, loc: string) => `${id}|${loc}`

/** All texts of one page, one box per language per text. Saving writes only the boxes that changed,
    one language at a time, so editing Chinese can never overwrite English (or the reverse). */
export function PageTextEditor(p: {
  title: string
  siteName: string
  locales: Loc[]
  rows: EditorRow[]
  links: { label: string; href: string }[]
  groupHints?: Record<string, { text: string; cta: string; href: string }>
  pictures?: PictureSlot[]
  tenantId?: number | string
  siteImagesId?: number | string | null
}) {
  const initial = useMemo(() => {
    const m: Record<string, string> = {}
    for (const r of p.rows) for (const l of p.locales) m[cellKey(r.id, l.code)] = r.texts[l.code] ?? ''
    return m
  }, [p.rows, p.locales])

  const [saved, setSaved] = useState<Record<string, string>>(initial)
  const [values, setValues] = useState<Record<string, string>>(initial)
  const [state, setState] = useState<'idle' | 'saving' | 'done' | 'error'>('idle')
  const [errors, setErrors] = useState<string[]>([])
  const [onlyMissing, setOnlyMissing] = useState(false)

  // Pictures: the chosen picture per slot (null = the website's original picture)
  const initialPics = useMemo(() => Object.fromEntries((p.pictures ?? []).map((x) => [x.field, x.current])) as Record<string, Picked | null>, [p.pictures])
  const [savedPics, setSavedPics] = useState<Record<string, Picked | null>>(initialPics)
  const [pics, setPics] = useState<Record<string, Picked | null>>(initialPics)
  const [picker, setPicker] = useState<string | null>(null)
  const [imagesId, setImagesId] = useState<number | string | null>(p.siteImagesId ?? null)
  const picChanged = (p.pictures ?? []).filter((x) => (pics[x.field]?.id ?? null) !== (savedPics[x.field]?.id ?? null)).map((x) => x.field)

  const changed = Object.keys(values).filter((k) => values[k] !== saved[k])
  const dirty = changed.length + picChanged.length > 0
  const dirtyRef = useRef(dirty)
  dirtyRef.current = dirty

  const isMissing = (r: EditorRow, loc: string) => loc !== 'en' && (values[cellKey(r.id, 'en')] ?? '').trim() !== '' && (values[cellKey(r.id, loc)] ?? '').trim() === ''
  const missingCount = p.rows.reduce((n, r) => n + p.locales.filter((l) => isMissing(r, l.code)).length, 0)

  // Unsaved-changes warning: closing/reloading the tab, and clicking any link inside the admin.
  useEffect(() => {
    const beforeUnload = (e: BeforeUnloadEvent) => {
      if (!dirtyRef.current) return
      e.preventDefault()
      e.returnValue = ''
    }
    const onClick = (e: MouseEvent) => {
      if (!dirtyRef.current) return
      const a = (e.target as HTMLElement | null)?.closest?.('a[href]') as HTMLAnchorElement | null
      if (!a || a.target === '_blank' || a.hasAttribute('download')) return
      const url = new URL(a.href, window.location.href)
      if (url.origin !== window.location.origin || url.pathname === window.location.pathname) return
      if (!window.confirm('You have unsaved changes. Leave without saving?')) {
        e.preventDefault()
        e.stopPropagation()
      }
    }
    window.addEventListener('beforeunload', beforeUnload)
    document.addEventListener('click', onClick, true)
    return () => {
      window.removeEventListener('beforeunload', beforeUnload)
      document.removeEventListener('click', onClick, true)
    }
  }, [])

  const saveAll = async () => {
    setState('saving')
    setErrors([])
    const failed: string[] = []
    const done: Record<string, string> = {}
    // Languages of the SAME text are written one after another (never at the same time): Payload rewrites
    // the whole record on each update, so two simultaneous writes could let a stale copy undo the other language.
    // Different texts are written in parallel.
    const perText = new Map<string, string[]>()
    for (const k of changed) {
      const id = k.split('|')[0]
      perText.set(id, [...(perText.get(id) ?? []), k])
    }
    const queue = [...perText.values()]
    const worker = async () => {
      for (let keys = queue.shift(); keys !== undefined; keys = queue.shift()) {
        for (const k of keys) {
          const [id, loc] = k.split('|')
          try {
            // `locale` limits the write to that one language.
            const res = await fetch(`/api/site-strings/${id}?locale=${encodeURIComponent(loc)}&depth=0`, {
              method: 'PATCH',
              credentials: 'include',
              headers: { 'content-type': 'application/json' },
              body: JSON.stringify({ text: values[k] }),
            })
            if (!res.ok) throw new Error(`${res.status}`)
            done[k] = values[k]
          } catch {
            failed.push(k)
          }
        }
      }
    }
    await Promise.all([worker(), worker(), worker(), worker()])
    setSaved((s) => ({ ...s, ...done }))
    if (picChanged.length) {
      try {
        const body: Record<string, unknown> = {}
        for (const f of picChanged) body[f] = pics[f]?.id ?? null
        const res = await fetch(imagesId ? `/api/site-images/${imagesId}?depth=0` : '/api/site-images?depth=0', {
          method: imagesId ? 'PATCH' : 'POST',
          credentials: 'include',
          headers: { 'content-type': 'application/json' },
          body: JSON.stringify(imagesId ? body : { ...body, tenant: p.tenantId }),
        })
        if (!res.ok) throw new Error(`${res.status}`)
        const j = await res.json()
        if (!imagesId && j.doc?.id) setImagesId(j.doc.id)
        setSavedPics((s) => ({ ...s, ...Object.fromEntries(picChanged.map((f) => [f, pics[f]])) }))
      } catch {
        failed.push('pic|' + picChanged.join(','))
      }
    }
    if (failed.length) {
      const label = (k: string) => {
        if (k.startsWith('pic|')) return 'Picture'
        const [id, loc] = k.split('|')
        const r = p.rows.find((x) => String(x.id) === id)
        return `${r?.group} · ${r?.label} (${p.locales.find((l) => l.code === loc)?.label})`
      }
      setErrors(failed.map(label))
      setState('error')
    } else setState('done')
  }

  const groups: { name: string; rows: EditorRow[] }[] = []
  for (const r of p.rows) {
    if (onlyMissing && !p.locales.some((l) => isMissing(r, l.code))) continue
    const g = groups.find((x) => x.name === r.group)
    if (g) g.rows.push(r)
    else groups.push({ name: r.group, rows: [r] })
  }

  const picsIn = (group: string) => (onlyMissing ? [] : (p.pictures ?? []).filter((x) => x.group === group))

  return (
    <>
      <div className="boombar">
        <div>
          <h1>{p.title}</h1>
          <div className="boombar__sub">Editing text on <b>{p.siteName}</b>, in reading order</div>
        </div>
        <div className="boombar__actions">
          <span className={`boombar__status ${dirty ? 'is-dirty' : state === 'done' ? 'is-ok' : ''}`}>
            {state === 'saving' ? 'Saving…' : dirty ? `${changed.length + picChanged.length} unsaved ${changed.length + picChanged.length === 1 ? 'change' : 'changes'}` : state === 'done' ? '✓ All changes saved' : 'No changes'}
          </span>
          {p.links.map((l) => (
            <a key={l.href} className="boomdash__btn boomdash__btn--alt" href={l.href} target="_blank" rel="noreferrer">{l.label}</a>
          ))}
          <button type="button" className="boomdash__btn boombar__save" disabled={!dirty || state === 'saving'} onClick={saveAll}>
            Save all
          </button>
        </div>
      </div>

      {state === 'error' && (
        <div className="boomerr">
          Some changes could not be saved (you may not have permission, or you were logged out). They are still in the boxes — try Save all again:
          <ul>{errors.map((e) => <li key={e}>{e}</li>)}</ul>
        </div>
      )}

      <div className="boomsummary">
        {missingCount > 0 ? <span className="boomchip boomchip--warn">⚠ {missingCount} missing {missingCount === 1 ? 'translation' : 'translations'}</span> : <span className="boomchip boomchip--ok">✓ No missing translations</span>}
        <label className="boomsummary__only"><input type="checkbox" checked={onlyMissing} onChange={(e) => setOnlyMissing(e.target.checked)} /> Show only texts with a missing translation</label>
      </div>

      {groups.map((g) => (
        <section key={g.name} className="boomgroup">
          <h2>{g.name}</h2>
          {p.groupHints?.[g.name] && (
            <p className="boomhint">{p.groupHints[g.name].text} <a href={p.groupHints[g.name].href}>{p.groupHints[g.name].cta} →</a></p>
          )}
          <div className="boomcols boomcols--head" style={{ gridTemplateColumns: `180px repeat(${p.locales.length}, 1fr)` }}>
            <span />
            {p.locales.map((l) => <span key={l.code}>{l.label}</span>)}
          </div>
          {[...g.rows.map((r) => ({ kind: 'row' as const, rank: r.rank, r })), ...picsIn(g.name).map((x) => ({ kind: 'pic' as const, rank: x.rank, x }))]
            .sort((a, b) => a.rank - b.rank)
            .map((it) => it.kind === 'pic' ? (
              <PictureRow key={it.x.field} slot={it.x} value={pics[it.x.field] ?? null} changed={picChanged.includes(it.x.field)}
                onChange={() => setPicker(it.x.field)} onReset={() => { setPics((s) => ({ ...s, [it.x.field]: null })); if (state !== 'saving') setState('idle') }} />
            ) : ((r) => (
            <div key={String(r.id)} className="boomcols" style={{ gridTemplateColumns: `180px repeat(${p.locales.length}, 1fr)` }}>
              <div className="boomcols__label">{r.label}</div>
              {p.locales.map((l) => {
                const k = cellKey(r.id, l.code)
                const miss = isMissing(r, l.code)
                return (
                  <div key={l.code} className="boomcell">
                    <AutoText
                      value={values[k] ?? ''}
                      onChange={(v) => { setValues((s) => ({ ...s, [k]: v })); if (state !== 'saving') setState('idle') }}
                      className={`${miss ? 'is-missing' : ''} ${values[k] !== saved[k] ? 'is-changed' : ''}`}
                      lang={l.code}
                      label={`${r.label} (${l.label})`}
                    />
                    {miss && <span className="boomcell__miss">Missing translation</span>}
                  </div>
                )
              })}
            </div>
          ))(it.r))}
        </section>
      ))}
      {picker && p.tenantId !== undefined && (
        <PicturePicker tenantId={p.tenantId} onClose={() => setPicker(null)} onPick={(m) => { setPics((s) => ({ ...s, [picker]: m })); setPicker(null); if (state !== 'saving') setState('idle') }} />
      )}
      {groups.length === 0 && <div className="boomdash__done">✓ Nothing to show.</div>}
    </>
  )
}

function AutoText(p: { value: string; onChange: (v: string) => void; className?: string; lang: string; label: string }) {
  const ref = useRef<HTMLTextAreaElement>(null)
  useEffect(() => {
    const el = ref.current
    if (!el) return
    el.style.height = 'auto'
    el.style.height = `${el.scrollHeight + 2}px`
  }, [p.value])
  return <textarea ref={ref} rows={2} className={p.className} lang={p.lang} aria-label={p.label} value={p.value} onChange={(e) => p.onChange(e.target.value)} />
}

function PictureRow(p: { slot: PictureSlot; value: Picked | null; changed: boolean; onChange: () => void; onReset: () => void }) {
  const { slot, value } = p
  return (
    <div className="boompic">
      <div className="boompic__label">{slot.label}<small>shows here on the website ↓</small></div>
      <div className="boompic__body">
        {/* eslint-disable-next-line @next/next/no-img-element */}
        <img className={`boompic__img ${p.changed ? 'is-changed' : ''}`} src={value?.url ?? slot.defaultUrl} alt={value?.alt ?? slot.defaultName} />
        <div className="boompic__txt">
          <b>{value ? value.alt || 'Your picture' : slot.defaultName}<span className="boompic__tag">{value ? 'Your picture' : 'Original'}</span></b>
          <p>{slot.hint}</p>
          <div className="boompic__btns">
            <button type="button" className="boompic__btn" onClick={p.onChange}>Change picture</button>
            {value && <button type="button" className="boompic__btn boompic__btn--ghost" onClick={p.onReset}>Use original</button>}
          </div>
        </div>
      </div>
    </div>
  )
}
